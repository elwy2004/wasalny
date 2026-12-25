"use client";

import type { DictKey, Locale } from "@/lib/i18n/dict";
import { LEGAL_UPDATED, type LegalSection } from "@/lib/legal";
import { AppShell } from "./AppShell";
import { useApp } from "./providers";

export function LegalPage({ titleKey, content }: { titleKey: DictKey; content: Record<Locale, LegalSection[]> }) {
  const { t, locale } = useApp();
  return (
    <AppShell title={t(titleKey)} back>
      <article className="space-y-6 p-5">
        <p className="text-xs text-muted">{t("lastUpdated")}: <span dir="ltr">{LEGAL_UPDATED}</span></p>
        {content[locale].map((s) => (
          <section key={s.title}>
            <h2 className="font-bold">{s.title}</h2>
            {s.body.map((p) => <p key={p} className="mt-1.5 text-sm leading-relaxed text-muted">{p}</p>)}
          </section>
        ))}
      </article>
    </AppShell>
  );
}
