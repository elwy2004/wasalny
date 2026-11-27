import { getDb, transaction } from "@/lib/db";
import { handle, fail, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { routeInput } from "@/lib/server/admin-schemas";
import { saveRoute } from "@/lib/server/admin-routes";
import { invalidateNetwork } from "@/lib/server/network-store";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const input = await parseBody(req, routeInput);
  await transaction(async (tx) => {
    await saveRoute(tx, id, input, false);
    await invalidateNetwork(tx);
  });
  return ok({ id });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const deleted = await transaction(async (tx) => {
    const res = await tx.run("DELETE FROM routes WHERE id = ?", id);
    // A route-specific fare goes with it; shared fare groups (e.g. metro) stay while other routes use them.
    await tx.run("DELETE FROM fares WHERE fare_group = ? AND NOT EXISTS (SELECT 1 FROM routes WHERE COALESCE(fare_group, id) = ?)", id, id);
    await invalidateNetwork(tx);
    return res.rowCount;
  });
  if (deleted === 0) return fail("Route not found", 404);
  return ok(null);
});

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const db = await getDb();
  const route = await db.get<{ fare_group: string | null }>("SELECT * FROM routes WHERE id = ?", id);
  if (!route) return fail("Route not found", 404);
  const stops = await db.all<{ station_id: string }>("SELECT station_id FROM route_stops WHERE route_id = ? ORDER BY seq", id);
  const fare = (await db.get("SELECT * FROM fares WHERE fare_group = ?", route.fare_group ?? id)) ?? null;
  return ok({ route, stops: stops.map((s) => s.station_id), fare });
});
