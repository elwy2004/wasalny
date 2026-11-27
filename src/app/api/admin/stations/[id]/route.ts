import { getDb } from "@/lib/db";
import { handle, fail, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { stationInput } from "@/lib/server/admin-schemas";
import { invalidateNetwork } from "@/lib/server/network-store";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const b = await parseBody(req, stationInput);
  const db = await getDb();
  const res = await db.run(
    `UPDATE stations SET name_en = ?, name_ar = ?, kind = ?, lat = ?, lng = ?, wheelchair = ?, data_source = ?,
            verification_status = ?, last_verified = CURRENT_DATE::text, is_demo = ? WHERE id = ?`,
    b.nameEn, b.nameAr, b.kind, b.lat, b.lng, b.wheelchair, b.dataSource, b.verification, b.isDemo ? 1 : 0, id,
  );
  if (res.rowCount === 0) return fail("Station not found", 404);
  await invalidateNetwork(db);
  return ok({ id });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const db = await getDb();
  if (await db.get("SELECT 1 FROM route_stops WHERE station_id = ?", id)) return fail("Station is used by a route; remove it from routes first", 409);
  const res = await db.run("DELETE FROM stations WHERE id = ?", id);
  if (res.rowCount === 0) return fail("Station not found", 404);
  await invalidateNetwork(db);
  return ok(null);
});
