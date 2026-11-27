"use client";

import { AlertTriangle } from "lucide-react";
import { useApiData } from "@/lib/client/hooks";
import type { SavedJourney } from "@/lib/client/storage";
import { useApp } from "./providers";

interface AlertRow { id: number; route_id: string | null; title_en: string; title_ar: string; body_en: string; body_ar: string }
interface Favorite { id: number; journey: Pick<SavedJourney, "journey"> | null }

/** Active service alerts; those touching a line in the rider's saved routes are flagged and listed first. */
export function AlertsPanel() {
  const { t, pick, user } = useApp();
  const alerts = useApiData<AlertRow[]>("/api/alerts").data ?? [];
  const favorites = useApiData<Favorite[]>(user?.notifyDisruptions ? "/api/me/favorites" : null).data ?? [];
  if (alerts.length === 0) return null;

  const myRoutes = new Set(
    favorites.flatMap((f) => f.journey?.journey?.legs.flatMap((l) => (l.kind === "ride" ? [l.routeId] : [])) ?? []),
  );
  const mine = (a: AlertRow) => Boolean(a.route_id && myRoutes.has(a.route_id));
  const ordered = [...alerts].sort((a, b) => Number(mine(b)) - Number(mine(a)));

  return (
    <section className="mt-6 px-4" aria-labelledby="alerts-heading">
      <h3 id="alerts-heading" className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-rose-700">
        <AlertTriangle size={14} />{t("alerts")}
      </h3>
      <ul className="space-y-2">
        {ordered.map((a) => (
          <li key={a.id} className={`rounded-xl p-3 text-sm ring-1 ${mine(a) ? "bg-rose-50 ring-rose-300" : "bg-surface ring-line"}`}>
            <p className="font-semibold">{pick(a.title_en, a.title_ar)}</p>
            {pick(a.body_en, a.body_ar) && <p className="mt-0.5 text-xs text-muted">{pick(a.body_en, a.body_ar)}</p>}
            {mine(a) && <p className="mt-1 text-xs font-semibold text-rose-700">{t("alertsAffectYou")}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
