"use client";

import { useState } from "react";
import { Radio } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatNumber } from "@/lib/client/format";
import { LIVE_KINDS, type LiveKind, type LiveStatus } from "@/lib/live";
import type { DictKey } from "@/lib/i18n/dict";
import { useApp } from "../providers";

const KIND_STYLE: Record<LiveKind, string> = {
  crowded: "bg-amber-50 text-amber-800 ring-amber-200",
  delayed: "bg-orange-50 text-orange-800 ring-orange-200",
  not_running: "bg-rose-50 text-rose-800 ring-rose-200",
  ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
};

interface LiveLineProps {
  routeId: string;
  statuses: readonly LiveStatus[];
  onReported: () => void;
}

/** Recent rider taps for one line, plus one-tap buttons to add yours. */
export function LiveLine({ routeId, statuses, onReported }: LiveLineProps) {
  const { t, locale } = useApp();
  const [sent, setSent] = useState<LiveKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mine = statuses.filter((s) => s.routeId === routeId).sort((a, b) => a.minutesAgo - b.minutesAgo);

  const report = async (kind: LiveKind) => {
    setError(null);
    const res = await api("/api/live", { method: "POST", json: { routeId, kind } });
    if (!res.success) return setError(res.error ?? t("error"));
    setSent(kind);
    onReported();
  };

  return (
    <div className="mt-2.5 rounded-xl bg-bg-soft p-2.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        <Radio size={13} className="text-primary" />
        {t("liveTitle")}
        <span className="font-normal">· {t("liveUnverified")}</span>
      </p>
      {mine.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {mine.map((s) => (
            <li key={s.kind} className={`chip ring-1 ${KIND_STYLE[s.kind]}`}>
              {t(`live_${s.kind}` as DictKey)} · {t("liveCount").replace("{n}", formatNumber(s.count, locale)).replace("{m}", formatNumber(Math.max(1, s.minutesAgo), locale))}
            </li>
          ))}
        </ul>
      )}
      {sent ? (
        <p className="mt-1.5 text-xs font-medium text-emerald-700">{t("liveThanks")}</p>
      ) : (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">{t("liveAsk")}</span>
          {LIVE_KINDS.map((kind) => (
            <button key={kind} type="button" onClick={() => report(kind)} className={`chip ring-1 transition hover:brightness-95 ${KIND_STYLE[kind]}`}>
              {t(`live_${kind}` as DictKey)}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
