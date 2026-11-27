"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { api } from "@/lib/client/api";
import { RouteMapPicker, type PickerStation } from "./RouteMapPicker";
import { Field, VERIFICATIONS, type VerificationValue } from "./ui";

export type StationOption = PickerStation;

export interface RouteDraft {
  id?: string;
  type: string;
  ref: string;
  nameEn: string;
  nameAr: string;
  color: string;
  fareGroup: string;
  operatingHours: string;
  verification: VerificationValue;
  dataSource: string;
  isDemo: boolean;
  womenOnlyCar: boolean;
  active: boolean;
  oneWay: boolean;
  stops: string[];
  fareType: "none" | "flat" | "bands";
  flatFare: string;
  bandsJson: string;
}

export const EMPTY_ROUTE: RouteDraft = {
  type: "microbus", ref: "", nameEn: "", nameAr: "", color: "", fareGroup: "", operatingHours: "",
  verification: "community", dataSource: "Admin local knowledge", isDemo: false, womenOnlyCar: false, active: true, oneWay: false, stops: [],
  fareType: "flat", flatFare: "", bandsJson: "[]",
};

const TYPES = ["metro", "microbus", "bus", "brt", "lrt", "monorail", "train"];
const MAX_MATCHES = 8;

function buildFare(d: RouteDraft): { fare?: unknown; error?: string } {
  if (d.fareType === "none") return {};
  if (d.fareType === "flat") {
    const fare = Number(d.flatFare);
    return fare >= 0 && d.flatFare !== "" ? { fare: { type: "flat", fare } } : { error: "Enter a flat fare" };
  }
  try {
    return { fare: { type: "bands", bands: JSON.parse(d.bandsJson) } };
  } catch {
    return { error: "Fare bands must be valid JSON" };
  }
}

interface EditorProps {
  draft: RouteDraft;
  stations: StationOption[];
  onSaved: () => void;
  onCancel: () => void;
}

const MODE_LINE_COLOR: Record<string, string> = { metro: "#1769AA", microbus: "#FF9F43", bus: "#2E9E6A" };

