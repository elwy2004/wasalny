import { getDb, type Db } from "@/lib/db";
import { buildNetwork } from "@/lib/routing/network";
import { waitForHeadway } from "@/lib/routing/waits";
import type { FareRule, HeadwayWindow, Mode, Network, NetRoute, NetStop, Verification } from "@/lib/routing/types";

interface StopRow { id: string; name_en: string; name_ar: string; lat: number; lng: number; is_demo: number; wheelchair: NetStop["wheelchair"] }
interface RouteRow {
  id: string; type_code: Mode; ref: string | null; name_en: string; name_ar: string; color: string | null;
  fare_group: string | null; verification_status: Verification; is_demo: number; women_only_car: number;
  operating_hours: string | null; type_color: string; avg_speed_kmh: number; avg_wait_min: number; headway_min: number | null;
  one_way: number; speed_kmh: number | null; vehicle_en: string | null; vehicle_ar: string | null;
}
interface FareRow { fare_group: string; rule_type: "bands" | "flat"; rule_json: string; verification_status: Verification; last_verified: string | null; source_url: string | null; is_demo: number }

async function loadFromDb(db: Db): Promise<Network> {
  const stops = (await db.all<StopRow>("SELECT id, name_en, name_ar, lat, lng, is_demo, wheelchair FROM stations")).map(
    (s): NetStop => ({ id: s.id, nameEn: s.name_en, nameAr: s.name_ar, lat: s.lat, lng: s.lng, isDemo: s.is_demo === 1, wheelchair: s.wheelchair }),
  );

  const stopsByRoute = new Map<string, string[]>();
  for (const rs of await db.all<{ route_id: string; station_id: string }>("SELECT route_id, station_id FROM route_stops ORDER BY route_id, seq")) {
    stopsByRoute.set(rs.route_id, [...(stopsByRoute.get(rs.route_id) ?? []), rs.station_id]);
  }

  const routeRows = await db.all<RouteRow>(
    `SELECT r.*, t.color AS type_color, t.avg_speed_kmh, t.avg_wait_min,
            (SELECT AVG(headway_min) FROM schedules s WHERE s.route_id = r.id) AS headway_min
       FROM routes r JOIN transport_types t ON t.code = r.type_code
      WHERE r.active = 1 AND t.routable = 1`,
  );

  const windows = new Map<string, HeadwayWindow[]>();
  for (const s of await db.all<{ route_id: string; first_departure: string | null; last_departure: string | null; headway_min: number | null }>(
    "SELECT route_id, first_departure, last_departure, headway_min FROM schedules WHERE headway_min IS NOT NULL AND first_departure IS NOT NULL AND last_departure IS NOT NULL",
  )) {
    const start = toMinute(s.first_departure!);
    const end = toMinute(s.last_departure!);
    if (start === null || end === null) continue;
    windows.set(s.route_id, [...(windows.get(s.route_id) ?? []), { start, end: end <= start ? end + 1440 : end, headwayMin: s.headway_min! }]);
  }

  const routes = routeRows
    .map((r): NetRoute => ({
      id: r.id, mode: r.type_code, ref: r.ref, nameEn: r.name_en, nameAr: r.name_ar, color: r.color ?? r.type_color,
      fareGroup: r.fare_group ?? r.id, stops: stopsByRoute.get(r.id) ?? [], speedKmh: r.speed_kmh ?? r.avg_speed_kmh,
      // Expected wait is half the headway when a schedule exists, else the mode average.
      waitMin: r.headway_min ? waitForHeadway(r.headway_min) : r.avg_wait_min,
      verification: r.verification_status, isDemo: r.is_demo === 1, womenOnlyCar: r.women_only_car === 1,
      operatingHours: r.operating_hours, oneWay: r.one_way === 1, vehicleEn: r.vehicle_en, vehicleAr: r.vehicle_ar,
      headways: windows.get(r.id),
    }))
    .filter((r) => r.stops.length >= 2);

  const fares = (await db.all<FareRow>("SELECT * FROM fares")).map((f): FareRule => {
    const rule = JSON.parse(f.rule_json) as { fare?: number } | { maxStops: number; fare: number }[];
    return {
      group: f.fare_group, type: f.rule_type,
      bands: Array.isArray(rule) ? rule : [],
      flatFare: !Array.isArray(rule) && typeof rule.fare === "number" ? rule.fare : null,
      verification: f.verification_status, lastVerified: f.last_verified, sourceUrl: f.source_url, isDemo: f.is_demo === 1,
    };
  });

  return buildNetwork({ stops, routes, fares });
}

function toMinute(clock: string): number | null {
  const m = clock.match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

let cached: { version: string; network: Network } | null = null;

async function currentVersion(db: Db): Promise<string> {
  return (await db.get<{ value: string }>("SELECT value FROM app_meta WHERE key = 'network_version'"))?.value ?? "0";
}

/**
 * Routing graph cached per server instance. A version number in the database
 * lets every instance notice admin edits made on another instance.
 */
export async function getNetwork(): Promise<Network> {
  const db = await getDb();
  const version = await currentVersion(db);
  if (cached?.version !== version) cached = { version, network: await loadFromDb(db) };
  return cached.network;
}

/** Call after any write that changes stations, routes or fares. */
export async function invalidateNetwork(db?: Db): Promise<void> {
  const conn = db ?? (await getDb());
  await conn.run(
    `INSERT INTO app_meta (key, value) VALUES ('network_version', '1')
     ON CONFLICT (key) DO UPDATE SET value = (app_meta.value::int + 1)::text`,
  );
}
