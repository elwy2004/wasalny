import { handle, ok } from "@/lib/server/api";
import { getNetwork } from "@/lib/server/network-store";
import type { OfflineRail } from "@/lib/offline/rail";

const RAIL_MODES = new Set(["metro", "monorail"]);

/** The metro and monorail network, small enough for a phone to keep and plan with when offline. */
export const GET = handle(async () => {
  const network = await getNetwork();
  const routes = [...network.routes.values()].filter((r) => RAIL_MODES.has(r.mode));
  const stopIds = new Set(routes.flatMap((r) => r.stops));
  const groups = new Set(routes.map((r) => r.fareGroup));
  const rail: OfflineRail = {
    savedAt: new Date().toISOString(),
    routes,
    stops: [...network.stops.values()].filter((s) => stopIds.has(s.id)),
    fares: [...network.fares.values()].filter((f) => groups.has(f.group)),
  };
  return ok(rail);
});
