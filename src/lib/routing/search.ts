import { walkMeters, walkMinutes } from "./geo";
import { graphIndex, type GraphIndex } from "./graph-index";
import type { LatLng, Network } from "./types";

/**
 * Multi-criteria shortest path over a time-expanded-free state graph.
 *
 * States (as returned in Step.state):
 *   "O" / "D"              – the user's origin and destination
 *   "s|<stop>"             – standing at a stop, not on a vehicle
 *   "r|<route>|<idx>|<dir>" – on board <route> at stop index <idx>, travelling dir (+1/-1)
 *
 * Internally every state is an integer and the graph is a set of flat arrays built
 * once per network (see graph-index.ts), which keeps a search to a few typed-array
 * reads per edge instead of string-keyed map lookups.
 *
 * Edge costs are generalised minutes; the cost profile turns fares, transfers and
 * walking into minute-equivalents so one Dijkstra run optimises one preference.
 */

export interface CostProfile {
  name: string;
  minutesPerEgp: number;
  transferPenaltyMin: number;
  walkWeight: number;
}

export const PROFILES: readonly CostProfile[] = [
  { name: "fastest", minutesPerEgp: 0, transferPenaltyMin: 2, walkWeight: 0.2 },
  { name: "cheapest", minutesPerEgp: 10, transferPenaltyMin: 2, walkWeight: 0.2 },
  { name: "fewestTransfers", minutesPerEgp: 0.2, transferPenaltyMin: 30, walkWeight: 0.3 },
  { name: "leastWalking", minutesPerEgp: 0.2, transferPenaltyMin: 4, walkWeight: 3 },
];

export const METRO_INTERCHANGE_MIN = 4;
const DIRECT_WALK_MAX_M = 2500;
const ACCESS_FALLBACK_STOPS = 3;
const ACCESS_FALLBACK_MAX_M = 6000;

export type EdgeKind = "walk" | "board" | "ride" | "alight" | "xfer";

export interface Edge {
  to: string;
  kind: EdgeKind;
  cost: number;
  minutes: number;
  meters: number;
}

export interface Step {
  state: string;
  edge: Edge | null;
}

export interface SearchContext {
  network: Network;
  origin: LatLng;
  destination: LatLng;
  allowedRoutes: ReadonlySet<string>;
  accessStops: ReadonlyMap<string, number>;
  egressStops: ReadonlyMap<string, number>;
}

/** Stops reachable on foot from a point: everything within maxM, plus the nearest few as a fallback. */
export function nearbyStops(network: Network, point: LatLng, maxM: number, allowedRoutes: ReadonlySet<string>): Map<string, number> {
  const served = [...network.stops.values()].filter((s) =>
    (network.visitsByStop.get(s.id) ?? []).some((v) => allowedRoutes.has(v.routeId)),
  );
  const ranked = served
    .map((s) => ({ id: s.id, meters: walkMeters(point, s) }))
    .sort((a, b) => a.meters - b.meters);
  const within = ranked.filter((s) => s.meters <= maxM);
  const fallback = ranked.slice(0, ACCESS_FALLBACK_STOPS).filter((s) => s.meters <= ACCESS_FALLBACK_MAX_M);
  return new Map([...fallback, ...within].map((s) => [s.id, s.meters]));
}

const KIND_WALK = 0;
const KIND_BOARD = 1;
const KIND_RIDE = 2;
const KIND_ALIGHT = 3;
const KIND_XFER = 4;
const KIND_NAMES: readonly EdgeKind[] = ["walk", "board", "ride", "alight", "xfer"];

/** Binary min-heap over (state, priority) in parallel arrays; same ordering rules as before. */
class MinHeap {
  private keys: number[] = [];
  private prio: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: number, priority: number): void {
    const { keys, prio } = this;
    keys.push(key);
    prio.push(priority);
    let i = keys.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (prio[parent] <= prio[i]) break;
      [keys[parent], keys[i]] = [keys[i], keys[parent]];
      [prio[parent], prio[i]] = [prio[i], prio[parent]];
      i = parent;
    }
  }

  /** Removes the top; returns its key (read its priority first with topPriority). */
  pop(): number {
    const { keys, prio } = this;
    const top = keys[0];
    const lastKey = keys.pop()!;
    const lastPrio = prio.pop()!;
    if (keys.length > 0) {
      keys[0] = lastKey;
      prio[0] = lastPrio;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < keys.length && prio[l] < prio[m]) m = l;
        if (r < keys.length && prio[r] < prio[m]) m = r;
        if (m === i) break;
        [keys[m], keys[i]] = [keys[i], keys[m]];
        [prio[m], prio[i]] = [prio[i], prio[m]];
        i = m;
      }
    }
    return top;
  }

  topPriority(): number {
    return this.prio[0];
  }
}

/** Per-run inputs that depend on the request rather than the network structure. */
interface RunInputs {
  allowed: Uint8Array;
  wait: Float64Array;
  egress: Float64Array;
  access: { stop: number; meters: number }[];
  directWalk: number;
}

function runInputs(ctx: SearchContext, g: GraphIndex): RunInputs {
  const allowed = new Uint8Array(g.routeCount);
  const wait = new Float64Array(g.routeCount);
  for (let r = 0; r < g.routeCount; r += 1) {
    const route = ctx.network.routes.get(g.routeIds[r]);
    allowed[r] = route && ctx.allowedRoutes.has(route.id) ? 1 : 0;
    wait[r] = route ? route.waitMin : 0;
  }
  const egress = new Float64Array(g.stopCount).fill(-1);
  for (const [id, meters] of ctx.egressStops) {
    const s = g.stopIndex.get(id);
    if (s !== undefined) egress[s] = meters;
  }
  const access = [...ctx.accessStops].flatMap(([id, meters]) => {
    const s = g.stopIndex.get(id);
    return s === undefined ? [] : [{ stop: s, meters }];
  });
  return { allowed, wait, egress, access, directWalk: walkMeters(ctx.origin, ctx.destination) };
}

