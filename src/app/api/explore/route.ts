import { getDb } from "@/lib/db";
import { handle, fail, ok } from "@/lib/server/api";

const TYPES = ["metro", "microbus", "bus", "brt", "lrt", "monorail", "train"] as const;
type ExploreType = (typeof TYPES)[number];

interface RouteRow { id: string; ref: string | null; name_en: string; name_ar: string; color: string | null; type_color: string; verification_status: string; is_demo: number; operating_hours: string | null; last_verified: string | null; stop_count: number; first_stop_en: string | null; first_stop_ar: string | null; last_stop_en: string | null; last_stop_ar: string | null }

export const GET = handle(async (req: Request) => {
  const params = new URL(req.url).searchParams;
  const type = params.get("type") as ExploreType | null;
  if (!type || !TYPES.includes(type)) return fail(`type must be one of ${TYPES.join(", ")}`);
  const q = (params.get("q") ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const db = await getDb();

  const routes = await db.all<RouteRow>(
    `SELECT r.id, r.ref, r.name_en, r.name_ar, r.color, t.color AS type_color, r.verification_status, r.is_demo, r.operating_hours, r.last_verified,
            (SELECT COUNT(*)::int FROM route_stops rs WHERE rs.route_id = r.id) AS stop_count,
            (SELECT s.name_en FROM route_stops rs JOIN stations s ON s.id = rs.station_id WHERE rs.route_id = r.id ORDER BY rs.seq LIMIT 1) AS first_stop_en,
            (SELECT s.name_ar FROM route_stops rs JOIN stations s ON s.id = rs.station_id WHERE rs.route_id = r.id ORDER BY rs.seq LIMIT 1) AS first_stop_ar,
            (SELECT s.name_en FROM route_stops rs JOIN stations s ON s.id = rs.station_id WHERE rs.route_id = r.id ORDER BY rs.seq DESC LIMIT 1) AS last_stop_en,
            (SELECT s.name_ar FROM route_stops rs JOIN stations s ON s.id = rs.station_id WHERE rs.route_id = r.id ORDER BY rs.seq DESC LIMIT 1) AS last_stop_ar
       FROM routes r JOIN transport_types t ON t.code = r.type_code
      WHERE r.type_code = ? AND r.active = 1
        AND (? = '' OR r.name_en ILIKE ? OR r.name_ar ILIKE ? OR r.ref ILIKE ?
             OR EXISTS (SELECT 1 FROM route_stops rs JOIN stations s ON s.id = rs.station_id
                         WHERE rs.route_id = r.id AND (s.name_en ILIKE ? OR s.name_ar ILIKE ?)))
      ORDER BY r.id`,
    type, q, like, like, like, like, like,
  );

  const fare = await db.get("SELECT rule_type, rule_json, effective_from, source_url, verification_status, last_verified, is_demo FROM fares WHERE fare_group = ?", type);
  const notes = await db.all("SELECT title_en, title_ar, body_en, body_ar, source_url, verification_status, last_verified FROM mode_notes WHERE type_code = ?", type);
  const stations = type === "metro"
    ? await db.all(
        `SELECT s.id, s.name_en, s.name_ar, s.lat, s.lng, s.opened_on, string_agg(DISTINCT r.ref, ',') AS lines
           FROM stations s JOIN route_stops rs ON rs.station_id = s.id JOIN routes r ON r.id = rs.route_id
          WHERE r.type_code = 'metro' AND (? = '' OR s.name_en ILIKE ? OR s.name_ar ILIKE ?)
          GROUP BY s.id ORDER BY s.name_en`,
        q, like, like,
      )
    : [];

  return ok({ routes, fare: fare ?? null, notes, stations });
});
