/** Shared by the live-report API and the UI. */
export const LIVE_KINDS = ["crowded", "delayed", "not_running", "ok"] as const;
export type LiveKind = (typeof LIVE_KINDS)[number];

/** Rider reports stay visible for this long, then stop being counted. */
export const LIVE_WINDOW_MIN = 120;

export interface LiveStatus {
  routeId: string;
  kind: LiveKind;
  count: number;
  minutesAgo: number;
}
