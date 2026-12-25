"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Clock3, CloudOff, SlidersHorizontal, Wallet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ModeIcon } from "@/components/ModeIcon";
import { SearchCard } from "@/components/SearchCard";
import { JourneyCard } from "@/components/journey/JourneyCard";
import type { PlanResponse } from "@/components/journey/types";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { getPosition } from "@/lib/client/native";
import { parseClock } from "@/lib/client/format";
import { decodePlace, encodePlace } from "@/lib/client/place-url";
import { setCurrentJourney } from "@/lib/client/storage";
import type { Journey, Mode, Place } from "@/lib/routing/types";

type SortKey = "recommended" | "cheapest" | "fastest" | "fewestTransfers" | "leastWalking";
const SORTS: SortKey[] = ["recommended", "cheapest", "fastest", "fewestTransfers", "leastWalking"];
const FILTER_MODES: Mode[] = ["metro", "microbus", "bus"];

const SORTERS: Record<SortKey, (a: Journey, b: Journey) => number> = {
  recommended: () => 0, // server order
  // Journeys with an unknown fare part sort after fully priced ones.
  cheapest: (a, b) => Number(a.fareComplete === false) - Number(b.fareComplete === false) || a.totalFare - b.totalFare || a.totalMinutes - b.totalMinutes,
  fastest: (a, b) => a.totalMinutes - b.totalMinutes,
  fewestTransfers: (a, b) => a.transfers - b.transfers || a.totalMinutes - b.totalMinutes,
  leastWalking: (a, b) => a.walkMeters - b.walkMeters || a.totalMinutes - b.totalMinutes,
};

/** from/to come from the URL; ?locate=1 swaps the origin for the device position once known. */
function usePlaceParams() {
  const params = useSearchParams();
  const { t } = useApp();
  const [located, setLocated] = useState<Place | null>(null);
  const locate = params.get("locate") === "1";
  const to = decodePlace(params.get("to"));
  const fromParam = decodePlace(params.get("from"));
  const from = locate ? located : fromParam;

  useEffect(() => {
    if (!locate) return;
    void getPosition().then((r) => "position" in r && setLocated({ ...r.position, name: t("myLocation") }));
  }, [locate, t]);

  return { from, to, params };
}

interface PlanResult {
  key: string;
  data: PlanResponse | null;
  error: string | null;
}

