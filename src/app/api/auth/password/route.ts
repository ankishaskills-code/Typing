import { z } from "zod";
import { route, HttpError } from "@/lib/server/http";
import { execute, queryOne } from "@/lib/server/db";
import { hashPassword, verifyPassword } from "@/lib/server/auth";
import { passwordSchema } from "@/lib/server/validation";

const body = z.object({ current: z.string().min(1).max(200), next: passwordSchema });

export const POST = route({ body }, async ({ user, body }) => {
  const row = await queryOne<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!row || !(await verifyPassword(body.current, row.password_hash))) throw new HttpError(400, "Current password is incorrect");
  await execute("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(body.next), user.id]);
  return { ok: true };
});
