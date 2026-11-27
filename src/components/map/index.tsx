"use client";

import dynamic from "next/dynamic";

/** Leaflet touches window on import, so it only loads in the browser. */
export const Map = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-slate-200" />,
});
export type { MapLine, MapMarker } from "./LeafletMap";
