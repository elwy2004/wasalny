"use client";

import Link from "next/link";
import { Flag, Mail, Phone } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/providers";
import type { DictKey } from "@/lib/i18n/dict";

const EMERGENCY: { key: DictKey; number: string }[] = [
  { key: "sosPolice", number: "122" },
  { key: "sosAmbulance", number: "123" },
  { key: "sosFire", number: "180" },
  { key: "sosTourist", number: "126" },
];
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

export default function HelpPage() {
  const { t } = useApp();
  return (
    <AppShell title={t("help")} back>
      <div className="space-y-7 p-4">
        <section>
          <h2 className="mb-2 font-bold">{t("emergency")}</h2>
          <ul className="card divide-y divide-line">
            {EMERGENCY.map(({ key, number }) => (
              <li key={number}>
                <a href={`tel:${number}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-bg-soft">
                  <Phone size={18} className="text-rose-600" />
                  <span className="flex-1 font-medium">{t(key)}</span>
                  <span className="text-xl font-bold tabular-nums" dir="ltr">{number}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-muted">{t("emergencyNote")}</p>
        </section>
        <section>
          <h2 className="mb-2 font-bold">{t("contactUs")}</h2>
          <div className="card divide-y divide-line">
            <Link href="/report" className="flex items-center gap-3 px-4 py-3.5 text-sm font-medium hover:bg-bg-soft"><Flag size={18} className="text-primary" />{t("reportProblem")}</Link>
            {SUPPORT_EMAIL && (
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-3 px-4 py-3.5 text-sm font-medium hover:bg-bg-soft"><Mail size={18} className="text-primary" /><span dir="ltr">{SUPPORT_EMAIL}</span></a>
            )}
          </div>
        </section>
        <p className="text-xs leading-relaxed text-muted">{t("independent")}</p>
      </div>
    </AppShell>
  );
}
