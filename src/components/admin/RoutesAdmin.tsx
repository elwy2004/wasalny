"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApiData } from "@/lib/client/hooks";
import { EMPTY_ROUTE, RouteEditor, type RouteDraft, type StationOption } from "./RouteEditor";
import { Section, StatusPill, type VerificationValue } from "./ui";

interface RouteRow {
  id: string; type_code: string; ref: string | null; name_en: string; name_ar: string; color: string | null; fare_group: string | null;
  operating_hours: string | null; verification_status: VerificationValue; data_source: string; is_demo: number; active: number;
  women_only_car: number; one_way: number; stop_count: number; open_reports: number; fare_type: "flat" | "bands" | null; fare_json: string | null;
}

async function toDraft(row: RouteRow): Promise<RouteDraft> {
  const res = await api<{ stops: string[] }>(`/api/admin/routes/${encodeURIComponent(row.id)}`);
  const flat = row.fare_type === "flat" && row.fare_json ? String((JSON.parse(row.fare_json) as { fare: number }).fare) : "";
  const ownFare = (row.fare_group ?? row.id) === row.id;
  return {
    id: row.id, type: row.type_code, ref: row.ref ?? "", nameEn: row.name_en, nameAr: row.name_ar, color: row.color ?? "",
    fareGroup: row.fare_group ?? "", operatingHours: row.operating_hours ?? "", verification: row.verification_status,
    dataSource: row.data_source, isDemo: row.is_demo === 1, womenOnlyCar: row.women_only_car === 1, active: row.active === 1, oneWay: row.one_way === 1,
    stops: res.data?.stops ?? [], fareType: ownFare ? (row.fare_type ?? "flat") : "none", flatFare: flat,
    bandsJson: row.fare_type === "bands" ? (row.fare_json ?? "[]") : "[]",
  };
}

export function RoutesAdmin() {
  const routesData = useApiData<RouteRow[]>("/api/admin/routes");
  const stationsData = useApiData<StationOption[]>("/api/admin/stations");
  const routes = routesData.data ?? [];
  const stations = stationsData.data ?? [];
  const [editing, setEditing] = useState<RouteDraft | null>(null);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  const load = () => {
    routesData.reload();
    stationsData.reload();
  };

  const remove = async (row: RouteRow) => {
    if (!window.confirm(`Delete route ${row.name_en}? This cannot be undone.`)) return;
    const res = await api(`/api/admin/routes/${encodeURIComponent(row.id)}`, { method: "DELETE" });
    if (!res.success) window.alert(res.error);
    load();
  };

  if (editing) {
    return (
      <Section title={editing.id ? `Edit ${editing.id}` : "New route"}>
        <RouteEditor draft={editing} stations={stations} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      </Section>
    );
  }

  const types = ["all", ...new Set(routes.map((r) => r.type_code))];
  const needle = q.trim().toLowerCase();
  const shown = routes
    .filter((r) => filter === "all" || r.type_code === filter)
    .filter((r) => !needle || `${r.id} ${r.ref ?? ""} ${r.name_en} ${r.name_ar}`.toLowerCase().includes(needle));

  return (
    <Section
      title={`Routes (${shown.length} of ${routes.length})`}
      actions={<button className="btn-primary px-3 py-2 text-sm" onClick={() => setEditing(EMPTY_ROUTE)}><Plus size={16} />Add route</button>}
    >
      <input className="input mb-3" placeholder="Search by number, name or id…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mb-3 flex flex-wrap gap-2">
        {types.map((t) => (
          <button key={t} onClick={() => setFilter(t)} className={`rounded-full px-3 py-1 text-sm ${filter === t ? "bg-ink text-surface" : "bg-bg-soft"}`}>{t}</button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-start text-xs text-muted">
            <tr><th className="py-2 text-start">Route</th><th className="text-start">Type</th><th>Stops</th><th className="text-start">Status</th><th>Reports</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((r) => (
              <tr key={r.id} className={r.active ? "" : "opacity-50"}>
                <td className="py-2">
                  <span className="me-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.color ?? "#999" }} />
                  <span className="font-medium">{r.name_en}</span>
                  <span className="block text-xs text-muted">{r.id}</span>
                </td>
                <td>{r.type_code}</td>
                <td className="text-center">{r.stop_count}</td>
                <td><StatusPill status={r.verification_status} demo={r.is_demo === 1} /></td>
                <td className="text-center">{r.open_reports > 0 ? <span className="chip bg-rose-100 text-rose-700">{r.open_reports}</span> : "—"}</td>
                <td className="whitespace-nowrap text-end">
                  <button aria-label="Edit" className="p-1.5 hover:text-primary" onClick={async () => setEditing(await toDraft(r))}><Pencil size={15} /></button>
                  <button aria-label="Delete" className="p-1.5 hover:text-rose-600" onClick={() => remove(r)}><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
