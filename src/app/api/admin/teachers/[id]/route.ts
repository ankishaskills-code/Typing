import { z } from "zod";
import { route, idParam, notFound } from "@/lib/server/http";
import { execute, queryOne, transaction } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/auth";
import { optionalEmail, optionalText, passwordSchema, usernameSchema } from "@/lib/server/validation";

const patch = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  username: usernameSchema.optional(),
  email: optionalEmail,
  password: passwordSchema.optional(),
  is_active: z.boolean().optional(),
  phone: optionalText(30),
  department: optionalText(120),
});

export const PATCH = route<{ id: string }, typeof patch>({ roles: ["admin"], body: patch }, async ({ params, body, raw }) => {
  const id = idParam(params.id);
  const t = await queryOne<{ user_id: number }>("SELECT user_id FROM teachers WHERE id = ?", [id]);
  if (!t) throw notFound("Teacher not found");
  await transaction(async (c) => {
    const u: string[] = [];
    const v: (string | number | null)[] = [];
    if (body.name !== undefined) { u.push("name = ?"); v.push(body.name); }
    if (body.username !== undefined) { u.push("username = ?"); v.push(body.username); }
    if ("email" in raw) { u.push("email = ?"); v.push(body.email ?? null); }
    if (body.is_active !== undefined) { u.push("is_active = ?"); v.push(body.is_active ? 1 : 0); }
    if (body.password) { u.push("password_hash = ?"); v.push(await hashPassword(body.password)); }
    if (u.length) await execute(`UPDATE users SET ${u.join(", ")} WHERE id = ?`, [...v, t.user_id], c);
    const tt: string[] = [];
    const tv: (string | null)[] = [];
    for (const k of ["phone", "department"] as const) if (k in raw) { tt.push(`${k} = ?`); tv.push(body[k] ?? null); }
    if (tt.length) await execute(`UPDATE teachers SET ${tt.join(", ")} WHERE id = ?`, [...tv, id], c);
  });
  return { ok: true };
});

export const DELETE = route<{ id: string }>({ roles: ["admin"] }, async ({ params }) => {
  const id = idParam(params.id);
  const t = await queryOne<{ user_id: number }>("SELECT user_id FROM teachers WHERE id = ?", [id]);
  if (!t) throw notFound("Teacher not found");
  await execute("DELETE FROM users WHERE id = ?", [t.user_id]); // students keep their data; teacher_id becomes NULL
  return { ok: true };
});
