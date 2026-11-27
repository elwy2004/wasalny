"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Crosshair, Landmark, MapPin, TrainFront, X } from "lucide-react";
import { api } from "@/lib/client/api";
import type { Place } from "@/lib/routing/types";
import { useApp } from "./providers";

interface PlaceResult {
  id: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  kind: "place" | "station" | "osm";
}

interface PlaceInputProps {
  label: string;
  placeholder: string;
  value: Place | null;
  onChange: (p: Place | null) => void;
  dotColor: string;
  allowMyLocation?: boolean;
}

const DEBOUNCE_MS = 250;
const MIN_QUERY = 2;
const GEO_TIMEOUT_MS = 10_000;
const KIND_ICON = { place: Landmark, station: TrainFront, osm: MapPin };

export function PlaceInput({ label, placeholder, value, onChange, dotColor, allowMyLocation }: PlaceInputProps) {
  const { t, pick } = useApp();
  const id = useId();
  const [text, setText] = useState(value?.name ?? "");
  const [shownValue, setShownValue] = useState(value);
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"" | "locating" | "denied">("");
  const typed = useRef(false);

  // Mirror a new value chosen elsewhere (swap, geolocation) into the text box.
  if (value !== shownValue) {
    setShownValue(value);
    if (value) setText(value.name);
  }

  const query = text.trim();
  const visibleResults = query.length >= MIN_QUERY ? results : [];

  useEffect(() => {
    if (!typed.current) return;
    const q = query;
    if (q.length < MIN_QUERY) return;
    const timer = setTimeout(async () => {
      const res = await api<PlaceResult[]>(`/api/places?q=${encodeURIComponent(q)}`);
      setResults(res.data ?? []);
      setOpen(true);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const choose = (r: PlaceResult) => {
    typed.current = false;
    onChange({ lat: r.lat, lng: r.lng, name: pick(r.nameEn, r.nameAr) });
    setOpen(false);
  };

  const locate = () => {
    if (!navigator.geolocation) return setStatus("denied");
    setStatus("locating");
    setOpen(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStatus("");
        typed.current = false;
        onChange({ lat: pos.coords.latitude, lng: pos.coords.longitude, name: t("myLocation") });
      },
      () => setStatus("denied"),
      { enableHighAccuracy: true, timeout: GEO_TIMEOUT_MS },
    );
  };

  const clear = () => {
    setText("");
    setResults([]);
    onChange(null);
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className="flex items-center gap-3 px-3">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: dotColor, boxShadow: `0 0 0 4px ${dotColor}33` }} />
        <input
          id={id}
          value={text}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => visibleResults.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            typed.current = true;
            setText(e.target.value);
            if (value) onChange(null);
          }}
          className="min-w-0 flex-1 bg-transparent py-3.5 text-[15px] outline-none placeholder:text-muted"
        />
        {text && (
          <button type="button" aria-label={t("close")} onClick={clear} className="p-1 text-muted">
            <X size={16} />
          </button>
        )}
        {allowMyLocation && (
          <button type="button" aria-label={t("myLocation")} title={t("myLocation")} onClick={locate} className="rounded-full p-1.5 text-primary hover:bg-primary/10">
            <Crosshair size={18} />
          </button>
        )}
      </div>
      {status && <p className="px-9 pb-2 text-xs text-muted">{status === "locating" ? t("locating") : t("locationDenied")}</p>}
      {open && visibleResults.length > 0 && (
        <ul role="listbox" className="absolute inset-x-0 top-full z-[700] mt-1 max-h-72 overflow-auto rounded-xl border border-line bg-surface py-1 shadow-lg">
          {visibleResults.map((r) => {
            const Icon = KIND_ICON[r.kind];
            return (
              <li key={r.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(r)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-start hover:bg-bg-soft"
                >
                  <Icon size={16} className="shrink-0 text-muted" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{pick(r.nameEn, r.nameAr)}</span>
                    <span className="block truncate text-xs text-muted">{pick(r.nameAr, r.nameEn)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
