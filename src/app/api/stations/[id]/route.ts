import { getDb } from "@/lib/db";
import { handle, fail, ok } from "@/lib/server/api";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const db = await getDb();
  const station = await db.get("SELECT * FROM stations WHERE id = ?", id);
  if (!station) return fail("Station not found", 404);
  const routes = await db.all(
    `SELECT DISTINCT r.id, r.type_code, r.ref, r.name_en, r.name_ar, COALESCE(r.color, t.color) AS color, r.is_demo, r.verification_status
       FROM route_stops rs JOIN routes r ON r.id = rs.route_id JOIN transport_types t ON t.code = r.type_code
      WHERE rs.station_id = ? AND r.active = 1`,
    id,
  );
  return ok({ station, routes });
});
