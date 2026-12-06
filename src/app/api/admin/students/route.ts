import { z } from "zod";
import { studentBody } from "@/lib/server/schemas";
import { route } from "@/lib/server/http";
import { transaction, execute } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/auth";
import { listStudents } from "@/lib/server/students";
import { layoutSchema, optionalEmail, optionalText, passwordSchema, usernameSchema } from "@/lib/server/validation";

const q = z.object({
  q: z.string().max(100).optional(),
  teacherId: z.coerce.number().int().positive().optional(),
  batch: z.string().max(80).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const GET = route({ roles: ["admin", "teacher"], query: q }, async ({ user, query }) => ({ students: await listStudents(user, query) }));

export const POST = route({ roles: ["admin"], body: studentBody }, async ({ body }) => {
  const hash = await hashPassword(body.password);
  const id = await transaction(async (c) => {
    const u = await execute("INSERT INTO users (name, username, email, password_hash, role) VALUES (?,?,?,?, 'student')", [body.name, body.username, body.email, hash], c);
    const s = await execute(
      `INSERT INTO students (user_id, teacher_id, roll_no, batch, phone, daily_goal_minutes, target_wpm, target_accuracy, preferred_layout)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [u.insertId, body.teacher_id ?? null, body.roll_no, body.batch, body.phone, body.daily_goal_minutes, body.target_wpm, body.target_accuracy, body.preferred_layout],
      c,
    );
    return s.insertId;
  });
  return { id };
});
