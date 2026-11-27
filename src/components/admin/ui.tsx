"use client";

import type { ReactNode } from "react";

export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-0.5 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export const VERIFICATIONS = ["verified", "community", "estimated", "unverified"] as const;
export type VerificationValue = (typeof VERIFICATIONS)[number];

export function StatusPill({ status, demo }: { status: string; demo?: boolean }) {
  const cls = demo
    ? "bg-orange-100 text-orange-800"
    : status === "verified" ? "bg-emerald-50 text-emerald-700"
    : status === "community" ? "bg-sky-50 text-sky-700"
    : status === "estimated" ? "bg-amber-50 text-amber-700"
    : "bg-slate-100 text-slate-600";
  return <span className={`chip ${cls}`}>{demo ? "demo" : status}</span>;
}

export function Bars({ rows }: { rows: { label: string; n: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (rows.length === 0) return <p className="text-sm text-muted">No data yet.</p>;
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="font-semibold tabular-nums">{r.n}</span>
          <span className="col-span-2 h-1.5 rounded-full bg-bg-soft">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
