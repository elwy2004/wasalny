"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApiData } from "@/lib/client/hooks";
import { Map } from "../map";
import { Field, Section, StatusPill, VERIFICATIONS, type VerificationValue } from "./ui";

interface StationRow {
  id: string; name_en: string; name_ar: string; kind: "station" | "stop" | "hub"; lat: number; lng: number;
  wheelchair: string; verification_status: VerificationValue; data_source: string; is_demo: number; route_count: number;
}
type Draft = Omit<StationRow, "id" | "route_count" | "is_demo" | "lat" | "lng"> & { id?: string; lat: string; lng: string; is_demo: boolean };

const EMPTY: Draft = { name_en: "", name_ar: "", kind: "stop", lat: "", lng: "", wheelchair: "unknown", verification_status: "unverified", data_source: "", is_demo: false };

function StationForm({ draft, onDone }: { draft: Draft; onDone: (saved: boolean) => void }) {
  const [d, setD] = useState(draft);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((cur) => ({ ...cur, [k]: v }));
  const lat = Number(d.lat);
  const lng = Number(d.lng);
  const valid = Number.isFinite(lat) && Number.isFinite(lng) && d.lat !== "" && d.lng !== "";

  const save = async () => {
    const body = {
      nameEn: d.name_en, nameAr: d.name_ar, kind: d.kind, lat, lng, wheelchair: d.wheelchair,
      verification: d.verification_status, dataSource: d.data_source, isDemo: d.is_demo,
    };
    const res = d.id
      ? await api(`/api/admin/stations/${encodeURIComponent(d.id)}`, { method: "PUT", json: body })
      : await api("/api/admin/stations", { method: "POST", json: body });
    if (res.success) onDone(true);
    else setError(res.error ?? "Save failed");
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name (English)"><input className="input" value={d.name_en} onChange={(e) => set("name_en", e.target.value)} /></Field>
        <Field label="Name (Arabic)"><input className="input" dir="rtl" value={d.name_ar} onChange={(e) => set("name_ar", e.target.value)} /></Field>
        <Field label="Latitude"><input className="input" inputMode="decimal" value={d.lat} onChange={(e) => set("lat", e.target.value)} /></Field>
        <Field label="Longitude"><input className="input" inputMode="decimal" value={d.lng} onChange={(e) => set("lng", e.target.value)} /></Field>
        <Field label="Kind">
          <select className="input" value={d.kind} onChange={(e) => set("kind", e.target.value as Draft["kind"])}>
            <option>station</option><option>stop</option><option>hub</option>
          </select>
        </Field>
        <Field label="Wheelchair access">
          <select className="input" value={d.wheelchair} onChange={(e) => set("wheelchair", e.target.value)}>
            <option>unknown</option><option>yes</option><option>limited</option><option>no</option>
          </select>
        </Field>
        <Field label="Verification">
          <select className="input" value={d.verification_status} onChange={(e) => set("verification_status", e.target.value as VerificationValue)}>
            {VERIFICATIONS.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Data source"><input className="input" value={d.data_source} onChange={(e) => set("data_source", e.target.value)} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.is_demo} onChange={(e) => set("is_demo", e.target.checked)} />Demo data</label>
      {valid && (
        <div className="h-48 overflow-hidden rounded-xl">
          <Map className="h-full w-full" center={[lat, lng]} zoom={16} markers={[{ id: "p", lat, lng, color: "#FF9F43", filled: true, radius: 8 }]} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" onClick={save} disabled={!valid}>{d.id ? "Save" : "Create"}</button>
        <button className="btn-ghost" onClick={() => onDone(false)}>Cancel</button>
      </div>
    </div>
  );
}

export function StationsAdmin() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q), 200);
    return () => clearTimeout(timer);
  }, [q]);
  const { data, reload: load } = useApiData<StationRow[]>(`/api/admin/stations?q=${encodeURIComponent(debounced)}`);
  const rows = data ?? [];

  const remove = async (s: StationRow) => {
    if (!window.confirm(`Delete ${s.name_en}?`)) return;
    const res = await api(`/api/admin/stations/${encodeURIComponent(s.id)}`, { method: "DELETE" });
    if (!res.success) window.alert(res.error);
    load();
  };

  if (editing) {
    return (
      <Section title={editing.id ? `Edit ${editing.name_en}` : "New station / stop"}>
        <StationForm draft={editing} onDone={(saved) => { setEditing(null); if (saved) load(); }} />
      </Section>
    );
  }

  return (
    <Section title={`Stations & stops (${rows.length})`} actions={<button className="btn-primary px-3 py-2 text-sm" onClick={() => setEditing(EMPTY)}><Plus size={16} />Add</button>}>
      <input className="input mb-3" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="divide-y divide-line text-sm">
        {rows.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{s.name_en} <span className="text-muted">· {s.name_ar}</span></span>
              <span className="block text-xs text-muted">{s.kind} · {s.lat.toFixed(4)}, {s.lng.toFixed(4)} · {s.route_count} routes</span>
            </span>
            <StatusPill status={s.verification_status} demo={s.is_demo === 1} />
            <button aria-label="Edit" className="p-1.5 hover:text-primary" onClick={() => setEditing({ ...s, lat: String(s.lat), lng: String(s.lng), is_demo: s.is_demo === 1 })}><Pencil size={15} /></button>
            <button aria-label="Delete" className="p-1.5 hover:text-rose-600" onClick={() => remove(s)}><Trash2 size={15} /></button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
