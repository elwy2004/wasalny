import { handle, ok } from "@/lib/server/api";
import { clearSession } from "@/lib/server/auth";

export const POST = handle(async () => {
  await clearSession();
  return ok(null);
});
