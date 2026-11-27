import { getDb, transaction } from "@/lib/db";
import { handle, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { routeInput } from "@/lib/server/admin-schemas";
import { saveRoute } from "@/lib/server/admin-routes";
import { invalidateNetwork } from "@/lib/server/network-store";

export const GET = handle(async () => {
  await requireAdmin();
  const db = await getDb();
  return ok(await db.all(
    `SELECT r.*, (SELECT COUNT(*)::int FROM route_stops rs WHERE rs.route_id = r.id) AS stop_count,
            (SELECT COUNT(*)::int FROM user_reports u WHERE u.route_id = r.id AND u.status = 'pending') AS open_reports,
            f.rule_type AS fare_type, f.rule_json AS fare_json
       FROM routes r LEFT JOIN fares f ON f.fare_group = COALESCE(r.fare_group, r.id)
      ORDER BY r.type_code, r.id`,
  ));
});

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const input = await parseBody(req, routeInput);
  const id = input.id ?? `${input.type.toUpperCase()}-${Date.now().toString(36)}`;
  await transaction(async (tx) => {
    await saveRoute(tx, id, input, true);
    await invalidateNetwork(tx);
  });
  return ok({ id }, { status: 201 });
});
