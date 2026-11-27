import { getDb } from "@/lib/db";
import { handle, fail, ok } from "@/lib/server/api";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const db = await getDb();
  const route = await db.get<{ fare_group: string | null }>(
    `SELECT r.*, t.name_en AS type_name_en, t.name_ar AS type_name_ar, t.color AS type_color
       FROM routes r JOIN transport_types t ON t.code = r.type_code WHERE r.id = ?`,
    id,
  );
  if (!route) return fail("Route not found", 404);
  const stops = await db.all(
    `SELECT s.id, s.name_en, s.name_ar, s.lat, s.lng, s.wheelchair, s.verification_status, s.is_demo,
            (SELECT string_agg(DISTINCT rs2.route_id, ',') FROM route_stops rs2 WHERE rs2.station_id = s.id AND rs2.route_id != rs.route_id) AS connections
       FROM route_stops rs JOIN stations s ON s.id = rs.station_id WHERE rs.route_id = ? ORDER BY rs.seq`,
    id,
  );
  const fare = (await db.get("SELECT * FROM fares WHERE fare_group = ?", route.fare_group ?? id)) ?? null;
  const schedule = await db.all("SELECT * FROM schedules WHERE route_id = ?", id);
  return ok({ route, stops, fare, schedule });
});
