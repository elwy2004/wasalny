import { getDb } from "@/lib/db";
import { handle, ok } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";

const STALE_DAYS = 180;

export const GET = handle(async () => {
  await requireAdmin();
  const db = await getDb();
  const one = async (sql: string, ...p: (string | number)[]) => (await db.get<{ n: number }>(sql, ...p))?.n ?? 0;

  const modeCounts = new Map<string, number>();
  for (const row of await db.all<{ modes: string }>("SELECT modes FROM search_logs WHERE modes != ''")) {
    for (const m of row.modes.split(",")) modeCounts.set(m, (modeCounts.get(m) ?? 0) + 1);
  }

  return ok({
    totals: {
      routes: await one("SELECT COUNT(*)::int AS n FROM routes"),
      stations: await one("SELECT COUNT(*)::int AS n FROM stations"),
      users: await one("SELECT COUNT(*)::int AS n FROM users"),
      searches: await one("SELECT COUNT(*)::int AS n FROM search_logs"),
      searches7d: await one("SELECT COUNT(*)::int AS n FROM search_logs WHERE created_at >= now() - interval '7 days'"),
      pendingReports: await one("SELECT COUNT(*)::int AS n FROM user_reports WHERE status = 'pending'"),
      noResultSearches: await one("SELECT COUNT(*)::int AS n FROM search_logs WHERE result_count = 0"),
    },
    topRoutes: await db.all("SELECT from_name, to_name, COUNT(*)::int AS n FROM search_logs GROUP BY from_name, to_name ORDER BY n DESC LIMIT 10"),
    topDestinations: await db.all("SELECT to_name, COUNT(*)::int AS n FROM search_logs GROUP BY to_name ORDER BY n DESC LIMIT 10"),
    popularModes: [...modeCounts].map(([mode, n]) => ({ mode, n })).sort((a, b) => b.n - a.n),
    mostReported: await db.all(
      `SELECT r.id, r.name_en, COUNT(*)::int AS n FROM user_reports u JOIN routes r ON r.id = u.route_id
        GROUP BY r.id, r.name_en ORDER BY n DESC LIMIT 10`,
    ),
    accuracy: {
      routesByStatus: await db.all("SELECT verification_status AS status, COUNT(*)::int AS n FROM routes GROUP BY verification_status"),
      demoRoutes: await one("SELECT COUNT(*)::int AS n FROM routes WHERE is_demo = 1"),
      staleRoutes: await one(
        "SELECT COUNT(*)::int AS n FROM routes WHERE is_demo = 0 AND (last_verified IS NULL OR last_verified < (CURRENT_DATE - ?::int)::text)",
        STALE_DAYS,
      ),
    },
  });
});
