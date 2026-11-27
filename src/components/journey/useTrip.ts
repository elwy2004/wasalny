"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Journey, LatLng } from "@/lib/routing/types";
import type { StopInfo } from "@/lib/client/storage";
import { advance, buildCheckpoints, describe, type TripStatus } from "@/lib/trip/progress";

const GEO_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 };
const ALERT_VIBRATION = [250, 120, 250, 120, 400];

export interface TripControls {
  active: boolean;
  status: TripStatus | null;
  position: LatLng | null;
  activeLeg: number | null;
  error: "denied" | "unavailable" | null;
  start: () => void;
  stop: () => void;
}

interface Messages {
  getOff: (stop: string) => string;
  arrived: string;
}

/**
 * Follows the rider along a journey with GPS. Alerts once per vehicle when the
 * next stop is the one to get off at, and once on arrival. Keeps the screen awake
 * while active where the browser allows it.
 */
export function useTrip(journey: Journey | null, stops: Record<string, StopInfo>, stopName: (id: string) => string, messages: Messages): TripControls {
  const checkpoints = useMemo(
    () => (journey ? buildCheckpoints(journey.legs, (id) => stops[id]) : []),
    [journey, stops],
  );
  const [active, setActive] = useState(false);
  const [next, setNext] = useState(0);
  const [position, setPosition] = useState<LatLng | null>(null);
  const [error, setError] = useState<TripControls["error"]>(null);
  const watchId = useRef<number | null>(null);
  const wakeLock = useRef<{ release: () => Promise<void> } | null>(null);
  const alerted = useRef<Set<string>>(new Set());

  const status = journey && active ? describe({ next }, checkpoints, journey.legs) : null;

  const notify = useCallback((key: string, body: string) => {
    if (alerted.current.has(key)) return;
    alerted.current.add(key);
    navigator.vibrate?.(ALERT_VIBRATION);
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification("WASALNY", { body, tag: key });
      } catch {
        // Some mobile browsers only allow notifications from a service worker; vibration still fired.
      }
    }
  }, []);

  // Fire alerts when the status crosses a threshold (side effects only, no state updates).
  useEffect(() => {
    if (!status) return;
    if (status.done) notify("arrived", messages.arrived);
    else if (status.getOffNext && status.target?.stopId) notify(`off-${status.activeLeg}`, messages.getOff(stopName(status.target.stopId)));
  }, [status, notify, messages, stopName]);

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    void wakeLock.current?.release().catch(() => undefined);
    wakeLock.current = null;
    setActive(false);
  }, []);

  const start = useCallback(() => {
    if (!navigator.geolocation) return setError("unavailable");
    setError(null);
    setNext(0);
    alerted.current = new Set();
    setActive(true);
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission().catch(() => undefined);
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((lock) => (wakeLock.current = lock)).catch(() => undefined);
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPosition(here);
        setNext((n) => advance({ next: n }, checkpoints, here).next);
      },
      (err) => {
        setError(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
        stop();
      },
      GEO_OPTIONS,
    );
  }, [checkpoints, stop]);

  useEffect(() => stop, [stop]);

  return { active, status, position, activeLeg: status && !status.done ? status.activeLeg : null, error, start, stop };
}
