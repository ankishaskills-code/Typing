import "server-only";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { queryOne } from "./db";

export type Role = "admin" | "teacher" | "student";
export interface SessionUser {
  id: number;
  role: Role;
  name: string;
  username: string;
  studentId: number | null;
  teacherId: number | null;
}

export const SESSION_COOKIE = "tt_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret(): Uint8Array {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(s);
}

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

export async function createSessionToken(u: { id: number; role: Role }): Promise<string> {
  return new SignJWT({ role: u.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(u.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export async function setSessionCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "true",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Resolve the current user from the session cookie; re-checks the DB so deactivated users lose access. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    if (!id) return null;
    const row = await queryOne<{ id: number; role: Role; name: string; username: string; is_active: number; student_id: number | null; teacher_id: number | null }>(
      `SELECT u.id, u.role, u.name, u.username, u.is_active, s.id AS student_id, t.id AS teacher_id
         FROM users u LEFT JOIN students s ON s.user_id = u.id LEFT JOIN teachers t ON t.user_id = u.id
        WHERE u.id = ?`,
      [id],
    );
    if (!row || !row.is_active) return null;
    return { id: row.id, role: row.role, name: row.name, username: row.username, studentId: row.student_id, teacherId: row.teacher_id };
  } catch {
    return null;
  }
}

export function homeFor(role: Role): string {
  return role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/dashboard";
}
