"use client";

import { BadgeCheck, CircleAlert, FlaskConical, Users, Calculator } from "lucide-react";
import type { Confidence } from "@/lib/routing/types";
import { useApp } from "./providers";

const STYLE: Record<Confidence, { cls: string; Icon: typeof BadgeCheck }> = {
  verified: { cls: "bg-emerald-50 text-emerald-700", Icon: BadgeCheck },
  community: { cls: "bg-sky-50 text-sky-700", Icon: Users },
  estimated: { cls: "bg-amber-50 text-amber-700", Icon: Calculator },
  unverified: { cls: "bg-slate-100 text-slate-600", Icon: CircleAlert },
  demo: { cls: "bg-orange-100 text-orange-800", Icon: FlaskConical },
};

export function ConfidenceChip({ level }: { level: Confidence }) {
  const { t } = useApp();
  const { cls, Icon } = STYLE[level];
  return (
    <span className={`chip ${cls}`}>
      <Icon size={12} aria-hidden />
      {t(level)}
    </span>
  );
}
