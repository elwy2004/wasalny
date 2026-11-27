import { getDb } from "@/lib/db";

/**
 * Automatic checks against the upstream sources. Each probe answers "is there
 * something newer than what WASALNY has?" and never changes data itself.
 */
export interface ProbeFinding {
  sourceId: string;
  ok: boolean;
  newer: boolean;
  detailEn: string;
}

const TIMEOUT_MS = 15_000;
/** Wikidata's query service is often slow under load. */
const WIKIDATA_TIMEOUT_MS = 30_000;
const USER_AGENT = "WASALNY freshness check (https://wasalny-delta.vercel.app)";
/** `last_updated` of the TfC feed we imported (document 88). */
const TFC_IMPORTED_UPDATED = "2025-10-26T12:43:24";
const TFC_IMPORTED_DOCS = new Set([86, 87, 88, 92, 189, 190, 192]);
const METRO_STATION_COUNT = 84;
const MONORAIL_RELATION = 13186211;

async function getJson<T>(url: string, init?: RequestInit, timeoutMs = TIMEOUT_MS): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "User-Agent": USER_AGENT, ...init?.headers }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  return (await res.json()) as T;
}

async function probeTfc(): Promise<ProbeFinding> {
  const list = await getJson<{ documents: { pk: number | string; title: string; last_updated: string }[] }>(
    "https://data.transportforcairo.com/api/v2/documents/?page_size=100",
  );
  // The portal sends ids as strings.
  const feed = list.documents.find((d) => Number(d.pk) === 88);
  const newCairoFeeds = list.documents.filter((d) => /cairo/i.test(d.title) && /gtfs/i.test(d.title) && !TFC_IMPORTED_DOCS.has(Number(d.pk)));
  const updated = Boolean(feed && feed.last_updated.slice(0, 19) > TFC_IMPORTED_UPDATED);
  const newer = updated || newCairoFeeds.length > 0;
  return {
    sourceId: "road-routes",
    ok: true,
    newer,
    detailEn: newer
      ? `Transport for Cairo has newer data: ${[updated ? `feed 88 updated ${feed!.last_updated.slice(0, 10)}` : "", ...newCairoFeeds.map((d) => `new "${d.title}"`)].filter(Boolean).join("; ")}.`
      : `No newer Cairo GTFS on the TfC portal (feed 88 last updated ${feed?.last_updated.slice(0, 10) ?? "unknown"}).`,
  };
}

async function probeMetro(): Promise<ProbeFinding> {
  const query = `SELECT (COUNT(DISTINCT ?st) AS ?n) WHERE {
    ?line rdfs:label ?l . FILTER(lang(?l) = "en" && STRSTARTS(?l, "Cairo Metro Line"))
    ?st wdt:P81 ?line ; wdt:P1619 ?opened . FILTER(?opened <= NOW())
  }`;
  const data = await getJson<{ results: { bindings: { n: { value: string } }[] } }>(
    `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`,
    { headers: { Accept: "application/sparql-results+json" } },
    WIKIDATA_TIMEOUT_MS,
  );
  const n = Number(data.results.bindings[0]?.n.value ?? 0);
  const newer = n > METRO_STATION_COUNT;
  return {
    sourceId: "metro-stations",
    ok: true,
    newer,
    detailEn: newer
      ? `Wikidata lists ${n} opened metro stations; WASALNY has ${METRO_STATION_COUNT}. A line or station may have opened.`
      : `Wikidata lists ${n} opened metro stations (WASALNY has ${METRO_STATION_COUNT}).`,
  };
}

async function probeMonorail(): Promise<ProbeFinding> {
  const data = await getJson<{ elements: { version: number; timestamp: string }[] }>(
    `https://api.openstreetmap.org/api/0.6/relation/${MONORAIL_RELATION}.json`,
  );
  const version = String(data.elements[0]?.version ?? "");
  const db = await getDb();
  const key = "freshness:osm-monorail-version";
  const baseline = (await db.get<{ value: string }>("SELECT value FROM app_meta WHERE key = ?", key))?.value;
  if (!baseline) await db.run("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING", key, version);
  const newer = Boolean(baseline && baseline !== version);
  return {
    sourceId: "monorail",
    ok: true,
    newer,
    detailEn: newer
      ? `The monorail's OpenStreetMap relation changed (v${baseline} → v${version}, ${data.elements[0].timestamp.slice(0, 10)}). Check stations.`
      : `Monorail OpenStreetMap relation unchanged (v${version}).`,
  };
}

const PROBES: readonly [string, () => Promise<ProbeFinding>][] = [
  ["road-routes", probeTfc],
  ["metro-stations", probeMetro],
  ["monorail", probeMonorail],
];

export interface ProbeReport {
  checkedAt: string;
  findings: ProbeFinding[];
}

export const PROBE_REPORT_KEY = "freshness:last-probe";

/** Runs every probe (failures are reported, not thrown) and stores the report. */
export async function runProbes(): Promise<ProbeReport> {
  const findings = await Promise.all(
    PROBES.map(async ([sourceId, probe]) => {
      try {
        return await probe();
      } catch (err) {
        return { sourceId, ok: false, newer: false, detailEn: `Check failed: ${err instanceof Error ? err.message : "unknown error"}` };
      }
    }),
  );
  const report: ProbeReport = { checkedAt: new Date().toISOString(), findings };
  const db = await getDb();
  await db.run(
    "INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    PROBE_REPORT_KEY, JSON.stringify(report),
  );
  return report;
}

export async function lastProbeReport(): Promise<ProbeReport | null> {
  const db = await getDb();
  const row = await db.get<{ value: string }>("SELECT value FROM app_meta WHERE key = ?", PROBE_REPORT_KEY);
  return row ? (JSON.parse(row.value) as ProbeReport) : null;
}
