import type { Db } from "@/lib/db";
import { HttpError } from "./api";
import type { RouteInput } from "./admin-schemas";

const today = (): string => new Date().toISOString().slice(0, 10);

/** Writes a route, its ordered stops and (optionally) its fare inside the caller's transaction. */
export async function saveRoute(db: Db, id: string, input: RouteInput, isNew: boolean): Promise<void> {
  const placeholders = input.stops.map(() => "?").join(",");
  const found = await db.get<{ n: number }>(`SELECT COUNT(DISTINCT id)::int AS n FROM stations WHERE id IN (${placeholders})`, ...input.stops);
  if (found?.n !== new Set(input.stops).size) throw new HttpError(400, "One or more stops do not exist");

  const fareGroup = input.fareGroup || id;
  const verifiedOn = input.verification === "verified" || input.verification === "community" ? today() : null;
  const values = [
    input.type, input.ref ?? null, input.nameEn, input.nameAr, input.color ?? null, fareGroup, input.operatingHours ?? null,
    input.dataSource, input.verification, verifiedOn, input.isDemo ? 1 : 0, input.active ? 1 : 0, input.womenOnlyCar ? 1 : 0,
    input.oneWay ? 1 : 0,
  ];
  if (isNew) {
    if (await db.get("SELECT 1 FROM routes WHERE id = ?", id)) throw new HttpError(409, "A route with this id already exists");
    await db.run(
      `INSERT INTO routes (type_code, ref, name_en, name_ar, color, fare_group, operating_hours, data_source, verification_status, last_verified, is_demo, active, women_only_car, one_way, id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ...values, id,
    );
  } else {
    const res = await db.run(
      `UPDATE routes SET type_code = ?, ref = ?, name_en = ?, name_ar = ?, color = ?, fare_group = ?, operating_hours = ?, data_source = ?,
              verification_status = ?, last_verified = COALESCE(?, last_verified), is_demo = ?, active = ?, women_only_car = ?, one_way = ?, updated_at = now()
        WHERE id = ?`,
      ...values, id,
    );
    if (res.rowCount === 0) throw new HttpError(404, "Route not found");
  }

  await db.run("DELETE FROM route_stops WHERE route_id = ?", id);
  for (const [i, sid] of input.stops.entries()) {
    await db.run("INSERT INTO route_stops (route_id, seq, station_id) VALUES (?, ?, ?)", id, i, sid);
  }

  if (input.fare) {
    const rule = input.fare.type === "flat" ? { fare: input.fare.fare } : input.fare.bands;
    await db.run(
      `INSERT INTO fares (fare_group, rule_type, rule_json, data_source, verification_status, last_verified, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (fare_group) DO UPDATE SET rule_type = excluded.rule_type, rule_json = excluded.rule_json,
         data_source = excluded.data_source, verification_status = excluded.verification_status,
         last_verified = excluded.last_verified, is_demo = excluded.is_demo, updated_at = now()`,
      fareGroup, input.fare.type, JSON.stringify(rule), input.dataSource, input.verification, today(), input.isDemo ? 1 : 0,
    );
  }
}
