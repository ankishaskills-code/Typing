import { z } from "zod";
import { route, HttpError } from "@/lib/server/http";
import { createSessionToken, homeFor, setSessionCookie, verifyPassword, type Role } from "@/lib/server/auth";
import { execute, queryOne } from "@/lib/server/db";

const body = z.object({ identifier: z.string().trim().min(1).max(190), password: z.string().min(1).max(200) });

export const POST = route({ roles: "public", body }, async ({ req, body }) => {
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local").trim().slice(0, 64);
  const ident = body.identifier.toLowerCase();
  const recent = await queryOne<{ by_ident: number; by_ip: number }>(
    `SELECT SUM(identifier = ? AND success = 0) AS by_ident, SUM(ip = ? AND success = 0) AS by_ip
       FROM login_attempts WHERE created_at > UTC_TIMESTAMP() - INTERVAL 15 MINUTE`,
    [ident, ip],
  );
  if (Number(recent?.by_ident ?? 0) >= 8 || Number(recent?.by_ip ?? 0) >= 40) {
    throw new HttpError(429, "Too many failed attempts. Please wait 15 minutes and try again.");
  }
  const user = await queryOne<{ id: number; role: Role; password_hash: string; is_active: number }>(
    "SELECT id, role, password_hash, is_active FROM users WHERE username = ? OR email = ? LIMIT 1",
    [ident, ident],
  );
  // compare even when the user does not exist to keep timing uniform
  const ok = await verifyPassword(body.password, user?.password_hash ?? "$2a$12$CwTycUXWue0Thq9StjUM0uJ8.zN2Vq0b2rU5lJ0k6Q0x3p5S1cG7e");
  await execute("INSERT INTO login_attempts (identifier, ip, success) VALUES (?,?,?)", [ident, ip, ok && user?.is_active ? 1 : 0]);
  if (!user || !ok) throw new HttpError(401, "Invalid username or password");
  if (!user.is_active) throw new HttpError(403, "This account has been deactivated. Contact your institute.");
  await execute("UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [user.id]);
  await setSessionCookie(await createSessionToken(user));
  return { ok: true, redirect: homeFor(user.role) };
});
