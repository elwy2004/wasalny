import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, fail, ok, parseBody, rateLimit } from "@/lib/server/api";
import { LIVE_KINDS, LIVE_WINDOW_MIN, type LiveStatus } from "@/lib/live";

const MAX_ROUTES = 30;
const RETENTION_DAYS = 7;

const schema = z.object({ routeId: z.string().min(1).max(60), kind: z.enum(LIVE_KINDS) });

export const POST = handle(async (req: Request) => {
  rateLimit(req, "live", 6, 10 * 60_000);
  const body = await parseBody(req, schema);
  const db = await getDb();
  if (!(await db.get("SELECT 1 FROM routes WHERE id = ?", body.routeId))) return fail("Route not found", 404);
  await db.run("INSERT INTO live_reports (route_id, kind) VALUES (?, ?)", body.routeId, body.kind);
  // Keep the table small; old taps have no use.
  await db.run("DELETE FROM live_reports WHERE created_at < now() - (? || ' days')::interval", String(RETENTION_DAYS));
  return ok({ windowMin: LIVE_WINDOW_MIN }, { status: 201 });
});

export const GET = handle(async (req: Request) => {
  const ids = (new URL(req.url).searchParams.get("routes") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX_ROUTES);
  if (ids.length === 0) return ok([] as LiveStatus[]);
  const db = await getDb();
  const rows = await db.all<{ route_id: string; kind: LiveStatus["kind"]; n: number; minutes_ago: number }>(
    `SELECT route_id, kind, COUNT(*)::int AS n,
            FLOOR(EXTRACT(EPOCH FROM (now() - MAX(created_at))) / 60)::int AS minutes_ago
       FROM live_reports
      WHERE route_id IN (${ids.map(() => "?").join(",")}) AND created_at > now() - (? || ' minutes')::interval
      GROUP BY route_id, kind`,
    ...ids, String(LIVE_WINDOW_MIN),
  );
  return ok(rows.map((r): LiveStatus => ({ routeId: r.route_id, kind: r.kind, count: r.n, minutesAgo: r.minutes_ago })));
});
