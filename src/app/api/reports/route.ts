import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, ok, parseBody, rateLimit } from "@/lib/server/api";
import { getSessionUser } from "@/lib/server/auth";

const schema = z.object({
  kind: z.enum(["wrong_info", "fare_update", "new_route", "disruption", "other"]),
  routeId: z.string().max(60).optional(),
  stationId: z.string().max(60).optional(),
  message: z.string().trim().min(5).max(2000),
  payload: z
    .object({
      fare: z.number().positive().max(10_000).optional(),
      fromName: z.string().max(160).optional(),
      toName: z.string().max(160).optional(),
      stops: z.array(z.string().max(160)).max(40).optional(),
      mode: z.string().max(20).optional(),
    })
    .optional(),
});

export const POST = handle(async (req: Request) => {
  rateLimit(req, "reports", 10, 10 * 60_000);
  const body = await parseBody(req, schema);
  const user = await getSessionUser();
  const db = await getDb();
  const exists = async (table: "routes" | "stations", id?: string) =>
    id && (await db.get(`SELECT 1 FROM ${table} WHERE id = ?`, id)) ? id : null;
  const row = await db.get<{ id: number }>(
    "INSERT INTO user_reports (user_id, kind, route_id, station_id, message, payload_json) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
    user?.id ?? null, body.kind, await exists("routes", body.routeId), await exists("stations", body.stationId), body.message, JSON.stringify(body.payload ?? {}),
  );
  return ok({ id: row!.id }, { status: 201 });
});
