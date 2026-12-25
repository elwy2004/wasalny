"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Journey, LatLng } from "@/lib/routing/types";
import { alertRider, askToNotify, keepAwake, watchPosition } from "@/lib/client/native";
import type { StopInfo } from "@/lib/client/storage";
import { advance, buildCheckpoints, describe, type TripStatus } from "@/lib/trip/progress";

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
  // Undo functions for the running trip (GPS watch, screen lock), set as each one starts.
  const running = useRef<{ stopped: boolean; undo: (() => void)[] } | null>(null);
  const alerted = useRef<Set<string>>(new Set());

  const status = journey && active ? describe({ next }, checkpoints, journey.legs) : null;

  const notify = useCallback((key: string, body: string) => {
    if (alerted.current.has(key)) return;
    alerted.current.add(key);
    void alertRider(key, body);
  }, []);

  // Fire alerts when the status crosses a threshold (side effects only, no state updates).
  useEffect(() => {
    if (!status) return;
    if (status.done) notify("arrived", messages.arrived);
    else if (status.getOffNext && status.target?.stopId) notify(`off-${status.activeLeg}`, messages.getOff(stopName(status.target.stopId)));
  }, [status, notify, messages, stopName]);

  const stop = useCallback(() => {
    if (running.current) {
      running.current.stopped = true;
      running.current.undo.forEach((undo) => undo());
      running.current = null;
    }
    setActive(false);
  }, []);

  const start = useCallback(() => {
    const trip = { stopped: false, undo: [] as (() => void)[] };
    running.current = trip;
    // Both start asynchronously; if the rider stops first, undo straight away.
    const track = (undo: () => void) => (trip.stopped ? undo() : void trip.undo.push(undo));
    setError(null);
    setNext(0);
    alerted.current = new Set();
    setActive(true);
    void askToNotify();
    void keepAwake().then(track);
    void watchPosition(
      (here) => {
        setPosition(here);
        setNext((n) => advance({ next: n }, checkpoints, here).next);
      },
      (err) => {
        setError(err);
        // A lost signal (tunnels) comes back by itself; only a refusal ends the trip.
        if (err === "denied") stop();
      },
    ).then(track);
  }, [checkpoints, stop]);

  useEffect(() => stop, [stop]);

  return { active, status, position, activeLeg: status && !status.done ? status.activeLeg : null, error, start, stop };
}
