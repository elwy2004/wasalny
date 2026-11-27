import { handle, fail, ok } from "@/lib/server/api";
import { getNetwork } from "@/lib/server/network-store";
import { haversineM } from "@/lib/routing/geo";

const DEFAULT_RADIUS_M = 2000;
const MAX_RADIUS_M = 10_000;
const MAX_RESULTS = 25;

export const GET = handle(async (req: Request) => {
  const params = new URL(req.url).searchParams;
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  const radius = Math.min(Number(params.get("radius")) || DEFAULT_RADIUS_M, MAX_RADIUS_M);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 22 || lat > 32 || lng < 24 || lng > 37) {
    return fail("lat/lng must be a location in Egypt");
  }
  const network = await getNetwork();
  const results = [...network.stops.values()]
    .map((s) => ({ stop: s, meters: Math.round(haversineM({ lat, lng }, s)) }))
    .filter((x) => x.meters <= radius && (network.visitsByStop.get(x.stop.id)?.length ?? 0) > 0)
    .sort((a, b) => a.meters - b.meters)
    .slice(0, MAX_RESULTS)
    .map(({ stop, meters }) => {
      const routes = [...new Set((network.visitsByStop.get(stop.id) ?? []).map((v) => v.routeId))].map((id) => {
        const r = network.routes.get(id)!;
        return { id, mode: r.mode, ref: r.ref, nameEn: r.nameEn, nameAr: r.nameAr, color: r.color, isDemo: r.isDemo };
      });
      return { ...stop, meters, routes };
    });
  return ok(results);
});
