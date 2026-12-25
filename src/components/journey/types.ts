import type { Journey } from "@/lib/routing/types";
import type { StopInfo } from "@/lib/client/storage";

export interface Alert {
  id: number;
  route_id: string | null;
  title_en: string;
  title_ar: string;
  body_en: string;
  body_ar: string;
}

export interface PlanResponse {
  journeys: Journey[];
  stops: Record<string, StopInfo>;
  alerts: Alert[];
  /** Set when the answer came from the metro data on the device, with the date it was saved. */
  offlineSince?: string;
}
