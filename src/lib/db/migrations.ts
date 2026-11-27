import type { Db, Param } from "./index";
import tfc from "../../../data/tfc-gtfs.json";
import monorail from "../../../data/monorail.json";
import { NETWORK_UPDATES_2026_11_11 } from "./network-updates";

/**
 * One-off data changes that must also reach databases seeded earlier (production).
 * Each runs once, inside the boot transaction, and is recorded in app_meta.
 */
interface Migration {
  name: string;
  up: (db: Db) => Promise<void>;
}

const INSERT_CHUNK = 200;

async function insertMany(db: Db, table: string, columns: readonly string[], rows: readonly Param[][], conflict = ""): Promise<void> {
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    const chunk = rows.slice(i, i + INSERT_CHUNK);
    const tuple = `(${columns.map(() => "?").join(", ")})`;
    await db.run(`INSERT INTO ${table} (${columns.join(", ")}) VALUES ${chunk.map(() => tuple).join(", ")} ${conflict}`, ...chunk.flat());
  }
}

const TFC_SOURCE = "Transport for Cairo – road-transport GTFS (fieldwork 2019–2023, published Sep 2025), CC BY-NC-SA";
/** Survey fieldwork ended in 2023; used as the routes' last-verified date so they show as due for re-checking. */
const TFC_SURVEY_END = "2023-12-31";

