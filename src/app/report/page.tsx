"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import type { DictKey } from "@/lib/i18n/dict";

const KINDS = ["wrong_info", "fare_update", "new_route", "disruption", "other"] as const;
type Kind = (typeof KINDS)[number];

function ReportForm() {
  const { t } = useApp();
  const params = useSearchParams();
  const initialKind = KINDS.includes(params.get("kind") as Kind) ? (params.get("kind") as Kind) : "wrong_info";
  const [kind, setKind] = useState<Kind>(initialKind);
  const [message, setMessage] = useState("");
  const [fare, setFare] = useState("");
  const [route, setRoute] = useState({ from: "", to: "", stops: "", mode: "microbus" });
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    setError(null);
    const payload =
      kind === "fare_update" && Number(fare) > 0 ? { fare: Number(fare) }
      : kind === "new_route" ? { fromName: route.from, toName: route.to, mode: route.mode, stops: route.stops.split("\n").map((s) => s.trim()).filter(Boolean) }
      : undefined;
    const res = await api("/api/reports", {
      method: "POST",
      json: { kind, message, routeId: params.get("route") ?? undefined, stationId: params.get("station") ?? undefined, payload },
    });
    if (res.success) setState("done");
    else {
      setState("idle");
      setError(res.error ?? t("error"));
    }
  };

  if (state === "done") {
    return (
      <div className="p-8 text-center">
        <CheckCircle2 size={48} className="mx-auto text-emerald-600" />
        <p className="mt-3 font-semibold">{t("thanks")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-4">
      <p className="text-sm text-muted">{t("reportIntro")}</p>
      {params.get("route") && <p className="chip bg-surface ring-1 ring-line">{params.get("route")}</p>}
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm font-medium">{t("kind")}</legend>
        {KINDS.map((k) => (
          <button type="button" key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`rounded-full px-3 py-1.5 text-sm ${kind === k ? "bg-primary text-white" : "bg-surface ring-1 ring-line"}`}>
            {t(`kind_${k}` as DictKey)}
          </button>
        ))}
      </fieldset>
      {kind === "fare_update" && (
        <label className="block text-sm font-medium">{t("newFare")}<input type="number" min={0} className="input mt-1" value={fare} onChange={(e) => setFare(e.target.value)} /></label>
      )}
      {kind === "new_route" && (
        <div className="card space-y-3 p-3">
          <div className="flex gap-2">
            {(["microbus", "bus"] as const).map((m) => (
              <button type="button" key={m} onClick={() => setRoute((r) => ({ ...r, mode: m }))} className={`rounded-full px-3 py-1 text-sm ${route.mode === m ? "bg-accent text-white" : "bg-bg-soft"}`}>{t(m)}</button>
            ))}
          </div>
          <label className="block text-sm font-medium">{t("routeFrom")}<input className="input mt-1" required value={route.from} onChange={(e) => setRoute((r) => ({ ...r, from: e.target.value }))} /></label>
          <label className="block text-sm font-medium">{t("routeTo")}<input className="input mt-1" required value={route.to} onChange={(e) => setRoute((r) => ({ ...r, to: e.target.value }))} /></label>
          <label className="block text-sm font-medium">{t("routeStops")}<textarea rows={4} className="input mt-1" value={route.stops} onChange={(e) => setRoute((r) => ({ ...r, stops: e.target.value }))} /></label>
          <label className="block text-sm font-medium">{t("newFare")}<input type="number" min={0} className="input mt-1" value={fare} onChange={(e) => setFare(e.target.value)} /></label>
        </div>
      )}
      <label className="block text-sm font-medium">
        {t("message")}
        <textarea required minLength={5} maxLength={2000} rows={5} className="input mt-1" value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <button className="btn-primary w-full" disabled={state === "busy"}>{t("submit")}</button>
    </form>
  );
}

export default function ReportPage() {
  const { t } = useApp();
  return (
    <AppShell title={t("reportTitle")} back>
      <Suspense>
        <ReportForm />
      </Suspense>
    </AppShell>
  );
}
