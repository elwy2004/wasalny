"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { Bars, Section } from "./ui";

interface Analytics {
  totals: Record<string, number>;
  topRoutes: { from_name: string; to_name: string; n: number }[];
  topDestinations: { to_name: string; n: number }[];
  popularModes: { mode: string; n: number }[];
  mostReported: { id: string; name_en: string; n: number }[];
  accuracy: { routesByStatus: { status: string; n: number }[]; demoRoutes: number; staleRoutes: number };
}

const TOTAL_LABELS: Record<string, string> = {
  searches7d: "Searches (7 days)", searches: "Searches (all time)", noResultSearches: "Searches with no result",
  pendingReports: "Pending reports", routes: "Routes", stations: "Stations & stops", users: "Users",
};

export function Overview() {
  const [data, setData] = useState<Analytics | null>(null);
  useEffect(() => {
    api<Analytics>("/api/admin/analytics").then((r) => setData(r.data ?? null));
  }, []);
  if (!data) return <div className="card h-48 animate-pulse" />;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-4">
        {Object.entries(TOTAL_LABELS).map(([k, label]) => (
          <div key={k} className={`card p-3 ${k === "pendingReports" && data.totals[k] > 0 ? "ring-2 ring-accent" : ""}`}>
            <p className="text-xs text-muted">{label}</p>
            <p className="text-2xl font-bold">{data.totals[k]}</p>
          </div>
        ))}
      </div>
      <Section title="Most searched journeys">
        <Bars rows={data.topRoutes.map((r) => ({ label: `${r.from_name} → ${r.to_name}`, n: r.n }))} />
      </Section>
      <Section title="Most requested destinations">
        <Bars rows={data.topDestinations.map((r) => ({ label: r.to_name, n: r.n }))} />
      </Section>
      <Section title="Transport modes in results">
        <Bars rows={data.popularModes.map((r) => ({ label: r.mode, n: r.n }))} />
      </Section>
      <Section title="Most reported routes">
        <Bars rows={data.mostReported.map((r) => ({ label: r.name_en, n: r.n }))} />
      </Section>
      <Section title="Data accuracy">
        <Bars rows={data.accuracy.routesByStatus.map((r) => ({ label: `Routes: ${r.status}`, n: r.n }))} />
        <p className="mt-3 text-sm">
          <b>{data.accuracy.demoRoutes}</b> demo routes still need replacing · <b>{data.accuracy.staleRoutes}</b> real routes not verified in 180 days
        </p>
      </Section>
    </div>
  );
}
