"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useMap } from "react-leaflet";
import "maplibre-gl/dist/maplibre-gl.css";

const STYLES = { light: "https://tiles.openfreemap.org/styles/liberty", dark: "https://tiles.openfreemap.org/styles/dark" };
const ATTRIBUTION = '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>';

function watchTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const isDark = (): boolean => document.documentElement.dataset.theme === "dark";

/** OpenFreeMap vector map drawn under our Leaflet lines and stops, matching the app's theme. */
export function BaseMap() {
  const map = useMap();
  const dark = useSyncExternalStore(watchTheme, isDark, () => false);

  useEffect(() => {
    let layer: { remove: () => unknown } | null = null;
    let cancelled = false;
    void (async () => {
      const [{ default: L }, maplibre] = await Promise.all([import("leaflet"), import("maplibre-gl"), import("@maplibre/maplibre-gl-leaflet")]);
      if (cancelled) return;
      if (maplibre.getRTLTextPluginStatus() === "unavailable") {
        // Joins and orders Arabic letters; loaded from our own files when the first Arabic label appears.
        void maplibre.setRTLTextPlugin(`${window.location.origin}/vendor/mapbox-gl-rtl-text.js`, true);
      }
      layer = L.maplibreGL({ style: dark ? STYLES.dark : STYLES.light, attributionControl: false }).addTo(map);
      map.attributionControl?.setPrefix(false).addAttribution(ATTRIBUTION);
    })().catch((err: unknown) => {
      // No WebGL or no connection: lines and stops still show on a plain background.
      console.warn("[wasalny] base map unavailable", err);
    });
    return () => {
      cancelled = true;
      layer?.remove();
    };
  }, [map, dark]);
  return null;
}
