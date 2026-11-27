import { journeySignature, stepsToLegs, summarize } from "./journey";
import { computeTiming, MINUTES_PER_DAY } from "./timing";
import { networkAt } from "./waits";
import { nearbyStops, PROFILES, shortestPath, type CostProfile, type SearchContext } from "./search";
import type { Badge, Journey, Mode, Network, Place, PlanOptions, RideLeg } from "./types";

export const DEFAULT_ACCESS_WALK_M = 1500;
export const MAX_JOURNEYS = 6;

type Candidate = Omit<Journey, "id" | "badges" | "timing">;

/** Roughly when the rider will be boarding; for arrive-by, an hour before the deadline. */
const ARRIVE_BY_LEAD_MIN = 60;
function referenceMinute(options: PlanOptions): number | undefined {
  if (options.arriveByMinute !== undefined) return options.arriveByMinute - ARRIVE_BY_LEAD_MIN;
  return options.departMinute;
}

function departureFor(c: Candidate, options: PlanOptions): number | undefined {
  if (options.arriveByMinute === undefined) return options.departMinute;
  // Leave just late enough to arrive on time (wrapping to the previous evening if needed).
  const depart = Math.floor(options.arriveByMinute - c.totalMinutes);
  return ((depart % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** Pushes journeys that use a closed line below every running alternative. */
const CLOSED_LINE_PENALTY_MIN = 240;

function allowedRouteIds(network: Network, options: PlanOptions): Set<string> {
  const modes = options.modes && options.modes.length > 0 ? new Set<Mode>(options.modes) : null;
  return new Set(
    [...network.routes.values()]
      .filter((r) => !modes || modes.has(r.mode))
      .filter((r) => !options.womenCarOnly || r.womenOnlyCar)
      .map((r) => r.id),
  );
}

function makeContext(network: Network, from: Place, to: Place, allowed: Set<string>, options: PlanOptions): SearchContext {
  const maxWalk = options.maxAccessWalkM ?? DEFAULT_ACCESS_WALK_M;
  return {
    network,
    origin: from,
    destination: to,
    allowedRoutes: allowed,
    accessStops: nearbyStops(network, from, maxWalk, allowed),
    egressStops: nearbyStops(network, to, maxWalk, allowed),
  };
}

function runProfile(ctx: SearchContext, profile: CostProfile, from: Place, to: Place): Candidate | null {
  const steps = shortestPath(ctx, profile);
  if (!steps) return null;
  return summarize(stepsToLegs(steps, ctx.network, from, to), ctx.network);
}

/** Re-run the fastest profile with each used vehicle banned in turn, for genuine alternatives. */
function alternatives(ctx: SearchContext, bases: readonly Candidate[], from: Place, to: Place): Candidate[] {
  // Ban the vehicles of the best options first; a few re-runs give enough variety on a large network.
  const used = [...new Set(bases.flatMap((b) => b.legs.filter((l): l is RideLeg => l.kind === "ride").map((l) => l.routeId)))].slice(0, MAX_ALTERNATIVE_RUNS);
  const out: Candidate[] = [];
  for (const banned of used) {
    const allowed = new Set([...ctx.allowedRoutes].filter((id) => id !== banned));
    const alt = runProfile({ ...ctx, allowedRoutes: allowed }, PROFILES[0], from, to);
    if (alt) out.push(alt);
  }
  return out;
}

const MAX_ALTERNATIVE_RUNS = 4;

const lineSequence = (j: Journey): string =>
  j.legs.filter((l): l is RideLeg => l.kind === "ride").map((l) => l.ref ?? l.routeId).join(">") || "walk";

function pickBest(list: readonly Journey[], score: (j: Journey) => number): Journey | undefined {
  return [...list].sort((a, b) => score(a) - score(b))[0];
}

const recommendScore = (j: Journey): number =>
  j.totalMinutes + j.transfers * 8 + j.walkMinutes * 0.5 + (j.confidence === "demo" ? 10 : 0) +
  (j.timing?.warning === "closed" ? CLOSED_LINE_PENALTY_MIN : 0);

function assignBadges(list: readonly Journey[]): Journey[] {
  const winners: [Badge, Journey | undefined][] = [
    ["recommended", pickBest(list, recommendScore)],
    ["fastest", pickBest(list, (j) => j.totalMinutes)],
    // Only a fully priced journey can honestly be called the cheapest.
    ["cheapest", pickBest(list.filter((j) => j.fareComplete), (j) => j.totalFare * 1000 + j.totalMinutes)],
    ["fewestTransfers", pickBest(list, (j) => j.transfers * 1000 + j.totalMinutes)],
    ["leastWalking", pickBest(list, (j) => j.walkMeters * 10 + j.totalMinutes)],
  ];
  return list.map((j) => ({ ...j, badges: winners.filter(([, w]) => w?.id === j.id).map(([b]) => b) }));
}

/**
 * Plans journeys between two points. Runs one Dijkstra per preference profile,
 * adds route-banning alternatives, de-duplicates by vehicles used, then filters
 * by budget and labels the best option for each criterion.
 */
export function planJourneys(baseNetwork: Network, from: Place, to: Place, options: PlanOptions = {}): Journey[] {
  const network = referenceMinute(options) === undefined ? baseNetwork : networkAt(baseNetwork, referenceMinute(options)!);
  const allowed = allowedRouteIds(network, options);
  const ctx = makeContext(network, from, to, allowed, options);

  const candidates: Candidate[] = PROFILES.map((p) => runProfile(ctx, p, from, to)).filter(
    (c): c is Candidate => c !== null,
  );
  candidates.push(...alternatives(ctx, candidates, from, to));

  const unique = new Map<string, Journey>();
  for (const c of candidates) {
    const id = journeySignature(c.legs);
    const depart = departureFor(c, options);
    const timing = depart === undefined ? null : computeTiming(c.legs, depart);
    if (!unique.has(id)) unique.set(id, { ...c, id, badges: [], timing });
  }

  // Options riding the same lines in the same order differ only by a nearby stop: keep the best one.
  const byLines = new Map<string, Journey>();
  for (const j of [...unique.values()].sort((a, b) => recommendScore(a) - recommendScore(b))) {
    const lines = lineSequence(j);
    if (!byLines.has(lines)) byLines.set(lines, j);
  }

  const withinBudget = [...byLines.values()].filter(
    (j) => options.maxBudget === undefined || j.totalFare <= options.maxBudget,
  );
  const ranked = [...withinBudget].sort((a, b) => recommendScore(a) - recommendScore(b)).slice(0, MAX_JOURNEYS);
  return assignBadges(ranked);
}
