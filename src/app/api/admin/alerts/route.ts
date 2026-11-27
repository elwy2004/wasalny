import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";

const schema = z.object({
  routeId: z.string().max(60).nullable().optional(),
  titleEn: z.string().trim().min(3).max(160),
  titleAr: z.string().trim().min(3).max(160),
  bodyEn: z.string().max(1000).default(""),
  bodyAr: z.string().max(1000).default(""),
});

export const GET = handle(async () => {
  await requireAdmin();
  const db = await getDb();
  return ok(await db.all("SELECT * FROM alerts ORDER BY created_at DESC LIMIT 100"));
});

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const b = await parseBody(req, schema);
  const db = await getDb();
  const row = await db.get<{ id: number }>(
    "INSERT INTO alerts (route_id, title_en, title_ar, body_en, body_ar) VALUES (?, ?, ?, ?, ?) RETURNING id",
    b.routeId || null, b.titleEn, b.titleAr, b.bodyEn, b.bodyAr,
  );
  return ok({ id: row!.id }, { status: 201 });
});

export const DELETE = handle(async (req: Request) => {
  await requireAdmin();
  const db = await getDb();
  await db.run("UPDATE alerts SET active = 0 WHERE id = ?", Number(new URL(req.url).searchParams.get("id")));
  return ok(null);
});
