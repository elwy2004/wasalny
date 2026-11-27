import { haversineM } from "./geo";
import type { Network, NetworkInput, RouteVisit, WalkLink } from "./types";

/** Stops closer than this (straight line) are linked by a walking transfer. */
export const TRANSFER_WALK_RADIUS_M = 450;

function indexVisits(input: NetworkInput): Map<string, RouteVisit[]> {
  const visits = new Map<string, RouteVisit[]>();
  for (const route of input.routes) {
    route.stops.forEach((stopId, index) => {
      const list = visits.get(stopId);
      if (list) list.push({ routeId: route.id, index });
      else visits.set(stopId, [{ routeId: route.id, index }]);
    });
  }
  return visits;
}

/**
 * Grid cell size in degrees. Must cover TRANSFER_WALK_RADIUS_M in both axes at Cairo's
 * latitude (0.005° ≈ 556 m north–south, 481 m east–west), so neighbours are always
 * within the surrounding 3×3 cells.
 */
const CELL_DEG = 0.005;
const cellKey = (x: number, y: number): string => `${x}:${y}`;

function indexWalkLinks(input: NetworkInput, servedStops: ReadonlySet<string>): Map<string, WalkLink[]> {
  const stops = input.stops.filter((s) => servedStops.has(s.id));
  const grid = new Map<string, number[]>();
  stops.forEach((s, i) => {
    const key = cellKey(Math.floor(s.lng / CELL_DEG), Math.floor(s.lat / CELL_DEG));
    const cell = grid.get(key);
    if (cell) cell.push(i);
    else grid.set(key, [i]);
  });

  const links = new Map<string, WalkLink[]>();
  stops.forEach((a) => {
    const cx = Math.floor(a.lng / CELL_DEG);
    const cy = Math.floor(a.lat / CELL_DEG);
    const candidates: number[] = [];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) candidates.push(...(grid.get(cellKey(cx + dx, cy + dy)) ?? []));
    }
    // Keep the original stop order so link order (and so search tie-breaking) is unchanged.
    candidates.sort((x, y) => x - y);
    const near: WalkLink[] = [];
    for (const j of candidates) {
      const b = stops[j];
      if (b.id === a.id) continue;
      const meters = haversineM(a, b);
      if (meters <= TRANSFER_WALK_RADIUS_M) near.push({ to: b.id, meters });
    }
    links.set(a.id, near);
  });
  return links;
}

/** Builds an immutable, indexed routing graph from plain network data. */
export function buildNetwork(input: NetworkInput): Network {
  const visitsByStop = indexVisits(input);
  return {
    stops: new Map(input.stops.map((s) => [s.id, s])),
    routes: new Map(input.routes.map((r) => [r.id, r])),
    fares: new Map(input.fares.map((f) => [f.group, f])),
    visitsByStop,
    walkLinks: indexWalkLinks(input, new Set(visitsByStop.keys())),
  };
}
