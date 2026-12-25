import { buildNetwork } from "@/lib/routing/network";
import { planJourneys } from "@/lib/routing/planner";
import type { FareRule, Journey, Network, NetRoute, NetStop, Place, PlanOptions, RideLeg } from "@/lib/routing/types";

/** Metro and monorail data kept on the device so trips can be planned without a connection. */
export interface OfflineRail {
  savedAt: string;
  routes: NetRoute[];
  stops: NetStop[];
  fares: FareRule[];
}

export interface OfflineStop {
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  wheelchair: string;
  isDemo: boolean;
}

export interface OfflinePlan {
  journeys: Journey[];
  stops: Record<string, OfflineStop>;
  alerts: never[];
  /** When the on-device data was saved. */
  offlineSince: string;
}

/** Longest walk to or from a station we suggest offline; beyond it, rail alone isn't an answer. */
const MAX_OFFLINE_WALK_M = 3000;

const networks = new WeakMap<OfflineRail, Network>();

function networkOf(rail: OfflineRail): Network {
  const hit = networks.get(rail);
  if (hit) return hit;
  const built = buildNetwork(rail);
  networks.set(rail, built);
  return built;
}

/** Plans on the device with the same engine the server uses, limited to rail. */
export function planOffline(rail: OfflineRail, from: Place, to: Place, options: PlanOptions): OfflinePlan {
  const network = networkOf(rail);
  const journeys = planJourneys(network, from, to, options).filter((j) => {
    const first = j.legs[0];
    const last = j.legs[j.legs.length - 1];
    return [first, last].every((l) => l?.kind !== "walk" || l.meters <= MAX_OFFLINE_WALK_M);
  });
  const ids = new Set(
    journeys.flatMap((j) => j.legs.filter((l): l is RideLeg => l.kind === "ride").flatMap((l) => [...l.stopIds, l.towardsStopId])),
  );
  const stops = Object.fromEntries(
    [...ids].map((id) => {
      const s = network.stops.get(id)!;
      return [id, { nameEn: s.nameEn, nameAr: s.nameAr, lat: s.lat, lng: s.lng, wheelchair: s.wheelchair, isDemo: s.isDemo }];
    }),
  );
  return { journeys, stops, alerts: [], offlineSince: rail.savedAt };
}

export interface OfflinePlace {
  id: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  kind: "station";
}

const MAX_MATCHES = 8;

/** Arabic spelling varies in hamza, ta marbuta and alef maqsura; compare a simplified form. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[\u064B-\u0652]/g, "").replace(/[-\s]+/g, " ").trim();
}

export function searchStationsOffline(rail: OfflineRail, query: string): OfflinePlace[] {
  const q = normalize(query);
  if (!q) return [];
  // 0 = exact name, 1 = starts with it, 2 = contains it
  const rank = (name: string) => (name === q ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : 3);
  return rail.stops
    .map((s) => ({ s, score: Math.min(rank(normalize(s.nameEn)), rank(normalize(s.nameAr))) }))
    .filter(({ score }) => score < 3)
    .toSorted((a, b) => a.score - b.score)
    .slice(0, MAX_MATCHES)
    .map(({ s }) => ({ id: `s${s.id}`, nameEn: s.nameEn, nameAr: s.nameAr, lat: s.lat, lng: s.lng, kind: "station" }));
}
