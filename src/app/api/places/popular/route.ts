import { getDb } from "@/lib/db";
import { handle, ok } from "@/lib/server/api";

const MAX_POPULAR = 12;

/** Landmarks and transport hubs, for one-tap trips from the home screen. */
export const GET = handle(async () => {
  const db = await getDb();
  return ok(
    await db.all(
      `SELECT id, name_en, name_ar, lat, lng, category FROM places
        WHERE category IN ('landmark', 'hub') ORDER BY category DESC, id LIMIT ?`,
      MAX_POPULAR,
    ),
  );
});
