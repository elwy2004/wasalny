import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, fail, ok, parseBody, rateLimit } from "@/lib/server/api";
import { createSession } from "@/lib/server/auth";

const schema = z.object({ email: z.email().max(160), password: z.string().min(1).max(200) });

export const POST = handle(async (req: Request) => {
  rateLimit(req, "auth", 10, 10 * 60_000);
  const body = await parseBody(req, schema);
  const db = await getDb();
  const row = await db.get<{ id: number; password_hash: string }>("SELECT id, password_hash FROM users WHERE email = ?", body.email.toLowerCase());
  if (!row || !(await bcrypt.compare(body.password, row.password_hash))) return fail("Wrong email or password", 401);
  const token = await createSession(row.id);
  return ok({ id: row.id, ...(token ? { token } : {}) });
});
