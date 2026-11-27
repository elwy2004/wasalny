import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, fail, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { fareRule, verification } from "@/lib/server/admin-schemas";
import { invalidateNetwork } from "@/lib/server/network-store";

export const GET = handle(async () => {
  await requireAdmin();
  const db = await getDb();
  return ok(await db.all("SELECT * FROM fares ORDER BY is_demo, fare_group"));
});

const schema = z.object({
  group: z.string().min(1).max(40),
  rule: fareRule,
  verification,
  dataSource: z.string().trim().min(2).max(300),
  sourceUrl: z.url().max(500).nullable().optional(),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const PUT = handle(async (req: Request) => {
  await requireAdmin();
  const b = await parseBody(req, schema);
  const rule = b.rule.type === "flat" ? { fare: b.rule.fare } : b.rule.bands;
  const db = await getDb();
  const res = await db.run(
    `UPDATE fares SET rule_type = ?, rule_json = ?, verification_status = ?, data_source = ?, source_url = ?, effective_from = ?,
            last_verified = CURRENT_DATE::text, updated_at = now() WHERE fare_group = ?`,
    b.rule.type, JSON.stringify(rule), b.verification, b.dataSource, b.sourceUrl ?? null, b.effectiveFrom ?? null, b.group,
  );
  if (res.rowCount === 0) return fail("Fare group not found", 404);
  await invalidateNetwork(db);
  return ok({ group: b.group });
});
