"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ModeIcon } from "@/components/ModeIcon";
import { useApp } from "@/components/providers";
import type { Mode } from "@/lib/routing/types";

const CATEGORIES: { mode: Mode; en: string; ar: string; live: boolean }[] = [
  { mode: "metro", en: "3 lines · 84 stations · official fares", ar: "3 خطوط · 84 محطة · أسعار رسمية", live: true },
  { mode: "microbus", en: "Microbus & tomnaya routes (2019–2023 survey)", ar: "خطوط الميكروباص والتمناية (مسح ٢٠١٩–٢٠٢٣)", live: true },
  { mode: "bus", en: "CTA, Mwasalat Misr & minibus routes (2019–2023 survey)", ar: "خطوط الهيئة ومواصلات مصر والميني باص (مسح ٢٠١٩–٢٠٢٣)", live: true },
  { mode: "monorail", en: "East Nile line · 22 stations · official fares", ar: "خط شرق النيل · ٢٢ محطة · أسعار رسمية", live: true },
  { mode: "lrt", en: "Light rail to 10th of Ramadan", ar: "القطار الخفيف إلى العاشر من رمضان", live: false },
  { mode: "brt", en: "Ring Road bus rapid transit", ar: "الأتوبيس الترددي على الدائري", live: false },
  { mode: "train", en: "Egyptian National Railways", ar: "السكك الحديدية المصرية", live: false },
];

export default function ExplorePage() {
  const { t, pick } = useApp();
  return (
    <AppShell title={t("explore")}>
      <div className="p-4">
        <h2 className="mb-4 text-2xl font-bold">{t("exploreTitle")}</h2>
        <ul className="grid grid-cols-2 gap-3">
          {CATEGORIES.map((c, i) => (
            <li key={c.mode} className={i === 0 ? "col-span-2" : ""}>
              <Link
                href={`/explore/${c.mode}`}
                className={`card flex h-full gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-md ${i === 0 ? "items-center bg-gradient-to-br from-primary to-[#0f4f82] text-white" : "flex-col"}`}
              >
                <ModeIcon mode={c.mode} size={i === 0 ? 30 : 22} boxed color={i === 0 ? "#fff" : undefined} />
                <span>
                  <span className="block font-bold">{t(c.mode)}</span>
                  <span className={`block text-xs ${i === 0 ? "text-white/80" : "text-muted"}`}>{pick(c.en, c.ar)}</span>
                  {!c.live && <span className="mt-1 block text-[11px] font-medium text-amber-700">{t("notRoutable")}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
