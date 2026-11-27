import { priceLegs } from "./fares";
import { walkMinutes } from "./geo";
import type { Step } from "./search";
import type { Confidence, Journey, Leg, Mode, Network, Place, RideLeg, WalkLeg } from "./types";

const CONFIDENCE_RANK: Record<Confidence, number> = { verified: 0, community: 1, estimated: 2, unverified: 3, demo: 4 };

function placeForState(state: string, network: Network, origin: Place, destination: Place): Place {
  if (state === "O") return origin;
  if (state === "D") return destination;
  const [kind, a, b] = state.split("|");
  const stopId = kind === "s" ? a : network.routes.get(a)!.stops[Number(b)];
  const stop = network.stops.get(stopId)!;
  return { lat: stop.lat, lng: stop.lng, name: stop.nameEn, stopId: stop.id };
}

function startRide(network: Network, state: string, waitMin: number): RideLeg {
  const [, routeId, idx, dir] = state.split("|");
  const route = network.routes.get(routeId)!;
  const towards = Number(dir) > 0 ? route.stops[route.stops.length - 1] : route.stops[0];
  return {
    kind: "ride",
    routeId,
    mode: route.mode,
    ref: route.ref,
    routeNameEn: route.nameEn,
    routeNameAr: route.nameAr,
    color: route.color,
    stopIds: [route.stops[Number(idx)]],
    towardsStopId: towards,
    hops: 0,
    meters: 0,
    minutes: 0,
    waitMin,
    fare: null,
    fareNote: "unknown",
    fareVerification: null,
    confidence: route.isDemo ? "demo" : route.verification,
    womenOnlyCar: route.womenOnlyCar,
    operatingHours: route.operatingHours,
    vehicleEn: route.vehicleEn,
    vehicleAr: route.vehicleAr,
  };
}

/** Converts a raw search path into user-facing legs (walks merged, rides grouped per vehicle). */
export function stepsToLegs(steps: readonly Step[], network: Network, origin: Place, destination: Place): Leg[] {
  const legs: Leg[] = [];
  let ride: RideLeg | null = null;

  const closeRide = () => {
    if (ride && ride.hops > 0) legs.push(ride);
    ride = null;
  };

  for (let i = 1; i < steps.length; i += 1) {
    const { state, edge } = steps[i];
    const prevState = steps[i - 1].state;
    if (!edge) continue;
    switch (edge.kind) {
      case "walk": {
        const from = placeForState(prevState, network, origin, destination);
        const to = placeForState(state, network, origin, destination);
        const last = legs[legs.length - 1];
        if (last?.kind === "walk") {
          const meters = last.meters + edge.meters;
          legs[legs.length - 1] = { ...last, to, meters, minutes: walkMinutes(meters) };
        } else {
          legs.push({ kind: "walk", from, to, meters: edge.meters, minutes: edge.minutes } satisfies WalkLeg);
        }
        break;
      }
      case "board":
        ride = startRide(network, state, edge.minutes);
        break;
      case "xfer":
        closeRide();
        ride = startRide(network, state, edge.minutes);
        break;
      case "ride": {
        const [, routeId, idx] = state.split("|");
        const current: RideLeg = ride!;
        ride = {
          ...current,
          stopIds: [...current.stopIds, network.routes.get(routeId)!.stops[Number(idx)]],
          hops: current.hops + 1,
          meters: current.meters + edge.meters,
          minutes: current.minutes + edge.minutes,
        };
        break;
      }
      case "alight":
        closeRide();
        break;
    }
  }
  closeRide();
  return priceLegs(legs, network);
}

function convenienceOf(transfers: number, walkMeters: number, confidence: Confidence): Journey["convenience"] {
  const score = transfers * 2 + walkMeters / 600 + (confidence === "demo" || confidence === "unverified" ? 1 : 0);
  if (score <= 2.5) return "easy";
  if (score <= 5) return "moderate";
  return "hard";
}

export function summarize(legs: readonly Leg[], network: Network): Omit<Journey, "id" | "badges" | "timing"> {
  const rides = legs.filter((l): l is RideLeg => l.kind === "ride");
  const walks = legs.filter((l): l is WalkLeg => l.kind === "walk");
  const walkMeters = walks.reduce((s, l) => s + l.meters, 0);
  const walkMins = walks.reduce((s, l) => s + l.minutes, 0);
  const rideMinutes = rides.reduce((s, l) => s + l.minutes, 0);
  const waitMinutes = rides.reduce((s, l) => s + l.waitMin, 0);
  const fareComplete = rides.every((l) => l.fare !== null);
  const totalFare = rides.reduce((s, l) => s + (l.fare ?? 0), 0);
  const confidence = rides.reduce<Confidence>(
    (worst, l) => (CONFIDENCE_RANK[l.confidence] > CONFIDENCE_RANK[worst] ? l.confidence : worst),
    "verified",
  );
  const transfers = Math.max(0, rides.length - 1);
  const fareDates = rides
    .map((l) => network.fares.get(network.routes.get(l.routeId)?.fareGroup ?? "")?.lastVerified)
    .filter((d): d is string => Boolean(d))
    .sort();
  const modes = [...new Set(rides.map((l) => l.mode))] as Mode[];

  return {
    legs,
    totalFare,
    fareComplete,
    totalMinutes: Math.round(walkMins + rideMinutes + waitMinutes),
    rideMinutes: Math.round(rideMinutes),
    waitMinutes: Math.round(waitMinutes),
    walkMeters,
    walkMinutes: Math.round(walkMins),
    transfers,
    modes,
    confidence,
    convenience: convenienceOf(transfers, walkMeters, confidence),
    fareLastVerified: fareDates[0] ?? null,
  };
}

/**
 * Stable identity: the same lines boarded at the same stops. Uses the line ref so
 * branches sharing a trunk (Line 3 to Rod El-Farag / Cairo University) count once.
 */
export function journeySignature(legs: readonly Leg[]): string {
  return legs
    .filter((l): l is RideLeg => l.kind === "ride")
    .map((l) => `${l.ref ?? l.routeId}:${l.stopIds[0]}>${l.stopIds[l.stopIds.length - 1]}`)
    .join(",") || "walk";
}
