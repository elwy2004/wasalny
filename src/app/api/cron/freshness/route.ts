import { handle, fail, ok } from "@/lib/server/api";
import { getDb } from "@/lib/db";
import { runProbes } from "@/lib/server/freshness-probes";

/** Stated in the privacy policy: anonymous search logs are kept this long. */
const SEARCH_LOG_DAYS = 180;

/**
 * Daily source check, called by Vercel Cron (see vercel.json). Vercel sends
 * "Authorization: Bearer $CRON_SECRET"; anything else is refused.
 */
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return fail("Unauthorized", 401);
  const db = await getDb();
  await db.run("DELETE FROM search_logs WHERE created_at < now() - (? || ' days')::interval", String(SEARCH_LOG_DAYS));
  const report = await runProbes();
  return ok({ checkedAt: report.checkedAt, newer: report.findings.filter((f) => f.newer).map((f) => f.sourceId) });
});
