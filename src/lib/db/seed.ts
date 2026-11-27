import type { Db, Param } from "./index";
import bcrypt from "bcryptjs";
import metro from "../../../data/metro.json";
import places from "../../../data/places.json";

const TODAY = "2026-11-03";
const METRO_FARE_SOURCE = "https://egyptianstreets.com/2026/03/27/egypt-raises-train-and-metro-ticket-prices-starting-today/";
const MONORAIL_SOURCE = "https://egyptianstreets.com/2026/05/09/egypt-announced-monorail-ticket-prices/";

const TRANSPORT_TYPES = [
  // code, en, ar, color, speed km/h, wait min, routable
  ["metro", "Metro", "مترو الأنفاق", "#1769AA", 36, 4, 1],
  ["microbus", "Microbus", "ميكروباص", "#FF9F43", 22, 7, 1],
  ["bus", "Public bus", "أتوبيس نقل عام", "#2E9E6A", 16, 12, 1],
  ["brt", "BRT", "الأتوبيس الترددي BRT", "#8E44AD", 30, 6, 1],
  ["lrt", "LRT (Light Rail)", "القطار الكهربائي الخفيف LRT", "#00A3A3", 60, 15, 1],
  ["monorail", "Monorail", "المونوريل", "#C0392B", 45, 10, 1],
  ["train", "Train (ENR)", "قطارات السكة الحديد", "#6D4C41", 60, 20, 1],
  ["walk", "Walk", "مشي", "#7A869A", 4.5, 0, 0],
] as const;

const MODE_NOTES = [
  {
    type: "monorail",
    en: ["East Nile Monorail", "Phase 1 runs between El-Moshir Tantawy and the New Administrative Capital (22 stations), daily 6 am–6 pm. Single-ride fares: up to 5 stations 20 EGP, 10 stations 40 EGP, 15 stations 55 EGP, full line 80 EGP (50% off for over-60s and passengers with disabilities). Station coordinates are not yet in WASALNY, so the monorail is not used in journey planning."],
    ar: ["مونوريل شرق النيل", "المرحلة الأولى تعمل بين محطة المشير طنطاوي والعاصمة الإدارية الجديدة (22 محطة) يوميًا من 6 صباحًا حتى 6 مساءً. سعر التذكرة: حتى 5 محطات 20 جنيه، 10 محطات 40 جنيه، 15 محطة 55 جنيه، الخط كامل 80 جنيه (خصم 50% لكبار السن وذوي الهمم). إحداثيات المحطات غير متاحة بعد في وصلني، لذلك لا يُستخدم المونوريل في تخطيط الرحلات."],
    source: MONORAIL_SOURCE, status: "verified",
  },
  {
    type: "lrt",
    en: ["LRT (Light Rail Transit)", "Runs east from Adly Mansour (interchange with Metro Line 3) towards El-Obour, El-Shorouk, Badr and 10th of Ramadan, with a branch to the New Administrative Capital. Published fares have changed since opening and the current table could not be confirmed, so WASALNY does not show an LRT price yet."],
    ar: ["القطار الكهربائي الخفيف LRT", "يبدأ من محطة عدلي منصور (تبادلية مع الخط الثالث للمترو) متجهًا إلى العبور والشروق وبدر والعاشر من رمضان، مع فرع إلى العاصمة الإدارية. تغيّرت الأسعار المعلنة منذ الافتتاح ولم نتمكن من تأكيد الجدول الحالي، لذلك لا يعرض وصلني سعرًا للـ LRT بعد."],
    source: "https://www.egyptindependent.com/egypt-lrt-ticket-prices-itinerary-and-stations-after-start-of-operation/", status: "unverified",
  },
  {
    type: "brt",
    en: ["Ring Road BRT", "Adly Mansour is an interchange for the Ring Road Bus Rapid Transit. Route and station data have not been published as an open dataset; administrators can add verified BRT routes from the admin dashboard."],
    ar: ["الأتوبيس الترددي BRT على الطريق الدائري", "محطة عدلي منصور تبادلية مع الأتوبيس الترددي على الطريق الدائري. لم تُنشر بيانات المسارات والمحطات كبيانات مفتوحة؛ يمكن للمشرفين إضافة مسارات BRT موثقة من لوحة التحكم."],
    source: null, status: "unverified",
  },
  {
    type: "train",
    en: ["Egyptian National Railways", "Long-distance fares rose 12.5% and short-distance fares 25% on 27 March 2026. Book and check exact fares on the official ENR channels; intercity rail is not part of WASALNY's city journey planner yet."],
    ar: ["السكك الحديدية المصرية", "ارتفعت أسعار تذاكر المسافات الطويلة 12.5% والقصيرة 25% اعتبارًا من 27 مارس 2026. احجز وتأكد من السعر الدقيق عبر القنوات الرسمية للسكة الحديد؛ القطارات بين المدن ليست جزءًا من مخطط الرحلات داخل المدينة بعد."],
    source: METRO_FARE_SOURCE, status: "verified",
  },
] as const;

