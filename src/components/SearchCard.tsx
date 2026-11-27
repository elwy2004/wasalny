"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, Search } from "lucide-react";
import type { Place } from "@/lib/routing/types";
import { addRecent } from "@/lib/client/storage";
import { planUrl } from "@/lib/client/place-url";
import { PlaceInput } from "./PlaceInput";
import { useApp } from "./providers";

interface SearchCardProps {
  initialFrom?: Place | null;
  initialTo?: Place | null;
  compact?: boolean;
  extraParams?: Record<string, string>;
}

export function SearchCard({ initialFrom = null, initialTo = null, compact, extraParams }: SearchCardProps) {
  const { t } = useApp();
  const router = useRouter();
  const [from, setFrom] = useState<Place | null>(initialFrom);
  const [to, setTo] = useState<Place | null>(initialTo);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const submit = () => {
    if (!from || !to) return;
    addRecent({ from, to });
    router.push(planUrl(from, to, extraParams));
  };

  return (
    <form
      className="card relative"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="relative">
        <PlaceInput label={t("from")} placeholder={t("fromPlaceholder")} value={from} onChange={setFrom} dotColor="#1769AA" allowMyLocation />
        <div className="mx-3 border-t border-dashed border-line" />
        <PlaceInput label={t("to")} placeholder={t("toPlaceholder")} value={to} onChange={setTo} dotColor="#FF9F43" />
        <button
          type="button"
          onClick={swap}
          aria-label={t("swap")}
          className="absolute end-12 top-1/2 z-10 -translate-y-1/2 rounded-full border border-line bg-surface p-2 text-primary shadow-sm transition hover:rotate-180"
        >
          <ArrowUpDown size={16} />
        </button>
      </div>
      {!compact && (
        <div className="p-3 pt-1">
          <button type="submit" disabled={!from || !to} className="btn-primary w-full">
            <Search size={18} />
            {t("searchRoutes")}
          </button>
        </div>
      )}
      {compact && (
        <div className="flex justify-end px-3 pb-3">
          <button type="submit" disabled={!from || !to} className="btn-primary px-3 py-2 text-sm">
            <Search size={16} />
            {t("searchRoutes")}
          </button>
        </div>
      )}
    </form>
  );
}
