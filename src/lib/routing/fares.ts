import type { FareRule, Leg, Network, RideLeg } from "./types";

/** Price for a band-based ticket (Cairo Metro counts stations travelled). */
export function bandFare(rule: FareRule, stationsTravelled: number): number | null {
  const band = rule.bands.find((b) => stationsTravelled <= b.maxStops);
  return band ? band.fare : null;
}

/** Lowest fare a boarding can cost; used as a search heuristic only. */
export function boardingFareEstimate(rule: FareRule | undefined): number {
  if (!rule) return UNKNOWN_FARE_ESTIMATE;
  if (rule.type === "flat") return rule.flatFare ?? UNKNOWN_FARE_ESTIMATE;
  return rule.bands[0]?.fare ?? UNKNOWN_FARE_ESTIMATE;
}
const UNKNOWN_FARE_ESTIMATE = 15;

/**
 * Assigns a fare to every ride leg. Consecutive legs in the same band-priced
 * fare group with no walk in between share one ticket (metro interchanges stay
 * inside the paid area), priced on the total number of stations travelled.
 */
export function priceLegs(legs: readonly Leg[], network: Network): Leg[] {
  const priced: Leg[] = [...legs];
  let i = 0;
  while (i < priced.length) {
    const leg = priced[i];
    if (leg.kind !== "ride") {
      i += 1;
      continue;
    }
    const rule = network.fares.get(network.routes.get(leg.routeId)?.fareGroup ?? "");
    if (!rule) {
      priced[i] = { ...leg, fare: null, fareNote: "unknown" };
      i += 1;
      continue;
    }
    if (rule.type === "flat") {
      priced[i] = { ...leg, fare: rule.flatFare, fareNote: rule.flatFare === null ? "unknown" : "ticket", fareVerification: rule.verification };
      i += 1;
      continue;
    }
    // Collect the run of legs that share this ticket.
    let end = i;
    while (end + 1 < priced.length && sharesTicket(priced[end + 1], rule.group, network)) end += 1;
    const run = priced.slice(i, end + 1) as RideLeg[];
    const stations = run.reduce((sum, l) => sum + l.hops, 0);
    const fare = bandFare(rule, stations);
    run.forEach((l, k) => {
      priced[i + k] = k === 0
        ? { ...l, fare, fareNote: fare === null ? "unknown" : "ticket", fareVerification: rule.verification }
        : { ...l, fare: 0, fareNote: "included", fareVerification: rule.verification };
    });
    i = end + 1;
  }
  return priced;
}

function sharesTicket(leg: Leg | undefined, group: string, network: Network): boolean {
  return leg?.kind === "ride" && network.routes.get(leg.routeId)?.fareGroup === group;
}
