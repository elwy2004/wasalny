"use client";

import { useState } from "react";
import { BellRing, CloudOff, Route } from "lucide-react";
import { isApp } from "@/lib/client/native";
import { useMounted } from "@/lib/client/hooks";
import { LogoMark } from "./Logo";
import { useApp } from "./providers";

const KEY = "wasalny:onboarded";

function alreadySeen(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
}

/** First launch of the store app: pick a language, see what it does, and what the data is. */
export function Onboarding() {
  const { t, locale, setLocale } = useApp();
  const mounted = useMounted();
  const [closed, setClosed] = useState(false);
  if (!mounted || !isApp() || closed || alreadySeen()) return null;

  const finish = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      // Shown again next launch; harmless.
    }
    setClosed(true);
  };
  const points = [
    { Icon: Route, title: t("obPlan"), body: t("obPlanBody") },
    { Icon: BellRing, title: t("obTrip"), body: t("obTripBody") },
    { Icon: CloudOff, title: t("obOffline"), body: t("obOfflineBody") },
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label="WASALNY" className="safe-top fixed inset-0 z-[950] flex flex-col overflow-y-auto bg-surface px-6 pb-8">
      <div className="mt-8 flex items-center justify-between">
        <LogoMark size={52} />
        <div className="flex rounded-full bg-bg-soft p-1 text-sm font-semibold">
          {(["ar", "en"] as const).map((l) => (
            <button key={l} onClick={() => setLocale(l)} aria-pressed={locale === l} className={`rounded-full px-4 py-1.5 ${locale === l ? "bg-primary text-white" : "text-muted"}`}>
              {l === "ar" ? "العربية" : "English"}
            </button>
          ))}
        </div>
      </div>
      <h2 className="mt-8 text-3xl font-bold leading-tight">{t("tagline")}</h2>
      <ul className="mt-8 flex-1 space-y-6">
        {points.map(({ Icon, title, body }) => (
          <li key={title} className="flex gap-4">
            <Icon size={26} className="mt-0.5 shrink-0 text-accent" />
            <div>
              <p className="font-bold">{title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-xs leading-relaxed text-muted">{t("independent")}</p>
      <button onClick={finish} className="btn-primary mt-4 w-full">{t("obStart")}</button>
    </div>
  );
}
