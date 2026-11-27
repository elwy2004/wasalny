import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, fail, ok, parseBody } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";

const MAX_JOURNEY_JSON = 200_000;
const point = z.object({ lat: z.number(), lng: z.number(), name: z.string().trim().min(1).max(160) });
const schema = z.object({ from: point, to: point, summary: z.string().max(300), journey: z.unknown() });

export const GET = handle(async () => {
  const user = await requireUser();
  const db = await getDb();
  const rows = await db.all<{ journey_json: string }>("SELECT * FROM favorite_routes WHERE user_id = ? ORDER BY created_at DESC", user.id);
  return ok(rows.map(({ journey_json, ...r }) => ({ ...r, journey: JSON.parse(journey_json) })));
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await parseBody(req, schema);
  const json = JSON.stringify(body.journey ?? null);
  if (json.length > MAX_JOURNEY_JSON) return fail("Journey is too large to save");
  const db = await getDb();
  const row = await db.get<{ id: number }>(
    `INSERT INTO favorite_routes (user_id, from_name, from_lat, from_lng, to_name, to_lat, to_lng, summary, journey_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    user.id, body.from.name, body.from.lat, body.from.lng, body.to.name, body.to.lat, body.to.lng, body.summary, json,
  );
  return ok({ id: row!.id }, { status: 201 });
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const id = Number(new URL(req.url).searchParams.get("id"));
  const db = await getDb();
  await db.run("DELETE FROM favorite_routes WHERE id = ? AND user_id = ?", id, user.id);
  return ok(null);
});
