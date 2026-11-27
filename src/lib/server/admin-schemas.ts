import { z } from "zod";

export const verification = z.enum(["verified", "community", "estimated", "unverified"]);

export const fareRule = z.discriminatedUnion("type", [
  z.object({ type: z.literal("flat"), fare: z.number().nonnegative().max(10_000) }),
  z.object({
    type: z.literal("bands"),
    bands: z.array(z.object({ maxStops: z.number().int().positive(), fare: z.number().nonnegative() })).min(1).max(12),
  }),
]);

export const routeInput = z.object({
  id: z.string().trim().regex(/^[A-Za-z0-9-]{2,40}$/, "letters, digits and dashes only").optional(),
  type: z.enum(["metro", "microbus", "bus", "brt", "lrt", "monorail", "train"]),
  ref: z.string().trim().max(20).nullable().optional(),
  nameEn: z.string().trim().min(2).max(160),
  nameAr: z.string().trim().min(2).max(160),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  fareGroup: z.string().trim().max(40).nullable().optional(),
  operatingHours: z.string().trim().max(120).nullable().optional(),
  verification,
  dataSource: z.string().trim().min(2).max(300),
  isDemo: z.boolean().default(false),
  womenOnlyCar: z.boolean().default(false),
  active: z.boolean().default(true),
  oneWay: z.boolean().default(false),
  stops: z.array(z.string().min(1)).min(2).max(120),
  fare: fareRule.nullable().optional(),
});
export type RouteInput = z.infer<typeof routeInput>;

export const stationInput = z.object({
  nameEn: z.string().trim().min(2).max(160),
  nameAr: z.string().trim().min(2).max(160),
  kind: z.enum(["station", "stop", "hub"]),
  lat: z.number().min(22).max(32),
  lng: z.number().min(24).max(37),
  wheelchair: z.enum(["yes", "no", "limited", "unknown"]).default("unknown"),
  verification,
  dataSource: z.string().trim().min(2).max(300),
  isDemo: z.boolean().default(false),
});
