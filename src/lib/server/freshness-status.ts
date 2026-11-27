import { getDb } from "@/lib/db";
import { DATA_SOURCES, dueDate, statusOf, type DataSource, type FreshnessStatus } from "@/lib/freshness";
import { lastProbeReport, type ProbeFinding } from "./freshness-probes";

export interface SourceStatus extends DataSource {
  lastChecked: string;
  due: string;
  status: FreshnessStatus;
  finding: ProbeFinding | null;
}

const CHECKED_PREFIX = "freshness:checked:";

/** Combines the static registry with admin "checked" marks and the latest probe findings. */
export async function sourceStatuses(today = new Date().toISOString().slice(0, 10)): Promise<{ sources: SourceStatus[]; probedAt: string | null }> {
  const db = await getDb();
  const marks = new Map(
    (await db.all<{ key: string; value: string }>("SELECT key, value FROM app_meta WHERE key LIKE ?", `${CHECKED_PREFIX}%`)).map(
      (r) => [r.key.slice(CHECKED_PREFIX.length), r.value] as const,
    ),
  );
  const report = await lastProbeReport();
  const sources = DATA_SOURCES.map((s): SourceStatus => {
    const mark = marks.get(s.id);
    const lastChecked = mark && mark > s.verifiedOn ? mark : s.verifiedOn;
    const finding = report?.findings.find((f) => f.sourceId === s.id) ?? null;
    return { ...s, lastChecked, due: dueDate(s, lastChecked), status: statusOf(s, lastChecked, today, Boolean(finding?.newer)), finding };
  });
  return { sources, probedAt: report?.checkedAt ?? null };
}

export async function markChecked(sourceId: string): Promise<void> {
  if (!DATA_SOURCES.some((s) => s.id === sourceId)) throw new Error("Unknown data source");
  const db = await getDb();
  await db.run(
    "INSERT INTO app_meta (key, value) VALUES (?, CURRENT_DATE::text) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    `${CHECKED_PREFIX}${sourceId}`,
  );
}
