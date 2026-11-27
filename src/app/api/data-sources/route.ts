import { handle, ok } from "@/lib/server/api";
import { sourceStatuses } from "@/lib/server/freshness-status";

/** Public list of datasets with as-of dates and freshness; probe details stay admin-only. */
export const GET = handle(async () => {
  const { sources } = await sourceStatuses();
  return ok(
    sources.map((s) => ({
      id: s.id, titleEn: s.titleEn, titleAr: s.titleAr, asOfEn: s.asOfEn, asOfAr: s.asOfAr,
      source: s.source, url: s.url, lastChecked: s.lastChecked, due: s.due, status: s.status,
    })),
  );
});
