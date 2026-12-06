import { z } from "zod";
import { route, idParam, notFound } from "@/lib/server/http";
import { execute, queryOne, transaction } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/auth";
import { studentProfile } from "@/lib/server/stats";
import { assertCanViewStudent } from "@/lib/server/access";
import { layoutSchema, optionalEmail, optionalText, passwordSchema, usernameSchema } from "@/lib/server/validation";

export const GET = route<{ id: string }>({ roles: ["admin", "teacher"] }, async ({ user, params }) => {
  const id = idParam(params.id);
  await assertCanViewStudent(user, id);
  return { student: await studentProfile(id) };
});

const patch = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  username: usernameSchema.optional(),
  email: optionalEmail,
  password: passwordSchema.optional(),
  is_active: z.boolean().optional(),
  teacher_id: z.number().int().positive().nullable().optional(),
  roll_no: optionalText(40),
  batch: optionalText(80),
  phone: optionalText(30),
  daily_goal_minutes: z.number().int().min(5).max(240).optional(),
  target_wpm: z.number().int().min(5).max(200).optional(),
  target_accuracy: z.number().int().min(50).max(100).optional(),
  preferred_layout: layoutSchema.optional(),
});

export const PATCH = route<{ id: string }, typeof patch>({ roles: ["admin"], body: patch }, async ({ params, body, raw }) => {
  const id = idParam(params.id);
  const s = await queryOne<{ user_id: number }>("SELECT user_id FROM students WHERE id = ?", [id]);
  if (!s) throw notFound("Student not found");
  const present = (k: string) => k in raw;
  await transaction(async (c) => {
    const u: string[] = [];
    const uv: (string | number | null)[] = [];
    if (body.name !== undefined) { u.push("name = ?"); uv.push(body.name); }
    if (body.username !== undefined) { u.push("username = ?"); uv.push(body.username); }
    if (present("email")) { u.push("email = ?"); uv.push(body.email ?? null); }
    if (body.is_active !== undefined) { u.push("is_active = ?"); uv.push(body.is_active ? 1 : 0); }
    if (body.password) { u.push("password_hash = ?"); uv.push(await hashPassword(body.password)); }
    if (u.length) await execute(`UPDATE users SET ${u.join(", ")} WHERE id = ?`, [...uv, s.user_id], c);
    const st: string[] = [];
    const sv: (string | number | null)[] = [];
    for (const k of ["teacher_id", "roll_no", "batch", "phone"] as const) if (present(k)) { st.push(`${k} = ?`); sv.push((body[k] as string | number | null) ?? null); }
    for (const k of ["daily_goal_minutes", "target_wpm", "target_accuracy", "preferred_layout"] as const) if (body[k] !== undefined) { st.push(`${k} = ?`); sv.push(body[k] as string | number); }
    if (st.length) await execute(`UPDATE students SET ${st.join(", ")} WHERE id = ?`, [...sv, id], c);
  });
  return { ok: true };
});

export const DELETE = route<{ id: string }>({ roles: ["admin"] }, async ({ params }) => {
  const id = idParam(params.id);
  const s = await queryOne<{ user_id: number }>("SELECT user_id FROM students WHERE id = ?", [id]);
  if (!s) throw notFound("Student not found");
  await execute("DELETE FROM users WHERE id = ?", [s.user_id]);
  return { ok: true };
});
