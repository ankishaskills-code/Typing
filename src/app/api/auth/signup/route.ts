import { z } from "zod";
import { route, HttpError, clientIp } from "@/lib/server/http";
import { createSessionToken, hashPassword, setSessionCookie } from "@/lib/server/auth";
import { execute, queryOne, transaction } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { layoutSchema, optionalEmail, optionalText, passwordSchema, usernameSchema } from "@/lib/server/validation";

const body = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(120),
  username: usernameSchema,
  email: optionalEmail,
  phone: optionalText(30),
  password: passwordSchema,
  preferred_layout: layoutSchema.default("en-qwerty"),
  website: z.string().max(200).optional(), // honeypot: real users never fill this hidden field
});

/** Public, free student sign-up. The account is marked self-registered: its certificates need admin approval. */
export const POST = route({ roles: "public", body }, async ({ req, body }) => {
  const settings = await getSettings();
  if (!settings.allow_student_signup) throw new HttpError(403, "Sign-up is closed. Please contact the institute for an account.");
  const ip = clientIp(req);
  const recent = await queryOne<{ n: number }>(
    "SELECT COUNT(*) AS n FROM login_attempts WHERE identifier = 'signup' AND ip = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR",
    [ip],
  );
  if (Number(recent?.n ?? 0) >= 30) throw new HttpError(429, "Too many accounts created from this network. Please try again in an hour.");
  if (body.website) throw new HttpError(400, "Sign-up failed");

  const taken = await queryOne<{ username: string | null; email: string | null }>(
    "SELECT username, email FROM users WHERE username = ? OR (? IS NOT NULL AND email = ?) LIMIT 1",
    [body.username, body.email, body.email],
  );
  if (taken) throw new HttpError(409, taken.username === body.username ? "This username is already taken — please choose another." : "An account with this email already exists. Please sign in.");

  const enabled = await queryOne("SELECT code FROM keyboard_layouts WHERE code = ? AND is_enabled = 1", [body.preferred_layout]);
  if (!enabled) throw new HttpError(400, "This keyboard layout is not offered");
  const hash = await hashPassword(body.password);
  const userId = await transaction(async (c) => {
    const u = await execute("INSERT INTO users (name, username, email, password_hash, role) VALUES (?,?,?,?, 'student')", [body.name, body.username, body.email, hash], c);
    await execute(
      "INSERT INTO students (user_id, phone, daily_goal_minutes, preferred_layout, self_registered) VALUES (?,?,?,?,1)",
      [u.insertId, body.phone, settings.default_daily_goal, body.preferred_layout],
      c,
    );
    return u.insertId;
  });
  await execute("INSERT INTO login_attempts (identifier, ip, success) VALUES ('signup', ?, 1)", [ip]);
  await execute("UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [userId]);
  await setSessionCookie(await createSessionToken({ id: userId, role: "student" }));
  return { ok: true, redirect: "/dashboard" };
});
