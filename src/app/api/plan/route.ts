import { z } from "zod";
import { getDb } from "@/lib/db";
import { handle, ok, parseBody, rateLimit } from "@/lib/server/api";
import { getSessionUser } from "@/lib/server/auth";
import { getNetwork } from "@/lib/server/network-store";
import { planJourneys } from "@/lib/routing/planner";
import type { RideLeg } from "@/lib/routing/types";

const point = z.object({
  lat: z.number().min(22).max(32),
  lng: z.number().min(24).max(37),
  name: z.string().trim().min(1).max(160),
});

const schema = z.object({
  from: point,
  to: point,
  modes: z.array(z.enum(["metro", "microbus", "bus", "brt", "lrt", "monorail", "train"])).max(7).optional(),
  budget: z.number().positive().max(10_000).optional(),
  womenCarOnly: z.boolean().optional(),
  /** Minutes after midnight, Cairo time. Defaults to now in Cairo. */
  departMinute: z.number().int().min(0).max(1439).optional(),
  /** Arrive-by time, minutes after midnight Cairo time. Overrides departMinute. */
  arriveByMinute: z.number().int().min(0).max(1439).optional(),
});

const CAIRO_CLOCK = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function cairoMinuteNow(): number {
  const [h, m] = CAIRO_CLOCK.format(new Date()).split(":").map(Number);
  return h * 60 + m;
}

export const POST = handle(async (req: Request) => {
  rateLimit(req, "plan", 60, 60_000);
  const body = await parseBody(req, schema);
  const network = await getNetwork();
  const journeys = planJourneys(network, body.from, body.to, {
    modes: body.modes,
    maxBudget: body.budget,
    womenCarOnly: body.womenCarOnly,
    departMinute: body.departMinute ?? cairoMinuteNow(),
    arriveByMinute: body.arriveByMinute,
  });

  const rides = journeys.flatMap((j) => j.legs.filter((l): l is RideLeg => l.kind === "ride"));
  const stopIds = new Set(rides.flatMap((l) => [...l.stopIds, l.towardsStopId]));
  const stops = Object.fromEntries(
    [...stopIds].map((id) => {
      const s = network.stops.get(id)!;
      return [id, { nameEn: s.nameEn, nameAr: s.nameAr, lat: s.lat, lng: s.lng, wheelchair: s.wheelchair, isDemo: s.isDemo }];
    }),
  );

  const db = await getDb();
  const routeIds = [...new Set(rides.map((l) => l.routeId))];
  // Independent round trips run together: alerts for the result, the anonymous search log, and history for signed-in riders.
  const [alerts] = await Promise.all([
    routeIds.length
      ? db.all(`SELECT id, route_id, title_en, title_ar, body_en, body_ar FROM alerts WHERE active = 1 AND route_id IN (${routeIds.map(() => "?").join(",")})`, ...routeIds)
      : Promise.resolve([]),
    db.run(
      "INSERT INTO search_logs (from_name, to_name, result_count, modes) VALUES (?, ?, ?, ?)",
      body.from.name, body.to.name, journeys.length, [...new Set(journeys.flatMap((j) => j.modes))].join(","),
    ),
    getSessionUser().then((user) =>
      user
        ? db.run(
            "INSERT INTO journey_history (user_id, from_name, from_lat, from_lng, to_name, to_lat, to_lng) VALUES (?, ?, ?, ?, ?, ?, ?)",
            user.id, body.from.name, body.from.lat, body.from.lng, body.to.name, body.to.lat, body.to.lng,
          )
        : null,
    ),
  ]);

  return ok({ journeys, stops, alerts });
});
