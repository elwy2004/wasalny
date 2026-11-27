import { getDb } from "@/lib/db";
import { handle, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { stationInput } from "@/lib/server/admin-schemas";
import { invalidateNetwork } from "@/lib/server/network-store";

export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  const like = `%${q}%`;
  const db = await getDb();
  return ok(await db.all(
    `SELECT s.*, (SELECT COUNT(*)::int FROM route_stops rs WHERE rs.station_id = s.id) AS route_count FROM stations s
      WHERE ? = '' OR s.name_en ILIKE ? OR s.name_ar ILIKE ? OR s.id ILIKE ? ORDER BY s.name_en LIMIT 5000`,
    q, like, like, like,
  ));
});

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const b = await parseBody(req, stationInput);
  const id = `S-${Date.now().toString(36)}`;
  const db = await getDb();
  await db.run(
    `INSERT INTO stations (id, name_en, name_ar, kind, lat, lng, wheelchair, data_source, verification_status, last_verified, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_DATE::text, ?)`,
    id, b.nameEn, b.nameAr, b.kind, b.lat, b.lng, b.wheelchair, b.dataSource, b.verification, b.isDemo ? 1 : 0,
  );
  await invalidateNetwork(db);
  return ok({ id, nameEn: b.nameEn, nameAr: b.nameAr, lat: b.lat, lng: b.lng, kind: b.kind }, { status: 201 });
});
