"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/providers";
import { formatJourneyFare, formatMinutes } from "@/lib/client/format";
import { useMounted } from "@/lib/client/hooks";
import { getOffline, removeOffline, setCurrentJourney, type SavedJourney } from "@/lib/client/storage";

export default function SavedPage() {
  const { t, locale } = useApp();
  const router = useRouter();
  const mounted = useMounted();
  // Bumped after a delete so render re-reads storage.
  const [, setVersion] = useState(0);
  const items = mounted ? getOffline() : [];
  const online = mounted ? navigator.onLine : true;

  const open = (s: SavedJourney) => {
    setCurrentJourney(s);
    router.push("/journey");
  };

  return (
    <AppShell title={t("offlineRoutes")} back>
      <div className="space-y-3 p-4">
        {!online && <p className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><CloudOff size={16} />{t("offline")}</p>}
        {items.length === 0 && <p className="text-sm text-muted">{t("noRecent")}</p>}
        <ul className="space-y-2.5">
          {items.map((s) => (
            <li key={s.key} className="card flex items-center gap-3 p-3">
              <button onClick={() => open(s)} className="min-w-0 flex-1 text-start">
                <p className="truncate text-sm font-semibold">{s.from.name} → {s.to.name}</p>
                <p className="text-xs text-muted">{formatMinutes(s.journey.totalMinutes, locale)} · {formatJourneyFare(s.journey.totalFare, s.journey.fareComplete, locale, { partial: t("partialFare"), unknown: t("fareUnknown") })}</p>
              </button>
              <button aria-label={t("delete")} onClick={() => { removeOffline(s.key); setVersion((v) => v + 1); }} className="p-1 text-muted hover:text-rose-600"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
