import { getDb } from "@/lib/db";
import { handle, ok } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";

export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const status = new URL(req.url).searchParams.get("status") ?? "pending";
  const db = await getDb();
  return ok(await db.all(
    `SELECT u.*, r.name_en AS route_name, s.name_en AS station_name, us.email AS user_email
       FROM user_reports u LEFT JOIN routes r ON r.id = u.route_id LEFT JOIN stations s ON s.id = u.station_id
       LEFT JOIN users us ON us.id = u.user_id
      WHERE (? = 'all' OR u.status = ?) ORDER BY u.created_at DESC LIMIT 200`,
    status, status,
  ));
});
