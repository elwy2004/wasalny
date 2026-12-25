"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApiData } from "@/lib/client/hooks";
import { Field, Section, StatusPill, VERIFICATIONS, type VerificationValue } from "./ui";

interface RouteRow {
  id: string; type_code: string; ref: string | null; name_en: string; fare_group: string | null;
  fare_type: "flat" | "bands" | null; fare_json: string | null; is_demo: number; active: number;
}

interface Line {
  key: string;
  type: string;
  ref: string | null;
  names: string[];
  routeIds: string[];
  fare: number | null;
}

const DIRECTION_SUFFIX = /-[01]$/;
const TYPES = ["all", "microbus", "bus"] as const;

/** Both surveyed directions of a line (…-0 / …-1) share one row. Routes on a shared fare group are left out. */
function toLines(rows: RouteRow[]): Line[] {
  const groupSize = new Map<string, number>();
  for (const r of rows) groupSize.set(r.fare_group ?? r.id, (groupSize.get(r.fare_group ?? r.id) ?? 0) + 1);
  const lines = new Map<string, Line>();
  for (const r of rows) {
    if ((groupSize.get(r.fare_group ?? r.id) ?? 0) > 1 || !r.active) continue;
    const key = r.id.startsWith("TFC-") ? r.id.replace(DIRECTION_SUFFIX, "") : r.id;
    const fare = r.fare_type === "flat" && r.fare_json ? (JSON.parse(r.fare_json) as { fare: number }).fare : null;
    const line = lines.get(key) ?? { key, type: r.type_code, ref: r.ref, names: [], routeIds: [], fare: null };
    lines.set(key, { ...line, names: [...line.names, r.name_en], routeIds: [...line.routeIds, r.id], fare: line.fare ?? fare });
  }
  return [...lines.values()].sort((a, b) => a.type.localeCompare(b.type) || (a.ref ?? "").localeCompare(b.ref ?? ""));
}

export function RouteFaresAdmin() {
  const { data, reload } = useApiData<RouteRow[]>("/api/admin/routes");
  const lines = useMemo(() => toLines(data ?? []), [data]);
  const [type, setType] = useState<(typeof TYPES)[number]>("all");
  const [onlyMissing, setOnlyMissing] = useState(true);
  const [q, setQ] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkFare, setBulkFare] = useState("");
  const [source, setSource] = useState("Admin local knowledge");
  const [verification, setVerification] = useState<VerificationValue>("community");
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);

  const needle = q.trim().toLowerCase();
  const shown = lines
    .filter((l) => type === "all" || l.type === type)
    .filter((l) => !onlyMissing || l.fare === null || savedKeys.has(l.key))
    .filter((l) => !needle || `${l.ref ?? ""} ${l.names.join(" ")}`.toLowerCase().includes(needle));
  const missing = lines.filter((l) => l.fare === null).length;

  const save = async (targets: Line[], fare: number | null) => {
    const res = await api<{ updated: string[]; skipped: { routeId: string; reason: string }[] }>("/api/admin/fares/routes", {
      method: "POST",
      json: { items: targets.flatMap((l) => l.routeIds.map((routeId) => ({ routeId, fare }))), verification, dataSource: source },
    });
    if (!res.success) return setMessage(res.error ?? "Save failed");
    setSavedKeys((s) => new Set([...s, ...targets.map((l) => l.key)]));
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !targets.some((l) => l.key === k))));
    setMessage(`Saved ${targets.length} line${targets.length === 1 ? "" : "s"}${res.data?.skipped.length ? `, skipped ${res.data.skipped.length}` : ""}.`);
    reload();
  };

  const saveRow = (line: Line) => {
    const raw = drafts[line.key];
    if (raw === undefined) return;
    void save([line], raw.trim() === "" ? null : Number(raw));
  };

  const toggle = (key: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <Section title={`Route fares: ${missing} of ${lines.length} lines missing`}>
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <Field label="Where these fares come from" hint="Saved with every fare you enter below">
          <input className="input" value={source} onChange={(e) => setSource(e.target.value)} />
        </Field>
        <Field label="Confidence">
          <select className="input" value={verification} onChange={(e) => setVerification(e.target.value as VerificationValue)}>
            {VERIFICATIONS.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {TYPES.map((t) => (
          <button key={t} onClick={() => setType(t)} className={`rounded-full px-3 py-1 text-sm ${type === t ? "bg-ink text-surface" : "bg-bg-soft"}`}>{t}</button>
        ))}
        <label className="ms-2 flex items-center gap-1.5 text-sm"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />Missing fare only</label>
        <input className="input ms-auto w-56 py-1.5" placeholder="Search number or place…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {selected.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-primary/5 p-2 text-sm ring-1 ring-primary/20">
          <span className="font-medium">{selected.size} selected</span>
          <input className="input w-28 py-1.5" type="number" min={0} step="any" placeholder="EGP" value={bulkFare} onChange={(e) => setBulkFare(e.target.value)} />
          <button
            className="btn-primary px-3 py-1.5 text-sm"
            disabled={bulkFare === ""}
            onClick={async () => {
              await save(lines.filter((l) => selected.has(l.key)), Number(bulkFare));
              setSelected(new Set());
              setBulkFare("");
            }}
          >
            Set fare for selected
          </button>
          <button className="btn-ghost" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}
      {message && <p role="status" className="mb-2 text-sm text-muted">{message}</p>}

      <div className="max-h-[60vh] overflow-auto rounded-xl ring-1 ring-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="sticky top-0 bg-bg-soft text-xs text-muted">
            <tr><th className="w-8 p-2" /><th className="p-2 text-start">Line</th><th className="p-2 text-start">Type</th><th className="w-40 p-2 text-start">Fare (EGP)</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((l) => {
              const draft = drafts[l.key];
              const dirty = draft !== undefined && draft !== String(l.fare ?? "");
              return (
                <tr key={l.key} className={selected.has(l.key) ? "bg-primary/5" : ""}>
                  <td className="p-2"><input type="checkbox" aria-label={`Select ${l.ref}`} checked={selected.has(l.key)} onChange={() => toggle(l.key)} /></td>
                  <td className="p-2">
                    <span className="font-semibold" dir="ltr">{l.ref}</span>
                    <span className="block text-xs text-muted">{l.names[0]}{l.names.length > 1 ? " (both ways)" : " (one way)"}</span>
                  </td>
                  <td className="p-2"><StatusPill status={l.type} /></td>
                  <td className="p-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        className="input w-24 py-1.5"
                        type="number"
                        min={0}
                        step="any"
                        placeholder="?"
                        value={draft ?? (l.fare ?? "")}
                        onChange={(e) => setDrafts((d) => ({ ...d, [l.key]: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && saveRow(l)}
                      />
                      {dirty ? (
                        <button className="btn-primary px-2.5 py-1.5 text-xs" onClick={() => saveRow(l)}>Save</button>
                      ) : savedKeys.has(l.key) ? (
                        <Check size={16} className="text-emerald-600" aria-label="Saved" />
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-4 text-sm text-muted">Nothing to show.</p>}
      </div>
      <p className="mt-2 text-xs text-muted">Type a fare and press Enter. Leave it empty and save to clear a fare. Metro fares are edited in the fare groups below.</p>
    </Section>
  );
}
