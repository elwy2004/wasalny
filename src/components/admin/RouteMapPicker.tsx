"use client";

import { useMemo, useState } from "react";
import { MapPin, Undo2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { Map, type MapMarker } from "../map";

export interface PickerStation {
  id: string;
  name_en: string;
  name_ar: string;
  kind: string;
  lat: number;
  lng: number;
}

interface PickerProps {
  stations: PickerStation[];
  stops: string[];
  color: string;
  onStopsChange: (stops: string[]) => void;
  onStationCreated: (s: PickerStation) => void;
  dataSource: string;
}

interface Pending {
  lat: number;
  lng: number;
}

const ROUTE_STOP_RADIUS = 7;
const OTHER_STOP_RADIUS = 3.5;

/**
 * Build a route by clicking on the map: click a stop to append it, click empty
 * map to create a new stop there (it is appended once saved).
 */
export function RouteMapPicker({ stations, stops, color, onStopsChange, onStationCreated, dataSource }: PickerProps) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [names, setNames] = useState({ en: "", ar: "" });
  const [error, setError] = useState<string | null>(null);
  const byId = useMemo(() => new globalThis.Map(stations.map((s) => [s.id, s])), [stations]);
  const inRoute = new Set(stops);

  const routePoints = stops.map((id) => byId.get(id)).filter((s): s is PickerStation => Boolean(s));
  const markers: MapMarker[] = [
    ...stations
      .filter((s) => !inRoute.has(s.id))
      .map((s) => ({
        id: s.id, lat: s.lat, lng: s.lng, radius: OTHER_STOP_RADIUS,
        color: s.kind === "station" ? "#1769AA" : "#7A869A", label: s.name_en,
        onClick: () => onStopsChange([...stops, s.id]),
      })),
    ...routePoints.map((s, i) => ({
      id: `r-${s.id}`, lat: s.lat, lng: s.lng, radius: ROUTE_STOP_RADIUS, color, filled: i === 0 || i === routePoints.length - 1,
      label: `${i + 1}. ${s.name_en}`,
    })),
    ...(pending ? [{ id: "pending", lat: pending.lat, lng: pending.lng, radius: 8, color: "#FF9F43", filled: true }] : []),
  ];

  const createStop = async () => {
    if (!pending) return;
    setError(null);
    const res = await api<PickerStation & { nameEn: string; nameAr: string }>("/api/admin/stations", {
      method: "POST",
      json: {
        nameEn: names.en, nameAr: names.ar || names.en, kind: "stop", lat: pending.lat, lng: pending.lng,
        wheelchair: "unknown", verification: "community", dataSource: dataSource || "Added by admin on the map", isDemo: false,
      },
    });
    if (!res.success || !res.data) return setError(res.error ?? "Could not create stop");
    const created: PickerStation = { id: res.data.id, name_en: res.data.nameEn, name_ar: res.data.nameAr, kind: "stop", lat: res.data.lat, lng: res.data.lng };
    onStationCreated(created);
    onStopsChange([...stops, created.id]);
    setPending(null);
    setNames({ en: "", ar: "" });
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">
        Click stops in riding order to add them. Click anywhere else on the map to create a new stop there. Scroll to zoom.
      </p>
      <div className="relative h-96 overflow-hidden rounded-xl ring-1 ring-line">
        <Map
          className="h-full w-full"
          markers={markers}
          lines={routePoints.length > 1 ? [{ id: "route", points: routePoints.map((s) => [s.lat, s.lng]), color }] : []}
          onMapClick={(lat, lng) => setPending({ lat, lng })}
          // Fixed initial view; refitting on every click would jump the map around.
          center={routePoints[0] ? [routePoints[0].lat, routePoints[0].lng] : undefined}
          zoom={routePoints[0] ? 14 : 12}
          noAutoFit
        />
        {stops.length > 0 && (
          <button type="button" onClick={() => onStopsChange(stops.slice(0, -1))} className="absolute end-3 top-3 z-[500] btn-ghost shadow">
            <Undo2 size={14} />Undo last stop
          </button>
        )}
      </div>
      {pending && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl bg-orange-50 p-3 ring-1 ring-orange-200">
          <MapPin size={16} className="mb-2.5 text-accent" />
          <label className="flex-1 text-xs font-medium">New stop name (English)
            <input autoFocus className="input mt-1 py-1.5" value={names.en} onChange={(e) => setNames((n) => ({ ...n, en: e.target.value }))} />
          </label>
          <label className="flex-1 text-xs font-medium">Arabic name
            <input dir="rtl" className="input mt-1 py-1.5" value={names.ar} onChange={(e) => setNames((n) => ({ ...n, ar: e.target.value }))} />
          </label>
          <button type="button" className="btn-primary px-3 py-2 text-sm" disabled={names.en.trim().length < 2} onClick={createStop}>Add stop</button>
          <button type="button" className="btn-ghost" onClick={() => setPending(null)}>Cancel</button>
          {error && <p role="alert" className="w-full text-sm text-rose-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
