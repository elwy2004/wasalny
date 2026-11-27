import { getDb } from "@/lib/db";
import { handle, ok } from "@/lib/server/api";

export const GET = handle(async () => {
  const db = await getDb();
  return ok(await db.all("SELECT id, route_id, title_en, title_ar, body_en, body_ar, created_at FROM alerts WHERE active = 1 ORDER BY created_at DESC LIMIT 20"));
});
