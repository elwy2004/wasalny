"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";

export interface MapLine {
  id: string;
  points: [number, number][];
  color: string;
  dashed?: boolean;
  weight?: number;
}

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label?: string;
  radius?: number;
  filled?: boolean;
  onClick?: () => void;
}

export interface LeafletMapProps {
  lines?: MapLine[];
  markers?: MapMarker[];
  center?: [number, number];
  zoom?: number;
  className?: string;
  /** Called with the clicked coordinates when the map background is clicked. */
  onMapClick?: (lat: number, lng: number) => void;
  /** Keep the view where the user left it instead of fitting to content. */
  noAutoFit?: boolean;
}

function ClickHandler({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onClick(e.latlng.lat, e.latlng.lng) });
  return null;
}

const CAIRO: [number, number] = [30.0444, 31.2357];
const FIT_PADDING: [number, number] = [28, 28];
const SINGLE_POINT_ZOOM = 15;
const FIT_RETRIES = 20;
const FIT_RETRY_MS = 50;

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(",")).join(";");
  useEffect(() => {
    if (points.length === 0) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const fit = () => {
      // Leaflet may have measured the container before layout finished; a 0×0 map would fit at max zoom.
      map.invalidateSize();
      if (map.getSize().x === 0 && attempts < FIT_RETRIES) {
        attempts += 1;
        timer = setTimeout(fit, FIT_RETRY_MS);
        return;
      }
      if (points.length === 1) map.setView(points[0], SINGLE_POINT_ZOOM);
      else map.fitBounds(points as LatLngBoundsExpression, { padding: FIT_PADDING });
    };
    // One tick later the dynamic import's skeleton has been replaced and the container has its size.
    timer = setTimeout(fit, 0);
    return () => clearTimeout(timer);
    // points is re-derived every render; key captures its content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

export default function LeafletMap({ lines = [], markers = [], center, zoom = 13, className, onMapClick, noAutoFit }: LeafletMapProps) {
  const all = [...lines.flatMap((l) => l.points), ...markers.map((m) => [m.lat, m.lng] as [number, number])];
  return (
    <MapContainer center={center ?? CAIRO} zoom={zoom} className={className} scrollWheelZoom={Boolean(onMapClick)} preferCanvas>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {lines.map((l) => (
        <Polyline
          key={l.id}
          positions={l.points}
          pathOptions={{ color: l.color, weight: l.weight ?? 6, opacity: 0.9, dashArray: l.dashed ? "4 8" : undefined, lineCap: "round" }}
        />
      ))}
      {markers.map((m) => (
        <CircleMarker
          key={m.id}
          center={[m.lat, m.lng]}
          radius={m.radius ?? 6}
          pathOptions={{ color: m.color, weight: 2.5, fillColor: m.filled ? m.color : "#fff", fillOpacity: 1 }}
          bubblingMouseEvents={!m.onClick}
          eventHandlers={m.onClick ? { click: m.onClick } : undefined}
        >
          {m.label && <Tooltip direction="top" offset={[0, -6]}>{m.label}</Tooltip>}
        </CircleMarker>
      ))}
      {onMapClick && <ClickHandler onClick={onMapClick} />}
      {noAutoFit ? null : center ? <Recenter center={center} /> : <FitBounds points={all} />}
    </MapContainer>
  );
}
