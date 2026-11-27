import { haversineM } from "@/lib/routing/geo";
import type { LatLng, Leg } from "@/lib/routing/types";

/** A point the rider passes, in order: each stop after boarding, and the end of each walk. */
export interface Checkpoint extends LatLng {
  legIndex: number;
  stopId: string | null;
  /** The stop where the rider gets off this vehicle. */
  isAlight: boolean;
}

export interface TripProgress {
  /** Index of the next checkpoint not yet reached; equals checkpoints.length when done. */
  next: number;
}

/** Within this distance a checkpoint counts as reached (GPS on a moving bus is rough). */
export const REACH_RADIUS_M = 150;
/** How far ahead we look, so a missed GPS fix doesn't strand the tracker. */
const LOOKAHEAD = 8;

export function buildCheckpoints(legs: readonly Leg[], stopCoords: (id: string) => LatLng | undefined): Checkpoint[] {
  return legs.flatMap((leg, legIndex): Checkpoint[] => {
    if (leg.kind === "walk") return [{ legIndex, lat: leg.to.lat, lng: leg.to.lng, stopId: leg.to.stopId ?? null, isAlight: false }];
    return leg.stopIds.slice(1).flatMap((stopId, i, rest) => {
      const c = stopCoords(stopId);
      return c ? [{ legIndex, lat: c.lat, lng: c.lng, stopId, isAlight: i === rest.length - 1 }] : [];
    });
  });
}

/** Moves past the furthest checkpoint (within the lookahead window) the rider is now close to. */
export function advance(progress: TripProgress, checkpoints: readonly Checkpoint[], position: LatLng): TripProgress {
  const end = Math.min(checkpoints.length, progress.next + LOOKAHEAD);
  let reached = -1;
  for (let i = progress.next; i < end; i += 1) {
    if (haversineM(position, checkpoints[i]) <= REACH_RADIUS_M) reached = i;
  }
  return reached >= 0 ? { next: reached + 1 } : progress;
}

export interface TripStatus {
  done: boolean;
  activeLeg: number;
  /** Stops left on the current vehicle, including the one to get off at; 0 when walking. */
  stopsLeft: number;
  /** The next checkpoint is where the rider must get off. */
  getOffNext: boolean;
  target: Checkpoint | null;
}

export function describe(progress: TripProgress, checkpoints: readonly Checkpoint[], legs: readonly Leg[]): TripStatus {
  const target = checkpoints[progress.next] ?? null;
  if (!target) return { done: true, activeLeg: legs.length - 1, stopsLeft: 0, getOffNext: false, target: null };
  const leg = legs[target.legIndex];
  const stopsLeft = leg.kind === "ride" ? checkpoints.slice(progress.next).filter((c) => c.legIndex === target.legIndex).length : 0;
  return { done: false, activeLeg: target.legIndex, stopsLeft, getOffNext: leg.kind === "ride" && target.isAlight, target };
}
