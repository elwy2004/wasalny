"use client";

import { useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApiData } from "@/lib/client/hooks";
import { Section } from "./ui";

interface Finding { sourceId: string; ok: boolean; newer: boolean; detailEn: string }
interface SourceRow {
  id: string; titleEn: string; asOfEn: string; source: string; url: string; howToRefreshEn: string;
  lastChecked: string; due: string; status: "current" | "due" | "newer_available"; finding: Finding | null;
}
interface Payload { sources: SourceRow[]; probedAt: string | null }

const STATUS: Record<SourceRow["status"], { label: string; cls: string }> = {
  current: { label: "Current", cls: "bg-emerald-50 text-emerald-700" },
  due: { label: "Check due", cls: "bg-amber-50 text-amber-800" },
  newer_available: { label: "Newer data found", cls: "bg-rose-50 text-rose-700" },
};

export function FreshnessAdmin() {
  const { data, reload } = useApiData<Payload>("/api/admin/freshness");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (json: { action: "probe" } | { action: "checked"; sourceId: string }, key: string) => {
    setBusy(key);
    setError(null);
    const res = await api<Payload>("/api/admin/freshness", { method: "POST", json });
    setBusy(null);
    if (!res.success) setError(res.error ?? "Failed");
    reload();
  };

  const attention = data?.sources.filter((s) => s.status !== "current").length ?? 0;

  return (
    <Section
      title={`Data freshness${attention ? `: ${attention} need attention` : ""}`}
      actions={
        <button className="btn-primary px-3 py-2 text-sm" disabled={busy === "probe"} onClick={() => act({ action: "probe" }, "probe")}>
          <RefreshCw size={15} className={busy === "probe" ? "animate-spin" : ""} />
          Check sources now
        </button>
      }
    >
      <p className="mb-3 text-xs text-muted">
        Sources are checked automatically every morning (05:00 UTC).{" "}
        {data?.probedAt ? `Last automatic check: ${new Date(data.probedAt).toLocaleString("en-GB")}.` : "No automatic check has run yet."}{" "}
        &quot;Mark checked&quot; records that you confirmed a dataset against its source today.
      </p>
      {error && <p role="alert" className="mb-2 text-sm text-rose-700">{error}</p>}
      <ul className="space-y-3">
        {(data?.sources ?? []).map((s) => (
          <li key={s.id} className="rounded-xl border border-line p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{s.titleEn}</span>
              <span className={`chip ${STATUS[s.status].cls}`}>{STATUS[s.status].label}</span>
              <span className="ms-auto text-xs text-muted">checked {s.lastChecked} · next by {s.due}</span>
            </div>
            <p className="mt-1 text-muted">{s.asOfEn}</p>
            {s.finding && <p className={`mt-1 text-xs ${s.finding.newer ? "font-semibold text-rose-700" : s.finding.ok ? "text-emerald-700" : "text-amber-800"}`}>Auto-check: {s.finding.detailEn}</p>}
            <p className="mt-1 text-xs text-muted">{s.howToRefreshEn}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <a className="inline-flex items-center gap-1 text-xs text-primary underline" href={s.url} target="_blank" rel="noopener noreferrer">
                {s.source} <ExternalLink size={11} />
              </a>
              <button className="btn-ghost ms-auto py-1 text-xs" disabled={busy === s.id} onClick={() => act({ action: "checked", sourceId: s.id }, s.id)}>
                Mark checked today
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
