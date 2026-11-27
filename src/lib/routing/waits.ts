import { MINUTES_PER_DAY } from "./timing";
import type { Network, NetRoute } from "./types";

/** Expected wait for a random arrival at the stop: half the headway, plus a minute to board. */
export const waitForHeadway = (headwayMin: number): number => headwayMin / 2 + 1;

function headwayAt(route: NetRoute, minute: number): number | null {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const window = route.headways?.find((w) => (m >= w.start && m < w.end) || (m + MINUTES_PER_DAY >= w.start && m + MINUTES_PER_DAY < w.end));
  return window ? window.headwayMin : null;
}

/**
 * The same network with each route's wait set from its headway at the given time of day.
 * Routes without a window for that time keep their all-day average.
 */
export function networkAt(network: Network, minute: number): Network {
  let changed = false;
  const routes = new Map(
    [...network.routes].map(([id, route]) => {
      const headway = headwayAt(route, minute);
      if (headway === null) return [id, route];
      const waitMin = waitForHeadway(headway);
      if (waitMin === route.waitMin) return [id, route];
      changed = true;
      return [id, { ...route, waitMin }];
    }),
  );
  return changed ? { ...network, routes } : network;
}
