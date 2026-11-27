import { getDb } from "@/lib/db";
import { handle, ok } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";

export const GET = handle(async () => {
  const user = await requireUser();
  const db = await getDb();
  return ok(await db.all("SELECT * FROM journey_history WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 30", user.id));
});

export const DELETE = handle(async () => {
  const user = await requireUser();
  const db = await getDb();
  await db.run("DELETE FROM journey_history WHERE user_id = ?", user.id);
  return ok(null);
});
