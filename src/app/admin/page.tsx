"use client";

import Link from "next/link";
import { useState } from "react";
import { BarChart3, Bell, CalendarClock, Coins, Flag, MapPin, Route } from "lucide-react";
import { AlertsAdmin } from "@/components/admin/AlertsAdmin";
import { FaresAdmin } from "@/components/admin/FaresAdmin";
import { FreshnessAdmin } from "@/components/admin/FreshnessAdmin";
import { RouteFaresAdmin } from "@/components/admin/RouteFaresAdmin";
import { Overview } from "@/components/admin/Overview";
import { ReportsAdmin } from "@/components/admin/ReportsAdmin";
import { RoutesAdmin } from "@/components/admin/RoutesAdmin";
import { StationsAdmin } from "@/components/admin/StationsAdmin";
import { LogoMark } from "@/components/Logo";
import { useApp } from "@/components/providers";

const TABS = [
  { id: "overview", label: "Overview", Icon: BarChart3, Panel: Overview },
  { id: "routes", label: "Routes", Icon: Route, Panel: RoutesAdmin },
  { id: "stations", label: "Stations", Icon: MapPin, Panel: StationsAdmin },
  { id: "fares", label: "Fares", Icon: Coins, Panel: FaresPanel },
  { id: "reports", label: "Reports", Icon: Flag, Panel: ReportsAdmin },
  { id: "alerts", label: "Alerts", Icon: Bell, Panel: AlertsAdmin },
  { id: "freshness", label: "Data freshness", Icon: CalendarClock, Panel: FreshnessAdmin },
] as const;

function FaresPanel() {
  return (
    <div className="space-y-4">
      <RouteFaresAdmin />
      <FaresAdmin />
    </div>
  );
}

export default function AdminPage() {
  const { user, userLoaded } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");

  if (!userLoaded) return <div className="p-8 text-muted">Loading…</div>;
  if (user?.role !== "admin") {
    return (
      <div className="mx-auto max-w-sm p-8 text-center" dir="ltr">
        <LogoMark size={48} />
        <p className="mt-4 font-semibold">Admins only</p>
        <Link href="/login" className="btn-primary mt-4">Sign in</Link>
      </div>
    );
  }

  const Panel = TABS.find((t) => t.id === tab)!.Panel;
  return (
    <div className="min-h-dvh bg-bg-soft" dir="ltr" lang="en">
      <header className="sticky top-0 z-[600] border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <LogoMark size={30} />
          <span className="font-bold">WASALNY Admin</span>
          <Link href="/" className="ms-auto text-sm text-primary">← Back to app</Link>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium ${tab === id ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`}
            >
              <Icon size={16} />{label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-4"><Panel /></main>
    </div>
  );
}
