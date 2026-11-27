import { handle, fail, ok, rateLimit } from "@/lib/server/api";
import { searchPlaces } from "@/lib/server/geocode";

const MIN_QUERY = 2;
const MAX_QUERY = 100;

export const GET = handle(async (req: Request) => {
  rateLimit(req, "places", 90, 60_000);
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < MIN_QUERY || q.length > MAX_QUERY) return fail(`Query must be ${MIN_QUERY}-${MAX_QUERY} characters`);
  return ok(await searchPlaces(q));
});
