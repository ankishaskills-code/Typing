import { z } from "zod";
import { route } from "@/lib/server/http";
import { execute } from "@/lib/server/db";
import { requireStudent } from "@/lib/server/access";
import { layoutSchema } from "@/lib/server/validation";

const body = z.object({
  daily_goal_minutes: z.number().int().min(5).max(240).optional(),
  preferred_layout: layoutSchema.optional(),
  target_wpm: z.number().int().min(5).max(200).optional(),
});

export const PATCH = route({ body }, async ({ user, body }) => {
  const sid = requireStudent(user);
  const sets: string[] = [];
  const vals: (string | number)[] = [];
  for (const [k, v] of Object.entries(body)) {
    if (v === undefined) continue;
    sets.push(`${k} = ?`);
    vals.push(v as string | number);
  }
  if (sets.length) await execute(`UPDATE students SET ${sets.join(", ")} WHERE id = ?`, [...vals, sid]);
  return { ok: true };
});