/** Dijkstra from "O" to "D". Returns the step list (O first) or null if unreachable. */
export function shortestPath(ctx: SearchContext, profile: CostProfile): Step[] | null {
  const g = graphIndex(ctx.network);
  const input = runInputs(ctx, g);
  const ORIGIN = g.stateCount;
  const DEST = g.stateCount + 1;
  const size = g.stateCount + 2;

  const dist = new Float64Array(size).fill(Infinity);
  const done = new Uint8Array(size);
  const prev = new Int32Array(size).fill(-1);
  const prevKind = new Uint8Array(size);
  const prevMinutes = new Float64Array(size);
  const prevMeters = new Float64Array(size);
  const prevCost = new Float64Array(size);
  const heap = new MinHeap();

  const walkFactor = 1 + profile.walkWeight;
  const relax = (from: number, to: number, kind: number, minutes: number, meters: number, cost: number, base: number) => {
    const candidate = base + cost;
    if (candidate < dist[to]) {
      dist[to] = candidate;
      prev[to] = from;
      prevKind[to] = kind;
      prevMinutes[to] = minutes;
      prevMeters[to] = meters;
      prevCost[to] = cost;
      heap.push(to, candidate);
    }
  };

  dist[ORIGIN] = 0;
  heap.push(ORIGIN, 0);
  while (heap.size > 0) {
    const priority = heap.topPriority();
    const state = heap.pop();
    if (done[state]) continue;
    done[state] = 1;
    if (state === DEST) break;

    if (state === ORIGIN) {
      for (const a of input.access) {
        const minutes = walkMinutes(a.meters);
        relax(state, a.stop, KIND_WALK, minutes, a.meters, minutes * walkFactor, priority);
      }
      if (input.directWalk <= DIRECT_WALK_MAX_M) {
        const minutes = walkMinutes(input.directWalk);
        relax(state, DEST, KIND_WALK, minutes, input.directWalk, minutes * walkFactor, priority);
      }
      continue;
    }

    if (state < g.stopCount) {
      const s = state;
      for (let k = g.walkStart[s]; k < g.walkStart[s + 1]; k += 1) {
        const meters = g.walkMeters[k];
        const minutes = walkMinutes(meters);
        relax(state, g.walkTo[k], KIND_WALK, minutes, meters, minutes * walkFactor, priority);
      }
      if (input.egress[s] >= 0) {
        const meters = input.egress[s];
        const minutes = walkMinutes(meters);
        relax(state, DEST, KIND_WALK, minutes, meters, minutes * walkFactor, priority);
      }
      for (let k = g.visitStart[s]; k < g.visitStart[s + 1]; k += 1) {
        const r = g.visitRoute[k];
        if (!input.allowed[r]) continue;
        const idx = g.visitIdx[k];
        const len = g.routeLength[r];
        const wait = input.wait[r];
        const cost = wait + profile.transferPenaltyMin + g.boardFare[r] * profile.minutesPerEgp;
        if (idx + 1 < len) relax(state, g.onBoard(r, idx, 0), KIND_BOARD, wait, 0, cost, priority);
        if (!g.oneWay[r] && idx - 1 >= 0) relax(state, g.onBoard(r, idx, 1), KIND_BOARD, wait, 0, cost, priority);
      }
      continue;
    }

    // On board: decode route, position and direction.
    const r = g.routeOfState(state);
    const local = state - g.stopCount - g.routeOffset[r];
    const idx = local >> 1;
    const dirBit = local & 1;
    const stop = g.routeStops[g.routeStopStart[r] + idx];
    relax(state, stop, KIND_ALIGHT, 0, 0, 0, priority);
    const next = dirBit === 0 ? idx + 1 : idx - 1;
    if (next >= 0 && next < g.routeLength[r]) {
      const seg = g.routeStopStart[r] + (dirBit === 0 ? idx : next);
      relax(state, g.onBoard(r, next, dirBit), KIND_RIDE, g.segMinutes[seg], g.segMeters[seg], g.segMinutes[seg], priority);
    }
    // In-station interchange between lines of the same ticketed system (the metro).
    for (let k = g.xferStart[stop]; k < g.xferStart[stop + 1]; k += 1) {
      const o = g.xferRoute[k];
      if (o === r || g.fareGroupOf[o] !== g.fareGroupOf[r] || !input.allowed[o]) continue;
      const oIdx = g.xferIdx[k];
      const xferCost = METRO_INTERCHANGE_MIN + profile.transferPenaltyMin;
      if (oIdx + 1 < g.routeLength[o]) relax(state, g.onBoard(o, oIdx, 0), KIND_XFER, METRO_INTERCHANGE_MIN, 0, xferCost, priority);
      if (!g.oneWay[o] && oIdx - 1 >= 0) relax(state, g.onBoard(o, oIdx, 1), KIND_XFER, METRO_INTERCHANGE_MIN, 0, xferCost, priority);
    }
  }
  if (prev[DEST] < 0) return null;

  const name = (state: number): string => (state === ORIGIN ? "O" : state === DEST ? "D" : g.stateName(state));
  const steps: Step[] = [];
  for (let cursor = DEST; cursor !== ORIGIN; cursor = prev[cursor]) {
    steps.push({
      state: name(cursor),
      edge: { to: name(cursor), kind: KIND_NAMES[prevKind[cursor]], cost: prevCost[cursor], minutes: prevMinutes[cursor], meters: prevMeters[cursor] },
    });
  }
  steps.reverse();
  return [{ state: "O", edge: null }, ...steps];
}
