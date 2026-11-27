"use client";

import Link from "next/link";
import { Landmark, TrainFront } from "lucide-react";
import { useApiData } from "@/lib/client/hooks";
import { planUrl } from "@/lib/client/place-url";
import { useApp } from "./providers";

interface PopularPlace { id: number; name_en: string; name_ar: string; lat: number; lng: number; category: "landmark" | "hub" }

// Placeholder origin: the results page replaces it with the device position (locate=1).
const ORIGIN_PLACEHOLDER = { lat: 30.0444, lng: 31.2357 };

export function PopularPlaces() {
  const { t, pick } = useApp();
  const places = useApiData<PopularPlace[]>("/api/places/popular").data ?? [];
  if (places.length === 0) return null;
  return (
    <section className="mt-6" aria-labelledby="popular-heading">
      <div className="mb-2.5 flex items-baseline justify-between px-4">
        <h3 id="popular-heading" className="text-sm font-semibold text-muted">{t("popular")}</h3>
        <span className="text-xs text-muted">{t("popularHint")}</span>
      </div>
      <ul className="flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {places.map((p) => {
          const Icon = p.category === "hub" ? TrainFront : Landmark;
          const href = planUrl({ ...ORIGIN_PLACEHOLDER, name: t("myLocation") }, { lat: p.lat, lng: p.lng, name: pick(p.name_en, p.name_ar) }).replace("/plan?", "/plan?locate=1&");
          return (
            <li key={p.id} className="shrink-0">
              <Link href={href} className="card flex items-center gap-2 px-3 py-2 text-sm font-medium transition hover:-translate-y-0.5 hover:shadow-md">
                <Icon size={16} className="text-accent" />
                {pick(p.name_en, p.name_ar)}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