function PlanContent() {
  const { t, pick } = useApp();
  const router = useRouter();
  const { from, to, params } = usePlaceParams();
  const [sort, setSort] = useState<SortKey>("recommended");
  const [showFilters, setShowFilters] = useState(false);
  const [modes, setModes] = useState<Mode[]>(() => (params.get("modes")?.split(",").filter(Boolean) as Mode[]) ?? []);
  const [budget, setBudget] = useState<string>(params.get("budget") ?? "");
  const [womenCarOnly, setWomenCarOnly] = useState(params.get("women") === "1");
  // "" means leave now (the server uses the current Cairo time).
  // "" means leave now; otherwise a departure or arrival time as HH:MM.
  const [at, setAt] = useState<string>(params.get("by") ?? params.get("at") ?? "");
  const [arriveBy, setArriveBy] = useState(Boolean(params.get("by")));
  const [result, setResult] = useState<PlanResult | null>(null);

  const budgetNumber = Number(budget) > 0 ? Number(budget) : undefined;
  const fromKey = from ? encodePlace(from) : "";
  const toKey = to ? encodePlace(to) : "";
  const departMinute = arriveBy ? undefined : parseClock(at);
  const arriveByMinute = arriveBy ? parseClock(at) : undefined;
  const requestKey = [fromKey, toKey, modes.join(","), budgetNumber, womenCarOnly, at, arriveBy].join("|");
  const current = result?.key === requestKey ? result : null;
  const loading = Boolean(from && to) && !current;
  const data = current?.data ?? null;
  const error = current?.error ?? null;

  useEffect(() => {
    if (!from || !to) return;
    let alive = true;
    api<PlanResponse>("/api/plan", {
      method: "POST",
      json: { from, to, modes: modes.length ? modes : undefined, budget: budgetNumber, womenCarOnly: womenCarOnly || undefined, departMinute, arriveByMinute },
    }).then((res) => {
      if (alive) setResult({ key: requestKey, data: res.success ? (res.data ?? null) : null, error: res.success ? null : (res.error ?? "error") });
    });
    return () => {
      alive = false;
    };
    // requestKey captures every input of the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const sorted = useMemo(() => (data ? [...data.journeys].sort(SORTERS[sort]) : []), [data, sort]);
  const hasDemo = sorted.some((j) => j.confidence === "demo");
  const usesSurvey = sorted.some((j) => j.modes.some((m) => m === "bus" || m === "microbus"));

  const open = (journey: Journey) => {
    if (!from || !to || !data) return;
    setCurrentJourney({ from, to, journey, stops: data.stops });
    const q = new URLSearchParams({ from: encodePlace(from), to: encodePlace(to), id: journey.id, ...(at ? { [arriveBy ? "by" : "at"]: at } : {}) });
    router.push(`/journey?${q.toString()}`);
  };

  const toggleMode = (m: Mode) => setModes((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));
  const activeFilters = modes.length + (budgetNumber ? 1 : 0) + (womenCarOnly ? 1 : 0);

  return (
    <AppShell title={t("results")} back>
      <div className="space-y-4 p-4">
        <SearchCard key={`${fromKey}|${toKey}`} initialFrom={from} initialTo={to} compact />

        <div className="flex items-center gap-2">
          <Clock3 size={16} className="text-muted" aria-hidden />
          <button
            onClick={() => setAt("")}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${at === "" ? "bg-primary text-white" : "bg-surface ring-1 ring-line"}`}
          >
            {t("leaveNow")}
          </button>
          <label className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ${at ? "bg-primary/10 text-primary ring-primary" : "bg-surface ring-line"}`}>
            <select
              value={arriveBy ? "arrive" : "depart"}
              onChange={(e) => setArriveBy(e.target.value === "arrive")}
              className="bg-transparent font-medium outline-none"
              aria-label={t("departAt")}
            >
              <option value="depart">{t("departAt")}</option>
              <option value="arrive">{t("arriveBy")}</option>
            </select>
            <input type="time" value={at} onChange={(e) => setAt(e.target.value)} className="bg-transparent outline-none" aria-label={arriveBy ? t("arriveBy") : t("departAt")} />
          </label>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button onClick={() => setShowFilters((s) => !s)} className={`btn-ghost shrink-0 ${activeFilters ? "border-primary text-primary" : ""}`}>
            <SlidersHorizontal size={15} />
            {t("filters")}
            {activeFilters > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] text-white">{activeFilters}</span>}
          </button>
          {SORTS.map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${sort === s ? "bg-ink text-surface" : "bg-surface text-ink ring-1 ring-line"}`}
            >
              {t(s)}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="card space-y-4 p-4 animate-rise">
            <div className="flex flex-wrap gap-2">
              {FILTER_MODES.map((m) => (
                <button
                  key={m}
                  onClick={() => toggleMode(m)}
                  aria-pressed={modes.includes(m)}
                  className={`chip px-3 py-1.5 text-sm ring-1 ${modes.includes(m) ? "bg-primary/10 text-primary ring-primary" : "bg-surface ring-line"}`}
                >
                  <ModeIcon mode={m} size={15} />
                  {t(m)}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-3">
              <Wallet size={18} className="text-accent" />
              <span className="flex-1 text-sm font-medium">{t("budgetMode")}</span>
              <input type="number" min={0} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder={t("budget")} className="input w-32 py-1.5" />
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={womenCarOnly} onChange={(e) => setWomenCarOnly(e.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
              <span>
                <span className="block text-sm font-medium">{t("womenFriendly")}</span>
                <span className="block text-xs text-muted">{t("womenFriendlyHint")}</span>
              </span>
            </label>
          </div>
        )}

        {data && data.alerts.length > 0 && (
          <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200">
            {data.alerts.map((a) => (
              <p key={a.id} className="font-medium">⚠ {pick(a.title_en, a.title_ar)}</p>
            ))}
          </div>
        )}
        {data?.offlineSince && (
          <p className="flex gap-2 rounded-xl bg-sky-50 p-3 text-xs leading-relaxed text-sky-800">
            <CloudOff size={16} className="shrink-0" />
            {t("offlinePlan")}
          </p>
        )}
        {usesSurvey && (
          <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200">
            <AlertTriangle size={16} className="shrink-0" />
            {t("surveyWarning")}
          </p>
        )}
        {hasDemo && (
          <p className="flex gap-2 rounded-xl bg-orange-50 p-3 text-xs leading-relaxed text-orange-900 ring-1 ring-orange-200">
            <AlertTriangle size={16} className="shrink-0" />
            {t("demoWarning")}
          </p>
        )}

        {loading && (
          <div className="space-y-3" aria-busy>
            <p className="text-sm text-muted">{t("searching")}</p>
            {[0, 1, 2].map((i) => <div key={i} className="card h-36 animate-pulse bg-surface" />)}
          </div>
        )}
        {!loading && error && (
          <div className="card p-4 text-sm">
            <p className="font-semibold text-rose-700">{t("error")}</p>
            <p className="mt-1 text-muted">{error === "network" ? t("offline") : error}</p>
          </div>
        )}
        {!loading && !error && data && sorted.length === 0 && (
          <div className="card p-6 text-center">
            <p className="font-semibold">{t("noResults")}</p>
            <p className="mt-1 text-sm text-muted">{t("noResultsHint")}</p>
          </div>
        )}
        {!loading && (
          <ul className="space-y-3">
            {sorted.map((j, i) => (
              <li key={j.id} className="animate-rise" style={{ animationDelay: `${i * 50}ms` }}>
                <JourneyCard journey={j} onSelect={() => open(j)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}

export default function PlanPage() {
  return (
    <Suspense>
      <PlanContent />
    </Suspense>
  );
}
