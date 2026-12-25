"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useApiData } from "@/lib/client/hooks";
import { Section } from "./ui";

interface Report {
  id: number; kind: string; route_id: string | null; route_name: string | null; station_name: string | null; message: string;
  payload_json: string; status: string; admin_note: string | null; created_at: string; user_email: string | null;
}

const STATUSES = ["pending", "accepted", "rejected", "all"];

export function ReportsAdmin() {
  const [status, setStatus] = useState("pending");
  const [notes, setNotes] = useState<Record<number, string>>({});

  const { data, reload } = useApiData<Report[]>(`/api/admin/reports?status=${status}`);
  const rows = data ?? [];

  const [applied, setApplied] = useState<Record<number, string>>({});

  /** Applies a rider's reported fare to the route (and its reverse surveyed direction), then accepts the report. */
  const applyFare = async (r: Report, fare: number) => {
    const reverse = /-[01]$/.test(r.route_id ?? "") ? [r.route_id!.replace(/-([01])$/, (_, d: string) => `-${d === "0" ? "1" : "0"}`)] : [];
    const res = await api<{ updated: string[] }>("/api/admin/fares/routes", {
      method: "POST",
      json: {
        items: [r.route_id!, ...reverse].map((routeId) => ({ routeId, fare })),
        verification: "community",
        dataSource: `Rider report #${r.id}${notes[r.id] ? `: ${notes[r.id]}` : ""}`,
      },
    });
    if (!res.success) return setApplied((a) => ({ ...a, [r.id]: res.error ?? "Failed" }));
    setApplied((a) => ({ ...a, [r.id]: `Applied to ${res.data?.updated.length ?? 0} route(s)` }));
    await review(r.id, "accepted");
  };

  const review = async (id: number, next: "accepted" | "rejected") => {
    await api(`/api/admin/reports/${id}`, { method: "PATCH", json: { status: next, adminNote: notes[id] } });
    reload();
  };

  return (
    <Section title="Reports & community contributions">
      <p className="mb-3 text-xs text-muted">Accepting marks a submission as reviewed. Apply the change itself in Routes, Stations or Fares, setting verification to &quot;community&quot; or &quot;verified&quot;.</p>
      <div className="mb-3 flex gap-2">
        {STATUSES.map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1 text-sm ${status === s ? "bg-ink text-surface" : "bg-bg-soft"}`}>{s}</button>
        ))}
      </div>
      {rows.length === 0 && <p className="text-sm text-muted">Nothing here.</p>}
      <ul className="space-y-3">
        {rows.map((r) => {
          const payload = JSON.parse(r.payload_json) as Record<string, unknown>;
          return (
            <li key={r.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="chip bg-primary/10 text-primary">{r.kind}</span>
                {r.route_name && <span>Route: {r.route_name}</span>}
                {r.station_name && <span>Station: {r.station_name}</span>}
                <span>{r.created_at}</span>
                <span>{r.user_email ?? "anonymous"}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap">{r.message}</p>
              {Object.keys(payload).length > 0 && <pre className="mt-2 overflow-x-auto rounded-lg bg-bg-soft p-2 text-xs">{JSON.stringify(payload, null, 2)}</pre>}
              {r.status === "pending" ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {r.kind === "fare_update" && r.route_id && typeof payload.fare === "number" && (
                    <button className="btn-primary px-3 py-1.5 text-sm" onClick={() => applyFare(r, payload.fare as number)}>
                      Apply {payload.fare} EGP to this route
                    </button>
                  )}
                  <input className="input flex-1 py-1.5" placeholder="Note (optional)" value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
                  <button className="btn-primary px-3 py-1.5 text-sm" onClick={() => review(r.id, "accepted")}>Accept</button>
                  <button className="btn-ghost" onClick={() => review(r.id, "rejected")}>Reject</button>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted">{applied[r.id] ? `${applied[r.id]} · ` : ""}{r.status}{r.admin_note ? ` — ${r.admin_note}` : ""}</p>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
