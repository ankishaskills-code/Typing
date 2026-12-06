import { route } from "@/lib/server/http";
import { clearSessionCookie } from "@/lib/server/auth";

export const POST = route({ roles: "public" }, async () => {
  await clearSessionCookie();
  return { ok: true };
});
