import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, fail, ok, parseBody, rateLimit } from "@/lib/server/api";
import { createSession } from "@/lib/server/auth";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(160),
  password: z.string().min(8).max(200),
  locale: z.enum(["ar", "en"]).default("ar"),
});

export const POST = handle(async (req: Request) => {
  rateLimit(req, "auth", 10, 10 * 60_000);
  const body = await parseBody(req, schema);
  const db = await getDb();
  const email = body.email.toLowerCase();
  if (await db.get("SELECT 1 FROM users WHERE email = ?", email)) return fail("An account with this email already exists", 409);
  const hash = await bcrypt.hash(body.password, 10);
  const row = await db.get<{ id: number }>(
    "INSERT INTO users (email, name, password_hash, locale) VALUES (?, ?, ?, ?) RETURNING id",
    email, body.name, hash, body.locale,
  );
  const token = await createSession(row!.id);
  return ok({ id: row!.id, ...(token ? { token } : {}) }, { status: 201 });
});