const INSERT_CHUNK = 200;

/** Multi-row INSERT in chunks: one round trip per chunk instead of per row. */
async function insertMany(db: Db, table: string, columns: readonly string[], rows: readonly Param[][]): Promise<void> {
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    const chunk = rows.slice(i, i + INSERT_CHUNK);
    const tuple = `(${columns.map(() => "?").join(", ")})`;
    await db.run(`INSERT INTO ${table} (${columns.join(", ")}) VALUES ${chunk.map(() => tuple).join(", ")}`, ...chunk.flat());
  }
}

async function seedTypes(db: Db) {
  await insertMany(db, "transport_types", ["code", "name_en", "name_ar", "color", "avg_speed_kmh", "avg_wait_min", "routable"], TRANSPORT_TYPES.map((t) => [...t]));
  await db.run("INSERT INTO governorates (id, name_en, name_ar) VALUES (1, 'Cairo', 'القاهرة'), (2, 'Giza', 'الجيزة')");
  await db.run("INSERT INTO cities (id, governorate_id, name_en, name_ar) VALUES (1, 1, 'Cairo', 'القاهرة'), (2, 2, 'Giza', 'الجيزة')");
}

async function seedMetro(db: Db) {
  await insertMany(
    db, "stations",
    ["id", "name_en", "name_ar", "kind", "lat", "lng", "opened_on", "data_source", "verification_status", "last_verified"],
    metro.stations.map((s) => [s.id, s.en, s.ar, "station", s.lat, s.lng, s.opened || null, "Wikidata (CC0)", "verified", TODAY]),
  );
  await insertMany(
    db, "routes",
    ["id", "type_code", "ref", "name_en", "name_ar", "color", "fare_group", "operating_hours", "hours_status", "data_source", "verification_status", "last_verified", "women_only_car"],
    metro.lines.map((l) => [
      l.id, "metro", l.id.replace(/[AB]$/, ""), l.en, l.ar, l.color, "metro", "05:00–00:00", "estimated",
      "Wikidata (CC0) station order; National Authority for Tunnels", "verified", TODAY, 1,
    ]),
  );
  await insertMany(db, "route_stops", ["route_id", "seq", "station_id"], metro.lines.flatMap((l) => l.stops.map((sid, i) => [l.id, i, sid])));
  await insertMany(
    db, "schedules", ["route_id", "first_departure", "last_departure", "headway_min", "verification_status"],
    metro.lines.map((l) => [l.id, "05:00", "00:00", 5, "estimated"]),
  );
  await db.run(
    `INSERT INTO fares (fare_group, rule_type, rule_json, effective_from, data_source, source_url, verification_status, last_verified)
     VALUES ('metro', 'bands', ?, '2026-03-27', 'Ministry of Transport fare revision (reported by Egyptian Streets)', ?, 'verified', ?)`,
    JSON.stringify([
      { maxStops: 9, fare: 10 },
      { maxStops: 16, fare: 12 },
      { maxStops: 23, fare: 15 },
      { maxStops: 39, fare: 20 },
    ]),
    METRO_FARE_SOURCE,
    TODAY,
  );
}

async function seedReference(db: Db) {
  await insertMany(
    db, "mode_notes", ["type_code", "title_en", "title_ar", "body_en", "body_ar", "source_url", "verification_status", "last_verified"],
    MODE_NOTES.map((n) => [n.type, n.en[0], n.ar[0], n.en[1], n.ar[1], n.source, n.status, TODAY]),
  );
  await insertMany(
    db, "places", ["name_en", "name_ar", "aliases", "lat", "lng", "category"],
    places.places.map((p) => [p.en, p.ar, p.aliases, p.lat, p.lng, p.category]),
  );
}

async function seedAdmin(db: Db) {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("[wasalny] ADMIN_EMAIL / ADMIN_PASSWORD not set: no admin account seeded.");
    return;
  }
  await db.run("INSERT INTO users (email, name, password_hash, role) VALUES (?, 'Admin', ?, 'admin')", email.toLowerCase(), bcrypt.hashSync(password, 10));
}

/** Runs inside the caller's transaction. */
export async function seedDatabase(db: Db): Promise<void> {
  await seedTypes(db);
  await seedMetro(db);
  await seedReference(db);
  await seedAdmin(db);
  await db.run("INSERT INTO app_meta (key, value) VALUES ('network_version', '1') ON CONFLICT (key) DO NOTHING");
}
