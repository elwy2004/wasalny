import { z } from "zod";
import { handle, ok, parseBody, HttpError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { runProbes } from "@/lib/server/freshness-probes";
import { markChecked, sourceStatuses } from "@/lib/server/freshness-status";

export const GET = handle(async () => {
  await requireAdmin();
  return ok(await sourceStatuses());
});

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("probe") }),
  z.object({ action: z.literal("checked"), sourceId: z.string().min(1).max(60) }),
]);

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = await parseBody(req, schema);
  if (body.action === "probe") await runProbes();
  else {
    try {
      await markChecked(body.sourceId);
    } catch {
      throw new HttpError(404, "Unknown data source");
    }
  }
  return ok(await sourceStatuses());
});
