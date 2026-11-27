import { boardingFareEstimate } from "./fares";
import { haversineM, ROAD_DETOUR_FACTOR, travelMinutes } from "./geo";
import type { Network } from "./types";

const METRO_DETOUR = 1.1;
const METRO_DWELL_MIN = 0.5;
/** Walking-transfer distances are straight lines; streets add about a quarter. */
const WALK_LINK_FACTOR = 1.25;

/**
 * Flat, integer-indexed view of a network's structure for the search.
 *
 * State numbering: stops are 0..stopCount-1; "on board route r at stop position i,
 * heading forward/back" is stopCount + routeOffset[r] + 2i + dirBit (0 = forward).
 * Only structure lives here; per-request values (waits, allowed routes) are passed
 * to each search separately.
 */
export interface GraphIndex {
  stopCount: number;
  routeCount: number;
  stateCount: number;
  stopIds: readonly string[];
  stopIndex: ReadonlyMap<string, number>;
  routeIds: readonly string[];
  routeOffset: Int32Array;
  routeLength: Int32Array;
  routeStopStart: Int32Array;
  routeStops: Int32Array;
  oneWay: Uint8Array;
  boardFare: Float64Array;
  fareGroupOf: Int32Array;
  /** Per route-stop position: the segment to the next position (meters, minutes). */
  segMeters: Float64Array;
  segMinutes: Float64Array;
  walkStart: Int32Array;
  walkTo: Int32Array;
  walkMeters: Float64Array;
  visitStart: Int32Array;
  visitRoute: Int32Array;
  visitIdx: Int32Array;
  /** Visits by routes whose fare group is shared with another route (in-station interchange). */
  xferStart: Int32Array;
  xferRoute: Int32Array;
  xferIdx: Int32Array;
  onBoard(route: number, idx: number, dirBit: number): number;
  routeOfState(state: number): number;
  stateName(state: number): string;
}

// Keyed on the structural maps, which network variants (e.g. networkAt) share.
const cache = new WeakMap<object, GraphIndex>();

export function graphIndex(network: Network): GraphIndex {
  const hit = cache.get(network.visitsByStop);
  if (hit) return hit;
  const built = build(network);
  cache.set(network.visitsByStop, built);
  return built;
}

function csr<T>(count: number, lists: (i: number) => readonly T[]): { start: Int32Array; items: T[] } {
  const start = new Int32Array(count + 1);
  const items: T[] = [];
  for (let i = 0; i < count; i += 1) {
    start[i] = items.length;
    for (const item of lists(i)) items.push(item);
  }
  start[count] = items.length;
  return { start, items };
}

function build(network: Network): GraphIndex {
  const stopIds = [...network.stops.keys()];
  const stopIndex = new Map(stopIds.map((id, i) => [id, i]));
  const routes = [...network.routes.values()];
  const routeIds = routes.map((r) => r.id);
  const routeIndex = new Map(routeIds.map((id, i) => [id, i]));
  const stopCount = stopIds.length;
  const routeCount = routes.length;

  const groupIds = new Map<string, number>();
  const groupSize = new Map<string, number>();
  for (const r of routes) groupSize.set(r.fareGroup, (groupSize.get(r.fareGroup) ?? 0) + 1);

  const routeOffset = new Int32Array(routeCount);
  const routeLength = new Int32Array(routeCount);
  const routeStopStart = new Int32Array(routeCount + 1);
  const oneWay = new Uint8Array(routeCount);
  const boardFare = new Float64Array(routeCount);
  const fareGroupOf = new Int32Array(routeCount);
  let offset = 0;
  let positions = 0;
  routes.forEach((r, i) => {
    routeOffset[i] = offset;
    routeLength[i] = r.stops.length;
    routeStopStart[i] = positions;
    oneWay[i] = r.oneWay ? 1 : 0;
    boardFare[i] = boardingFareEstimate(network.fares.get(r.fareGroup));
    if (!groupIds.has(r.fareGroup)) groupIds.set(r.fareGroup, groupIds.size);
    fareGroupOf[i] = groupIds.get(r.fareGroup)!;
    offset += 2 * r.stops.length;
    positions += r.stops.length;
  });
  routeStopStart[routeCount] = positions;

  const routeStops = new Int32Array(positions);
  const segMeters = new Float64Array(positions);
  const segMinutes = new Float64Array(positions);
  routes.forEach((r, i) => {
    const base = routeStopStart[i];
    const detour = r.mode === "metro" ? METRO_DETOUR : ROAD_DETOUR_FACTOR;
    const dwell = r.mode === "metro" ? METRO_DWELL_MIN : 0;
    r.stops.forEach((sid, k) => {
      routeStops[base + k] = stopIndex.get(sid) ?? -1;
      if (k + 1 < r.stops.length) {
        const meters = Math.round(haversineM(network.stops.get(sid)!, network.stops.get(r.stops[k + 1])!) * detour);
        segMeters[base + k] = meters;
        segMinutes[base + k] = travelMinutes(meters, r.speedKmh) + dwell;
      }
    });
  });

  const walk = csr(stopCount, (s) => network.walkLinks.get(stopIds[s]) ?? []);
  const visits = csr(stopCount, (s) => network.visitsByStop.get(stopIds[s]) ?? []);
  const shared = csr(stopCount, (s) =>
    (network.visitsByStop.get(stopIds[s]) ?? []).filter((v) => (groupSize.get(network.routes.get(v.routeId)!.fareGroup) ?? 0) > 1),
  );

  // Route boundaries in state space, for decoding an on-board state back to its route.
  const bounds = Array.from(routeOffset);
  const routeOfState = (state: number): number => {
    const local = state - stopCount;
    let lo = 0;
    let hi = routeCount - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (bounds[mid] <= local) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  return {
    stopCount,
    routeCount,
    stateCount: stopCount + offset,
    stopIds,
    stopIndex,
    routeIds,
    routeOffset,
    routeLength,
    routeStopStart,
    routeStops,
    oneWay,
    boardFare,
    fareGroupOf,
    segMeters,
    segMinutes,
    walkStart: walk.start,
    walkTo: Int32Array.from(walk.items, (l) => stopIndex.get(l.to)!),
    walkMeters: Float64Array.from(walk.items, (l) => Math.round(l.meters * WALK_LINK_FACTOR)),
    visitStart: visits.start,
    visitRoute: Int32Array.from(visits.items, (v) => routeIndex.get(v.routeId)!),
    visitIdx: Int32Array.from(visits.items, (v) => v.index),
    xferStart: shared.start,
    xferRoute: Int32Array.from(shared.items, (v) => routeIndex.get(v.routeId)!),
    xferIdx: Int32Array.from(shared.items, (v) => v.index),
    onBoard: (route, idx, dirBit) => stopCount + routeOffset[route] + 2 * idx + dirBit,
    routeOfState,
    stateName(state) {
      if (state < stopCount) return `s|${stopIds[state]}`;
      const r = routeOfState(state);
      const local = state - stopCount - routeOffset[r];
      return `r|${routeIds[r]}|${local >> 1}|${local & 1 ? -1 : 1}`;
    },
  };
}
