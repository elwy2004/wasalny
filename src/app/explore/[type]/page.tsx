"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ExternalLink, Search, TrainFront } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfidenceChip } from "@/components/ConfidenceChip";
import { MetroTools } from "@/components/explore/MetroTools";
import { ModeIcon } from "@/components/ModeIcon";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { formatFare } from "@/lib/client/format";
import type { Mode, Verification } from "@/lib/routing/types";

interface RouteRow {
  id: string; ref: string | null; name_en: string; name_ar: string; color: string | null; type_color: string;
  verification_status: Verification; is_demo: number; operating_hours: string | null; stop_count: number;
  first_stop_en: string; first_stop_ar: string; last_stop_en: string; last_stop_ar: string;
}
interface Note { title_en: string; title_ar: string; body_en: string; body_ar: string; source_url: string | null; verification_status: Verification; last_verified: string | null }
interface Fare { rule_type: "bands" | "flat"; rule_json: string; effective_from: string | null; source_url: string | null; verification_status: Verification; last_verified: string | null }
interface StationRow { id: string; name_en: string; name_ar: string; lines: string; opened_on: string | null }
interface ExploreData { routes: RouteRow[]; fare: Fare | null; notes: Note[]; stations: StationRow[] }

const DEBOUNCE_MS = 250;

function safeHref(url: string | null): string | undefined {
  return url && /^https?:\/\//.test(url) ? url : undefined;
}

function FareTable({ fare }: { fare: Fare }) {
  const { t, locale } = useApp();
  const bands = JSON.parse(fare.rule_json) as { maxStops: number; fare: number }[];
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold">{t("fares")}</h3>
        <ConfidenceChip level={fare.verification_status} />
      </div>
      <div className="grid grid-cols-4 gap-2 text-center">
        {bands.map((b) => (
          <div key={b.maxStops} className="rounded-xl bg-bg-soft p-2">
            <p className="text-lg font-bold text-primary">{formatFare(b.fare, locale)}</p>
            <p className="text-[11px] text-muted">{t("upTo")} {b.maxStops} {t("stationsWord")}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        {fare.effective_from && <>{t("fareUpdated")}: {fare.last_verified} · </>}
        {safeHref(fare.source_url) && (
          <a className="inline-flex items-center gap-1 text-primary underline" href={safeHref(fare.source_url)} target="_blank" rel="noopener noreferrer">
            {t("source")} <ExternalLink size={11} />
          </a>
        )}
      </p>
    </section>
  );
}

export default function ExploreTypePage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = use(params);
  const mode = type as Mode;
  const { t, pick } = useApp();
  const [q, setQ] = useState("");
  const [data, setData] = useState<ExploreData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const res = await api<ExploreData>(`/api/explore?type=${encodeURIComponent(type)}&q=${encodeURIComponent(q)}`);
      if (res.success && res.data) setData(res.data);
      else setError(res.error ?? "error");
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [type, q]);

  return (
    <AppShell title={t(mode) ?? type} back>
      <div className="space-y-4 p-4">
        <label className="relative block">
          <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchExplore")} className="input ps-9" />
        </label>

        {error && <p className="text-sm text-rose-700">{error}</p>}
        {!data && !error && <div className="card h-40 animate-pulse" />}

        {data?.notes.map((n) => (
          <section key={n.title_en} className="card p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-bold">{pick(n.title_en, n.title_ar)}</h3>
              <ConfidenceChip level={n.verification_status} />
            </div>
            <p className="text-sm leading-relaxed text-muted">{pick(n.body_en, n.body_ar)}</p>
            {safeHref(n.source_url) && (
              <a className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline" href={safeHref(n.source_url)} target="_blank" rel="noopener noreferrer">
                {t("source")} <ExternalLink size={11} />
              </a>
            )}
          </section>
        ))}

        {mode === "metro" && !q && <MetroTools />}

        {data?.fare && data.fare.rule_type === "bands" && <FareTable fare={data.fare} />}

        {data && data.routes.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-muted">{t("routesLabel")}</h3>
            <ul className="space-y-2.5">
              {data.routes.map((r) => (
                <li key={r.id}>
                  <Link href={`/explore/route/${r.id}`} className="card flex items-center gap-3 p-3 transition hover:shadow-md">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: r.color ?? r.type_color }}>
                      {r.ref?.replace("DEMO-", "") ?? <ModeIcon mode={mode} color="#fff" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{pick(r.name_en, r.name_ar)}</span>
                      <span className="block truncate text-xs text-muted">
                        {pick(r.first_stop_en, r.first_stop_ar)} ⇄ {pick(r.last_stop_en, r.last_stop_ar)} · {r.stop_count} {t("stationsWord")}
                      </span>
                    </span>
                    <ConfidenceChip level={r.is_demo ? "demo" : r.verification_status} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {data && data.routes.length === 0 && data.notes.length === 0 && (
          <div className="card p-5 text-center text-sm">
            <p className="text-muted">{t("noDataYet")}</p>
            <Link href="/report?kind=new_route" className="btn-primary mt-3">{t("kind_new_route")}</Link>
          </div>
        )}

        {data && data.stations.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-muted">{t("stations")} ({data.stations.length})</h3>
            <ul className="card divide-y divide-line">
              {data.stations.map((s) => {
                const lines = [...new Set(s.lines.split(","))];
                return (
                  <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                    <TrainFront size={16} className="shrink-0 text-primary" />
                    <span className="flex-1 text-sm font-medium">{pick(s.name_en, s.name_ar)}</span>
                    {lines.length > 1 && <span className="chip bg-accent/15 text-[11px] text-orange-800">{t("interchange")}</span>}
                    <span className="text-xs text-muted">{lines.join(" · ")}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
