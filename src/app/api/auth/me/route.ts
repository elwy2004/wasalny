import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, ok, parseBody } from "@/lib/server/api";
import { getSessionUser, requireUser } from "@/lib/server/auth";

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
