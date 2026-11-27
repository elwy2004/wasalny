export type Mode = "metro" | "microbus" | "bus" | "brt" | "lrt" | "monorail" | "train";
export type Verification = "verified" | "community" | "estimated" | "unverified";
/** Confidence shown to users; "demo" outranks everything as a warning. */
export type Confidence = Verification | "demo";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Place extends LatLng {
  name: string;
  /** Set when the place is a network stop. */
  stopId?: string;
}

export interface NetStop extends LatLng {
  id: string;
  nameEn: string;
  nameAr: string;
  isDemo: boolean;
  wheelchair: "yes" | "no" | "limited" | "unknown";
}

export interface NetRoute {
  id: string;
  mode: Mode;
  ref: string | null;
  nameEn: string;
  nameAr: string;
  color: string;
  fareGroup: string;
  stops: readonly string[];
  speedKmh: number;
  waitMin: number;
  verification: Verification;
  isDemo: boolean;
  womenOnlyCar: boolean;
  operatingHours: string | null;
  /** Surveyed routes are stored per direction and may only be ridden forwards. */
  oneWay: boolean;
  vehicleEn: string | null;
  vehicleAr: string | null;
  /** Headway by time of day (minutes after midnight); used to set waitMin for a given departure. */
  headways?: readonly HeadwayWindow[];
}

export interface HeadwayWindow {
  start: number;
  end: number;
  headwayMin: number;
}

export interface FareBand {
  maxStops: number;
  fare: number;
}

export interface FareRule {
  group: string;
  type: "bands" | "flat";
  bands: readonly FareBand[];
  flatFare: number | null;
  verification: Verification;
  lastVerified: string | null;
  sourceUrl: string | null;
  isDemo: boolean;
}

export interface NetworkInput {
  stops: readonly NetStop[];
  routes: readonly NetRoute[];
  fares: readonly FareRule[];
}

export interface RouteVisit {
  routeId: string;
  index: number;
}

export interface WalkLink {
  to: string;
  meters: number;
}

export interface Network {
  stops: ReadonlyMap<string, NetStop>;
  routes: ReadonlyMap<string, NetRoute>;
  fares: ReadonlyMap<string, FareRule>;
  visitsByStop: ReadonlyMap<string, readonly RouteVisit[]>;
  walkLinks: ReadonlyMap<string, readonly WalkLink[]>;
}

export interface WalkLeg {
  kind: "walk";
  from: Place;
  to: Place;
  meters: number;
  minutes: number;
}

export interface RideLeg {
  kind: "ride";
  routeId: string;
  mode: Mode;
  ref: string | null;
  routeNameEn: string;
  routeNameAr: string;
  color: string;
  stopIds: readonly string[];
  /** Terminus in the direction of travel ("towards ..."). */
  towardsStopId: string;
  hops: number;
  meters: number;
  minutes: number;
  waitMin: number;
  /** Fare charged when boarding this leg; 0 when covered by an earlier ticket. */
  fare: number | null;
  fareNote: "ticket" | "included" | "unknown";
  /** How sure we are of this leg's fare (independent of the route data). */
  fareVerification: Verification | null;
  confidence: Confidence;
  womenOnlyCar: boolean;
  operatingHours: string | null;
  vehicleEn: string | null;
  vehicleAr: string | null;
}

export type Leg = WalkLeg | RideLeg;

/** closed: the line's published hours exclude the boarding time. lateNightUnknown: no hours known and it's late at night. */
export type ServiceWarning = "closed" | "lateNightUnknown";

export interface LegTiming {
  startMinute: number;
  /** When the vehicle is expected to leave (after the wait); null for walks. */
  boardMinute: number | null;
  endMinute: number;
  warning: ServiceWarning | null;
}

/** Clock times are minutes after midnight (Cairo time) and may run past 1440. */
export interface JourneyTiming {
  departMinute: number;
  arriveMinute: number;
  legs: readonly LegTiming[];
  warning: ServiceWarning | null;
}

export type Badge = "cheapest" | "fastest" | "fewestTransfers" | "leastWalking" | "recommended";

export interface Journey {
  id: string;
  legs: readonly Leg[];
  /** Sum of the fares we know; see fareComplete. */
  totalFare: number;
  /** False when at least one leg's fare is unknown, so the real total is higher. */
  fareComplete: boolean;
  totalMinutes: number;
  rideMinutes: number;
  waitMinutes: number;
  walkMeters: number;
  walkMinutes: number;
  transfers: number;
  modes: readonly Mode[];
  confidence: Confidence;
  convenience: "easy" | "moderate" | "hard";
  badges: readonly Badge[];
  fareLastVerified: string | null;
  /** Present when the request gave a departure time. */
  timing: JourneyTiming | null;
}

export interface PlanOptions {
  modes?: readonly Mode[];
  maxBudget?: number;
  womenCarOnly?: boolean;
  /** Max walk from origin/to destination to the first/last stop, metres. */
  maxAccessWalkM?: number;
  /** Departure time in minutes after midnight, Cairo time. Enables clock times and service warnings. */
  departMinute?: number;
  /** Latest arrival, minutes after midnight. Each option then departs as late as it can; overrides departMinute. */
  arriveByMinute?: number;
}
