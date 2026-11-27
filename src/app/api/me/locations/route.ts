import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, ok, parseBody } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";

const schema = z.object({
  label: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  lat: z.number().min(22).max(32),
  lng: z.number().min(24).max(37),
});

export const GET = handle(async () => {
  const user = await requireUser();
  const db = await getDb();
  return ok(await db.all("SELECT * FROM saved_locations WHERE user_id = ? ORDER BY id", user.id));
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const b = await parseBody(req, schema);
  const db = await getDb();
  const row = await db.get<{ id: number }>(
    "INSERT INTO saved_locations (user_id, label, name, lat, lng) VALUES (?, ?, ?, ?, ?) RETURNING id",
    user.id, b.label, b.name, b.lat, b.lng,
  );
  return ok({ id: row!.id }, { status: 201 });
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const db = await getDb();
  await db.run("DELETE FROM saved_locations WHERE id = ? AND user_id = ?", Number(new URL(req.url).searchParams.get("id")), user.id);
  return ok(null);
});
