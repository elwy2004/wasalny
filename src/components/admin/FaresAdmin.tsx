"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useApiData } from "@/lib/client/hooks";
import { Section, StatusPill, VERIFICATIONS, type VerificationValue } from "./ui";

interface FareRow {
  fare_group: string; rule_type: "flat" | "bands"; rule_json: string; verification_status: VerificationValue;
  data_source: string; source_url: string | null; effective_from: string | null; last_verified: string | null; is_demo: number;
}

function FareRowEditor({ row, onSaved }: { row: FareRow; onSaved: () => void }) {
  const [json, setJson] = useState(row.rule_type === "flat" ? String((JSON.parse(row.rule_json) as { fare: number }).fare) : row.rule_json);
  const [verification, setVerification] = useState(row.verification_status);
  const [source, setSource] = useState(row.data_source);
  const [url, setUrl] = useState(row.source_url ?? "");
  const [msg, setMsg] = useState<string | null>(null);

  const save = async () => {
    let rule: unknown;
    try {
      rule = row.rule_type === "flat" ? { type: "flat", fare: Number(json) } : { type: "bands", bands: JSON.parse(json) };
    } catch {
      return setMsg("Invalid JSON");
    }
    const res = await api("/api/admin/fares", {
      method: "PUT",
      json: { group: row.fare_group, rule, verification, dataSource: source, sourceUrl: url || null, effectiveFrom: row.effective_from },
    });
    setMsg(res.success ? "Saved" : (res.error ?? "Failed"));
    if (res.success) onSaved();
  };

  return (
    <li className="space-y-2 py-3">
      <div className="flex items-center gap-2">
        <span className="font-semibold">{row.fare_group}</span>
        <span className="text-xs text-muted">{row.rule_type}</span>
        <StatusPill status={row.verification_status} demo={row.is_demo === 1} />
        <span className="ms-auto text-xs text-muted">verified {row.last_verified ?? "never"}</span>
      </div>
      {row.rule_type === "flat" ? (
        <input className="input" type="number" min={0} value={json} onChange={(e) => setJson(e.target.value)} />
      ) : (
        <textarea className="input font-mono text-xs" rows={3} value={json} onChange={(e) => setJson(e.target.value)} />
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        <select className="input" value={verification} onChange={(e) => setVerification(e.target.value as VerificationValue)}>
          {VERIFICATIONS.map((v) => <option key={v}>{v}</option>)}
        </select>
        <input className="input" placeholder="Data source" value={source} onChange={(e) => setSource(e.target.value)} />
        <input className="input" placeholder="Source URL" value={url} onChange={(e) => setUrl(e.target.value)} />
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary px-3 py-1.5 text-sm" onClick={save}>Update fare</button>
        {msg && <span className="text-sm text-muted">{msg}</span>}
      </div>
    </li>
  );
}

export function FaresAdmin() {
  const { data, reload } = useApiData<FareRow[]>("/api/admin/fares");
  // Per-route flat fares live in the route-fares table above; this edits shared tickets only.
  const rows = (data ?? []).filter((r) => r.rule_type === "bands");
  return (
    <Section title="Shared ticket fares (metro)">
      <p className="mb-2 text-xs text-muted">Bands: [{"{"}&quot;maxStops&quot;: 9, &quot;fare&quot;: 10{"}"}, …] — a trip is charged the first band whose maxStops covers the stations travelled.</p>
      <ul className="divide-y divide-line text-sm">
        {rows.map((r) => <FareRowEditor key={r.fare_group} row={r} onSaved={reload} />)}
      </ul>
    </Section>
  );
}
