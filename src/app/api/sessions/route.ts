import { route } from "@/lib/server/http";
import { requireStudent } from "@/lib/server/access";
import { recordSession, sessionSchema } from "@/lib/server/sessions";

export const POST = route({ roles: ["student"], body: sessionSchema }, async ({ user, body }) => {
  const sid = requireStudent(user);
  return recordSession(sid, body);
});
