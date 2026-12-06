import { z } from "zod";
import { route } from "@/lib/server/http";
import { execute, query, transaction } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/auth";
import { optionalEmail, optionalText, passwordSchema, usernameSchema } from "@/lib/server/validation";

export const GET = route({ roles: ["admin"] }, async () => {
  const teachers = await query(
    `SELECT t.id, u.id AS user_id, u.name, u.username, u.email, u.is_active, t.phone, t.department, u.last_login_at, u.created_at,
            (SELECT COUNT(*) FROM students s WHERE s.teacher_id = t.id) AS students
       FROM teachers t JOIN users u ON u.id = t.user_id ORDER BY u.name`,
  );
  return { teachers };
});

const body = z.object({
  name: z.string().trim().min(2).max(120),
  username: usernameSchema,
  email: optionalEmail,
  password: passwordSchema,
  phone: optionalText(30),
  department: optionalText(120),
});

export const POST = route({ roles: ["admin"], body }, async ({ body }) => {
  const hash = await hashPassword(body.password);
  const id = await transaction(async (c) => {
    const u = await execute("INSERT INTO users (name, username, email, password_hash, role) VALUES (?,?,?,?, 'teacher')", [body.name, body.username, body.email, hash], c);
    const t = await execute("INSERT INTO teachers (user_id, phone, department) VALUES (?,?,?)", [u.insertId, body.phone, body.department], c);
    return t.insertId;
  });
  return { id };
});
