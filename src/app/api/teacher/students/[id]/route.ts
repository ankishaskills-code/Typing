import { z } from "zod";
import { route, idParam } from "@/lib/server/http";
import { execute } from "@/lib/server/db";
import { assertCanViewStudent } from "@/lib/server/access";

/** Teachers set practice targets for their students. */
const body = z.object({
  daily_goal_minutes: z.number().int().min(5).max(240).optional(),
  target_wpm: z.number().int().min(5).max(200).optional(),
  target_accuracy: z.number().int().min(50).max(100).optional(),
});

export const PATCH = route<{ id: string }, typeof body>({ roles: ["teacher", "admin"], body }, async ({ user, params, body }) => {
  const id = idParam(params.id);
  await assertCanViewStudent(user, id);
  const sets: string[] = [];
  const vals: number[] = [];
  for (const [k, v] of Object.entries(body)) if (v !== undefined) { sets.push(`${k} = ?`); vals.push(v); }
  if (sets.length) await execute(`UPDATE students SET ${sets.join(", ")} WHERE id = ?`, [...vals, id]);
  return { ok: true };
});
