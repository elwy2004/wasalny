"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Clock, Flag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfidenceChip } from "@/components/ConfidenceChip";
import { Map } from "@/components/map";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { formatFare } from "@/lib/client/format";
import type { Verification } from "@/lib/routing/types";

interface Detail {
  route: { id: string; name_en: string; name_ar: string; color: string | null; type_color: string; verification_status: Verification; is_demo: number; operating_hours: string | null; hours_status: string; data_source: string; last_verified: string | null; women_only_car: number };
  stops: { id: string; name_en: string; name_ar: string; lat: number; lng: number; connections: string | null }[];
  fare: { rule_type: "bands" | "flat"; rule_json: string; verification_status: Verification; is_demo: number } | null;
}

export default function RouteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, pick, locale } = useApp();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Detail>(`/api/routes/${encodeURIComponent(id)}`).then((r) => (r.success ? setData(r.data!) : setError(r.error ?? "error")));
  }, [id]);

  if (error) return <AppShell title={t("routesLabel")} back><p className="p-6 text-muted">{error}</p></AppShell>;
  if (!data) return <AppShell title={t("routesLabel")} back><div className="h-64 animate-pulse bg-slate-200" /></AppShell>;

  const { route, stops, fare } = data;
  const color = route.color ?? route.type_color;
  const flat = fare?.rule_type === "flat" ? (JSON.parse(fare.rule_json) as { fare: number }).fare : null;

  return (
    <AppShell title={pick(route.name_en, route.name_ar)} back>
      <div className="h-64">
        <Map
          className="h-full w-full"
          lines={[{ id: route.id, points: stops.map((s) => [s.lat, s.lng]), color }]}
          markers={stops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, color, radius: s.connections ? 6 : 4, label: pick(s.name_en, s.name_ar) }))}
        />
      </div>
      <div className="space-y-4 p-4">
        <section className="card space-y-2 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <ConfidenceChip level={route.is_demo ? "demo" : route.verification_status} />
            {route.last_verified && <span className="text-xs text-muted">{t("fareUpdated")}: {route.last_verified}</span>}
          </div>
          {route.operating_hours && (
            <p className="flex items-center gap-1.5"><Clock size={14} className="text-muted" />{t("hours")}: {route.operating_hours} ({t(route.hours_status === "verified" ? "verified" : "estimated")})</p>
          )}
          {flat !== null && <p>{t("flatFare")}: <b>{formatFare(flat, locale)}</b> {fare?.is_demo ? `(${t("demo")})` : ""}</p>}
          {fare?.rule_type === "bands" && <Link href="/explore/metro" className="text-primary underline">{t("fares")}</Link>}
          {route.women_only_car === 1 && <p>{t("womenCar")}</p>}
          <p className="text-xs text-muted">{t("source")}: {route.data_source}</p>
        </section>

        <ol className="card relative p-4">
          {stops.map((s, i) => (
            <li key={`${s.id}-${i}`} className="relative flex gap-3 pb-3 last:pb-0">
              {i < stops.length - 1 && <span className="absolute start-[5px] top-3 h-full w-0.5" style={{ background: color }} />}
              <span className="relative mt-1 h-3 w-3 shrink-0 rounded-full border-2 bg-surface" style={{ borderColor: color }} />
              <span className="flex-1 text-sm">{pick(s.name_en, s.name_ar)}</span>
              {s.connections && <span className="chip bg-accent/15 text-[11px] text-orange-800">{t("interchange")}</span>}
            </li>
          ))}
        </ol>

        <Link href={`/report?route=${encodeURIComponent(route.id)}`} className="btn-ghost w-full"><Flag size={16} />{t("reportProblem")}</Link>
      </div>
    </AppShell>
  );
}
