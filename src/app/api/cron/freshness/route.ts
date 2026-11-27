import { handle, fail, ok } from "@/lib/server/api";
import { runProbes } from "@/lib/server/freshness-probes";

/**
 * Daily source check, called by Vercel Cron (see vercel.json). Vercel sends
 * "Authorization: Bearer $CRON_SECRET"; anything else is refused.
 */
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return fail("Unauthorized", 401);
  const report = await runProbes();
  return ok({ checkedAt: report.checkedAt, newer: report.findings.filter((f) => f.newer).map((f) => f.sourceId) });
});
