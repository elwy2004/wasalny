import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, fail, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";

const schema = z.object({ status: z.enum(["accepted", "rejected", "pending"]), adminNote: z.string().max(1000).optional() });

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const b = await parseBody(req, schema);
  const db = await getDb();
  const res = await db.run("UPDATE user_reports SET status = ?, admin_note = ?, reviewed_at = now() WHERE id = ?", b.status, b.adminNote ?? null, Number(id));
  if (res.rowCount === 0) return fail("Report not found", 404);
  return ok({ id: Number(id) });
});