const clock = (minute: number): string => `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

const MIGRATIONS: readonly Migration[] = [
  {
    // The made-up demo microbus/bus network is replaced by surveyed routes.
    name: "2026-11-04-retire-demo",
    up: async (db) => {
      await db.run("DELETE FROM routes WHERE is_demo = 1");
      await db.run("DELETE FROM fares WHERE is_demo = 1");
      await db.run("DELETE FROM stations WHERE is_demo = 1 AND NOT EXISTS (SELECT 1 FROM route_stops rs WHERE rs.station_id = stations.id)");
    },
  },
  // The 2018 survey import, its fares and Arabic names were superseded on 2026-11-11 by the
  // 2019–2023 feed below. They stay listed (as no-ops) so databases that ran them keep a true history.
  { name: "2026-11-04-tfc-2018", up: async () => undefined },
  { name: "2026-11-04-official-surface-fares", up: async () => undefined },
  { name: "2026-11-10-tfc-arabic-names", up: async () => undefined },
  {
    name: "2026-11-11-tfc-2019-2023",
    up: async (db) => {
      // Replace the 2018 network. Rider reports and fares on those routes go with it.
      await db.run("DELETE FROM fares WHERE fare_group LIKE 'TFC-%'");
      await db.run("DELETE FROM routes WHERE id LIKE 'TFC-%'");
      await db.run("DELETE FROM mode_notes WHERE type_code IN ('bus', 'microbus')");
      await db.run("DELETE FROM stations WHERE id LIKE 'TFC-%' AND NOT EXISTS (SELECT 1 FROM route_stops rs WHERE rs.station_id = stations.id)");

      await insertMany(
        db, "stations",
        ["id", "name_en", "name_ar", "kind", "lat", "lng", "data_source", "verification_status", "last_verified"],
        tfc.stops.map((s) => [s.id, s.en, s.ar, "stop", s.lat, s.lng, TFC_SOURCE, "unverified", TFC_SURVEY_END]),
        "ON CONFLICT (id) DO NOTHING",
      );
      await insertMany(
        db, "routes",
        ["id", "type_code", "ref", "name_en", "name_ar", "fare_group", "operating_hours", "hours_status", "data_source",
          "verification_status", "last_verified", "one_way", "speed_kmh", "vehicle_en", "vehicle_ar"],
        tfc.routes.map((r) => [
          r.id, r.mode, r.ref, r.en, r.ar, r.id, null, "unknown", TFC_SOURCE,
          "unverified", TFC_SURVEY_END, 1, r.speedKmh, r.vehicleEn, r.vehicleAr,
        ]),
        "ON CONFLICT (id) DO NOTHING",
      );
      await insertMany(
        db, "route_stops", ["route_id", "seq", "station_id"],
        tfc.routes.flatMap((r) => r.stops.map((sid, i) => [r.id, i, sid])),
        "ON CONFLICT DO NOTHING",
      );
      // Surveyed headways per time-of-day window, so waits follow the time of travel.
      await insertMany(
        db, "schedules", ["route_id", "first_departure", "last_departure", "headway_min", "verification_status"],
        tfc.routes.flatMap((r) => r.headways.map((w) => [r.id, clock(w.start), clock(w.end), w.headwayMin, "unverified"])),
      );
      await insertMany(
        db, "fares", ["fare_group", "rule_type", "rule_json", "effective_from", "data_source", "source_url", "verification_status", "last_verified"],
        tfc.routes.flatMap((r) => {
          const rule = OFFICIAL_FARES.find((f) => f.applies(r));
          return rule ? [[r.id, "flat", JSON.stringify({ fare: rule.fare }), rule.effectiveFrom, rule.source, rule.url, "estimated", "2026-11-11"]] : [];
        }),
        "ON CONFLICT (fare_group) DO NOTHING",
      );
      await insertMany(
        db, "mode_notes", ["type_code", "title_en", "title_ar", "body_en", "body_ar", "source_url", "verification_status", "last_verified"],
        (["microbus", "bus"] as const).map((type) => [
          type,
          "Source: Transport for Cairo (fieldwork 2019–2023)",
          "المصدر: Transport for Cairo (مسح ميداني 2019–2023)",
          `Routes, stops, travel times and time-of-day frequencies come from Transport for Cairo's field surveys of Greater Cairo (2019–2023), published September 2025. Lines may have changed since; riders can report changes. CTA bus and minibus fares use the official March 2026 tariff; other fares are not in the survey. Attribution: Transport for Cairo (TfC). Licence: CC BY-NC-SA (non-commercial, share-alike).`,
          `الخطوط والمحطات وأزمنة الرحلات ومعدلات التردد حسب الوقت مأخوذة من المسوح الميدانية لمؤسسة Transport for Cairo في القاهرة الكبرى (2019–2023)، المنشورة في سبتمبر 2025. قد تكون بعض الخطوط تغيّرت، ويمكن للركاب الإبلاغ عن ذلك. أجرة أتوبيسات وميني باص الهيئة حسب تعريفة مارس 2026 الرسمية؛ باقي الأجرة غير متوفرة في المسح. المصدر: Transport for Cairo. الرخصة: CC BY-NC-SA (غير تجاري).`,
          tfc.meta.url, "unverified", TFC_SURVEY_END,
        ]),
      );
    },
  },
  {
    // Full East Nile line (22 stations) open since late June 2026; station order from OpenStreetMap.
    name: "2026-11-11-monorail",
    up: async (db) => {
      await insertMany(
        db, "stations",
        ["id", "name_en", "name_ar", "kind", "lat", "lng", "data_source", "verification_status", "last_verified"],
        monorail.stops.map((s) => [s.id, s.en, s.ar, "station", s.lat, s.lng, "OpenStreetMap (ODbL)", "verified", "2026-11-11"]),
        "ON CONFLICT (id) DO NOTHING",
      );
      await db.run(
        `INSERT INTO routes (id, type_code, ref, name_en, name_ar, color, fare_group, operating_hours, hours_status, data_source, verification_status, last_verified, one_way)
         VALUES ('MR', 'monorail', 'MR', 'East Nile Monorail', 'مونوريل شرق النيل', '#C0392B', 'monorail', '06:00–19:50', 'verified', ?, 'verified', '2026-11-11', 0)
         ON CONFLICT (id) DO NOTHING`,
        "Stations: OpenStreetMap; hours: Ministry of Transport schedule from 29 Oct 2026 (Ahram Online)",
      );
      await insertMany(db, "route_stops", ["route_id", "seq", "station_id"], monorail.stops.map((s, i) => ["MR", i, s.id]), "ON CONFLICT DO NOTHING");
      await db.run(
        `INSERT INTO schedules (route_id, first_departure, last_departure, headway_min, verification_status)
         VALUES ('MR', '06:00', '19:50', NULL, 'verified')`,
      );
      await db.run(
        `INSERT INTO fares (fare_group, rule_type, rule_json, effective_from, data_source, source_url, verification_status, last_verified)
         VALUES ('monorail', 'bands', ?, '2026-05-09', 'Ministry of Transport monorail fares (reported by Egyptian Streets)', ?, 'verified', '2026-11-11')
         ON CONFLICT (fare_group) DO NOTHING`,
        JSON.stringify([
          { maxStops: 5, fare: 20 },
          { maxStops: 10, fare: 40 },
          { maxStops: 15, fare: 55 },
          { maxStops: 21, fare: 80 },
        ]),
        "https://egyptianstreets.com/2026/05/09/egypt-announced-monorail-ticket-prices/",
      );
    },
  },
  ...NETWORK_UPDATES_2026_11_11,
];

