"use client";

import { ExternalLink } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/providers";
import { useApiData } from "@/lib/client/hooks";
import type { DictKey } from "@/lib/i18n/dict";

interface SourceRow {
  id: string; titleEn: string; titleAr: string; asOfEn: string; asOfAr: string; source: string; url: string;
  lastChecked: string; due: string; status: "current" | "due" | "newer_available";
}

const STATUS_STYLE: Record<SourceRow["status"], string> = {
  current: "bg-emerald-50 text-emerald-700",
  due: "bg-amber-50 text-amber-800",
  newer_available: "bg-sky-50 text-sky-800",
};

export default function DataSourcesPage() {
  const { t, pick } = useApp();
  const { data, error } = useApiData<SourceRow[]>("/api/data-sources");
  return (
    <AppShell title={t("dataSources")} back>
      <div className="space-y-3 p-4">
        <p className="text-sm text-muted">{t("dataSourcesIntro")}</p>
        {error && <p className="text-sm text-rose-700">{t("error")}</p>}
        {!data && !error && <div className="card h-40 animate-pulse" />}
        <ul className="space-y-2.5">
          {(data ?? []).map((s) => (
            <li key={s.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold">{pick(s.titleEn, s.titleAr)}</h2>
                <span className={`chip ${STATUS_STYLE[s.status]}`}>{t(`fresh_${s.status}` as DictKey)}</span>
              </div>
              <p className="mt-1 text-sm">{pick(s.asOfEn, s.asOfAr)}</p>
              <p className="mt-1 text-xs text-muted">
                {t("lastChecked")}: <span dir="ltr">{s.lastChecked}</span> ·{" "}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline">
                  {s.source} <ExternalLink size={11} />
                </a>
              </p>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-relaxed text-muted">{t("dataLicences")}</p>
        <p className="text-xs leading-relaxed text-muted">{t("independent")}</p>
      </div>
    </AppShell>
  );
}
