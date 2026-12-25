import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { fail, handle, ok, parseBody, rateLimit } from "@/lib/server/api";
import { clearSession, getSessionUser, requireUser } from "@/lib/server/auth";

export const GET = handle(async () => ok(await getSessionUser()));

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  locale: z.enum(["ar", "en"]).optional(),
  notifyDisruptions: z.boolean().optional(),
});

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await parseBody(req, schema);
  const db = await getDb();
  await db.run(
    "UPDATE users SET name = ?, locale = ?, notify_disruptions = ? WHERE id = ?",
    body.name ?? user.name,
    body.locale ?? user.locale,
    (body.notifyDisruptions ?? user.notifyDisruptions) ? 1 : 0,
    user.id,
  );
  return ok(await getSessionUser());
});

const deleteSchema = z.object({ password: z.string().min(1).max(200) });

/**
 * Permanently deletes the rider's account. Saved places, favourites and history go with it
 * (ON DELETE CASCADE); reports they sent stay, no longer linked to anyone (ON DELETE SET NULL).
 */
export const DELETE = handle(async (req: Request) => {
  rateLimit(req, "delete-account", 5, 10 * 60_000);
  const user = await requireUser();
  const body = await parseBody(req, deleteSchema);
  if (user.role === "admin") return fail("Admin accounts can't be deleted from the app", 403);
  const db = await getDb();
  const row = await db.get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id);
  if (!row || !(await bcrypt.compare(body.password, row.password_hash))) return fail("Wrong password", 401);
  await db.run("DELETE FROM users WHERE id = ?", user.id);
  await clearSession();
  return ok(null);
});