const CAIRO_TARIFF_URL = "https://www.youm7.com/story/2026/3/10/%D8%AA%D8%B9%D8%B1%D9%8A%D9%81%D8%A9-%D8%B1%D9%83%D9%88%D8%A8-%D8%A3%D8%AA%D9%88%D8%A8%D9%8A%D8%B3%D8%A7%D8%AA-%D8%A7%D9%84%D9%86%D9%82%D9%84-%D8%A7%D9%84%D8%B9%D8%A7%D9%85-%D8%A8%D8%A7%D9%84%D9%82%D8%A7%D9%87%D8%B1%D8%A9-%D8%A7%D9%84%D9%83%D8%A8%D8%B1%D9%89-%D8%A8%D8%B9%D8%AF-%D8%AA%D8%AD%D8%B1%D9%8A%D9%83-%D8%A3%D8%B3%D8%B9%D8%A7%D8%B1/7334986";

type TfcRoute = (typeof tfc.routes)[number];

const OFFICIAL_FARES: readonly { applies: (r: TfcRoute) => boolean; fare: number; effectiveFrom: string; source: string; url: string }[] = [
  {
    applies: (r) => r.agency === "CTA_M",
    fare: 19,
    effectiveFrom: "2026-03-10",
    source: "Cairo Governorate tariff (10 Mar 2026): regular minibus 19 EGP (AC minibus 25)",
    url: CAIRO_TARIFF_URL,
  },
  {
    applies: (r) => r.agency === "CTA",
    fare: 13,
    effectiveFrom: "2026-03-10",
    source: "Cairo Governorate tariff (10 Mar 2026): regular CTA bus 13 EGP (AC lines 25). Since 15 Jul 2026 prepaid-card riders pay 8 or 5 EGP for shorter trips",
    url: CAIRO_TARIFF_URL,
  },
  {
    // Only the line that actually ends at Giza Square; the tariff names that terminal.
    applies: (r) => r.agency === "P_O_14" && /giza square/i.test(r.en) && /october/i.test(r.longName),
    fare: 19,
    effectiveFrom: "2026-03-10",
    source: "Giza Governorate tariff (10 Mar 2026): Giza Square – 6th of October 19 EGP",
    url: "https://www.youm7.com/7335065",
  },
];

export async function runDataMigrations(db: Db): Promise<boolean> {
  let changed = false;
  for (const m of MIGRATIONS) {
    const key = `migration:${m.name}`;
    if (await db.get("SELECT 1 FROM app_meta WHERE key = ?", key)) continue;
    await m.up(db);
    await db.run("INSERT INTO app_meta (key, value) VALUES (?, ?)", key, new Date().toISOString());
    changed = true;
  }
  if (changed) {
    await db.run(
      `INSERT INTO app_meta (key, value) VALUES ('network_version', '1')
       ON CONFLICT (key) DO UPDATE SET value = (app_meta.value::int + 1)::text`,
    );
  }
  return changed;
}
