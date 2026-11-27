"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useApiData } from "@/lib/client/hooks";
import { Field, Section } from "./ui";

interface AlertRow { id: number; route_id: string | null; title_en: string; title_ar: string; active: number; created_at: string }
const EMPTY = { routeId: "", titleEn: "", titleAr: "", bodyEn: "", bodyAr: "" };

export function AlertsAdmin() {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const { data, reload } = useApiData<AlertRow[]>("/api/admin/alerts");
  const rows = data ?? [];

  const publish = async () => {
    const res = await api("/api/admin/alerts", { method: "POST", json: { ...form, routeId: form.routeId || null } });
    if (!res.success) return setError(res.error ?? "Failed");
    setForm(EMPTY);
    setError(null);
    reload();
  };
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Section title="Service alerts">
      <p className="mb-3 text-xs text-muted">Only publish disruptions confirmed by an official source. Alerts tied to a route show on every journey that uses it.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Route id (optional)" hint="e.g. M1, M3A"><input className="input" value={form.routeId} onChange={set("routeId")} /></Field>
        <span />
        <Field label="Title (English)"><input className="input" value={form.titleEn} onChange={set("titleEn")} /></Field>
        <Field label="Title (Arabic)"><input className="input" dir="rtl" value={form.titleAr} onChange={set("titleAr")} /></Field>
        <Field label="Details (English)"><input className="input" value={form.bodyEn} onChange={set("bodyEn")} /></Field>
        <Field label="Details (Arabic)"><input className="input" dir="rtl" value={form.bodyAr} onChange={set("bodyAr")} /></Field>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
      <button className="btn-primary mt-3" onClick={publish}>Publish alert</button>
      <ul className="mt-4 divide-y divide-line text-sm">
        {rows.map((a) => (
          <li key={a.id} className={`flex items-center gap-3 py-2 ${a.active ? "" : "opacity-50"}`}>
            <span className="flex-1">{a.title_en} <span className="text-muted">· {a.route_id ?? "all"} · {a.created_at}</span></span>
            {a.active === 1 && (
              <button className="btn-ghost" onClick={async () => { await api(`/api/admin/alerts?id=${a.id}`, { method: "DELETE" }); reload(); }}>End</button>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