export function RouteEditor({ draft: initial, stations: loadedStations, onSaved, onCancel }: EditorProps) {
  const [d, setD] = useState<RouteDraft>(initial);
  const [created, setCreated] = useState<StationOption[]>([]);
  const stations = useMemo(() => [...loadedStations, ...created], [loadedStations, created]);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const byId = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations]);
  const matches = q.trim().length < 2 ? [] : stations
    .filter((s) => `${s.name_en} ${s.name_ar} ${s.id}`.toLowerCase().includes(q.toLowerCase()))
    .slice(0, MAX_MATCHES);

  const set = <K extends keyof RouteDraft>(k: K, v: RouteDraft[K]) => setD((cur) => ({ ...cur, [k]: v }));
  const move = (i: number, dir: -1 | 1) => {
    const next = [...d.stops];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    set("stops", next);
  };

  const save = async () => {
    const { fare, error: fareError } = buildFare(d);
    if (fareError) return setError(fareError);
    setBusy(true);
    setError(null);
    const body = {
      id: d.id ? undefined : d.ref ? d.ref.replace(/[^A-Za-z0-9-]/g, "-") : undefined,
      type: d.type, ref: d.ref || null, nameEn: d.nameEn, nameAr: d.nameAr, color: d.color || null,
      fareGroup: d.fareGroup || null, operatingHours: d.operatingHours || null, verification: d.verification,
      dataSource: d.dataSource, isDemo: d.isDemo, womenOnlyCar: d.womenOnlyCar, active: d.active, oneWay: d.oneWay, stops: d.stops, fare,
    };
    const res = d.id
      ? await api(`/api/admin/routes/${encodeURIComponent(d.id)}`, { method: "PUT", json: body })
      : await api("/api/admin/routes", { method: "POST", json: body });
    setBusy(false);
    if (res.success) onSaved();
    else setError(res.error ?? "Save failed");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type">
          <select className="input" value={d.type} onChange={(e) => set("type", e.target.value)}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Route number / ref" hint={d.id ? `id: ${d.id}` : "Also used as the id for new routes"}>
          <input className="input" value={d.ref} onChange={(e) => set("ref", e.target.value)} />
        </Field>
        <Field label="Name (English)"><input className="input" value={d.nameEn} onChange={(e) => set("nameEn", e.target.value)} /></Field>
        <Field label="Name (Arabic)"><input className="input" dir="rtl" value={d.nameAr} onChange={(e) => set("nameAr", e.target.value)} /></Field>
        <Field label="Operating hours"><input className="input" value={d.operatingHours} onChange={(e) => set("operatingHours", e.target.value)} placeholder="06:00–23:00" /></Field>
        <Field label="Line colour" hint="#RRGGBB, empty = mode colour"><input className="input" value={d.color} onChange={(e) => set("color", e.target.value)} /></Field>
        <Field label="Verification">
          <select className="input" value={d.verification} onChange={(e) => set("verification", e.target.value as VerificationValue)}>
            {VERIFICATIONS.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Data source" hint="Who confirmed this and how"><input className="input" value={d.dataSource} onChange={(e) => set("dataSource", e.target.value)} /></Field>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={d.active} onChange={(e) => set("active", e.target.checked)} />Active</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={d.isDemo} onChange={(e) => set("isDemo", e.target.checked)} />Demo data</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={d.womenOnlyCar} onChange={(e) => set("womenOnlyCar", e.target.checked)} />Women-only carriage</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={d.oneWay} onChange={(e) => set("oneWay", e.target.checked)} />One way only (stops listed in riding order)</label>
      </div>

      <fieldset className="rounded-xl border border-line p-3">
        <legend className="px-1 text-sm font-semibold">Fare</legend>
        <div className="mb-2 flex gap-3 text-sm">
          {(["flat", "bands", "none"] as const).map((f) => (
            <label key={f} className="flex items-center gap-1.5"><input type="radio" checked={d.fareType === f} onChange={() => set("fareType", f)} />{f === "none" ? "keep shared fare group" : f}</label>
          ))}
        </div>
        {d.fareType === "flat" && <input className="input" type="number" min={0} placeholder="EGP" value={d.flatFare} onChange={(e) => set("flatFare", e.target.value)} />}
        {d.fareType === "bands" && <textarea className="input font-mono text-xs" rows={3} value={d.bandsJson} onChange={(e) => set("bandsJson", e.target.value)} />}
        {d.fareType === "none" && (
          <Field label="Fare group" hint="e.g. metro: share one ticket with other metro lines">
            <input className="input" value={d.fareGroup} onChange={(e) => set("fareGroup", e.target.value)} />
          </Field>
        )}
      </fieldset>

      <fieldset className="rounded-xl border border-line p-3">
        <legend className="px-1 text-sm font-semibold">Draw on the map</legend>
        <RouteMapPicker
          stations={stations}
          stops={d.stops}
          color={d.color || MODE_LINE_COLOR[d.type] || "#1769AA"}
          onStopsChange={(stops) => set("stops", stops)}
          onStationCreated={(s) => setCreated((c) => [...c, s])}
          dataSource={d.dataSource}
        />
      </fieldset>

      <fieldset className="rounded-xl border border-line p-3">
        <legend className="px-1 text-sm font-semibold">Stops in order ({d.stops.length})</legend>
        <ol className="mb-2 space-y-1">
          {d.stops.map((id, i) => (
            <li key={`${id}-${i}`} className="flex items-center gap-2 rounded-lg bg-bg-soft px-2 py-1 text-sm">
              <span className="w-6 text-xs text-muted">{i + 1}</span>
              <span className="flex-1 truncate">{byId.get(id)?.name_en ?? id}</span>
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={14} /></button>
              <button type="button" disabled={i === d.stops.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={14} /></button>
              <button type="button" onClick={() => set("stops", d.stops.filter((_, k) => k !== i))} aria-label="Remove"><X size={14} /></button>
            </li>
          ))}
        </ol>
        <input className="input" placeholder="Search a station or stop to append…" value={q} onChange={(e) => setQ(e.target.value)} />
        {matches.length > 0 && (
          <ul className="mt-1 rounded-lg border border-line">
            {matches.map((s) => (
              <li key={s.id}>
                <button type="button" className="w-full px-3 py-1.5 text-start text-sm hover:bg-bg-soft" onClick={() => { set("stops", [...d.stops, s.id]); setQ(""); }}>
                  {s.name_en} <span className="text-muted">· {s.name_ar} · {s.kind}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy || d.stops.length < 2} onClick={save}>{d.id ? "Save changes" : "Create route"}</button>
        <button className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
