import { z } from "zod";
import { transaction } from "@/lib/db";
import { handle, ok, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { verification } from "@/lib/server/admin-schemas";
import { invalidateNetwork } from "@/lib/server/network-store";

const MAX_ITEMS = 500;
const MAX_FARE = 10_000;

const schema = z.object({
  items: z
    .array(z.object({ routeId: z.string().min(1).max(60), fare: z.number().nonnegative().max(MAX_FARE).nullable() }))
    .min(1)
    .max(MAX_ITEMS),
  verification,
  dataSource: z.string().trim().min(2).max(300),
  sourceUrl: z.url().max(500).nullable().optional(),
});

/**
 * Sets (or clears, with fare null) a flat fare per route. Routes whose fare group
 * is shared with other routes (the metro) are skipped: edit those in the fare-group editor.
 */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = await parseBody(req, schema);
  const result = await transaction(async (tx) => {
    const updated: string[] = [];
    const skipped: { routeId: string; reason: string }[] = [];
    for (const item of body.items) {
      const route = await tx.get<{ group_id: string; sharers: number }>(
        `SELECT COALESCE(r.fare_group, r.id) AS group_id,
                (SELECT COUNT(*)::int FROM routes o WHERE COALESCE(o.fare_group, o.id) = COALESCE(r.fare_group, r.id)) AS sharers
           FROM routes r WHERE r.id = ?`,
        item.routeId,
      );
      if (!route) {
        skipped.push({ routeId: item.routeId, reason: "not found" });
        continue;
      }
      if (route.sharers > 1) {
        skipped.push({ routeId: item.routeId, reason: "shared fare group" });
        continue;
      }
      if (item.fare === null) {
        await tx.run("DELETE FROM fares WHERE fare_group = ?", route.group_id);
      } else {
        await tx.run(
          `INSERT INTO fares (fare_group, rule_type, rule_json, data_source, source_url, verification_status, last_verified)
           VALUES (?, 'flat', ?, ?, ?, ?, CURRENT_DATE::text)
           ON CONFLICT (fare_group) DO UPDATE SET rule_type = 'flat', rule_json = excluded.rule_json, data_source = excluded.data_source,
             source_url = excluded.source_url, verification_status = excluded.verification_status,
             last_verified = excluded.last_verified, is_demo = 0, updated_at = now()`,
          route.group_id, JSON.stringify({ fare: item.fare }), body.dataSource, body.sourceUrl ?? null, body.verification,
        );
      }
      updated.push(item.routeId);
    }
    if (updated.length > 0) await invalidateNetwork(tx);
    return { updated, skipped };
  });
  return ok(result);
});
