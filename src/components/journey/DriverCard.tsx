"use client";

import { X } from "lucide-react";
import type { RideLeg } from "@/lib/routing/types";
import type { StopInfo } from "@/lib/client/storage";
import { useApp } from "../providers";

/** Full-screen Arabic text to hold up to a driver, for riders who can't say the stop's name. */
export function DriverCard({ leg, stops, onClose }: { leg: RideLeg; stops: Record<string, StopInfo>; onClose: () => void }) {
  const { t, locale } = useApp();
  const off = stops[leg.stopIds[leg.stopIds.length - 1]];
  const towards = stops[leg.towardsStopId];
  if (!off) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={t("showDriver")} className="safe-top fixed inset-0 z-[1000] flex flex-col bg-white text-black">
      <button onClick={onClose} autoFocus aria-label={t("close")} className="m-3 self-end rounded-full bg-black/10 p-3"><X size={24} /></button>
      <div dir="rtl" lang="ar" className="flex flex-1 flex-col justify-center gap-10 px-6 pb-16 text-center">
        {towards && (
          <div>
            <p className="text-2xl">حضرتك رايح</p>
            <p className="mt-2 text-4xl font-bold leading-tight">{towards.nameAr}؟</p>
          </div>
        )}
        <div>
          <p className="text-2xl">لو سمحت نزّلني عند</p>
          <p className="mt-2 text-5xl font-bold leading-tight text-[#1769AA]">{off.nameAr}</p>
        </div>
      </div>
      {locale === "en" && (
        <p dir="ltr" className="border-t border-black/10 px-6 py-5 text-center text-sm text-black/70">
          “Are you going to {towards?.nameEn}? Please drop me off at {off.nameEn}.”
        </p>
      )}
    </div>
  );
}
