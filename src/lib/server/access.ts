import "server-only";
import { queryOne } from "./db";
import type { SessionUser } from "./auth";
import { forbidden, notFound } from "./http";

/** Throws unless the user may view/manage this student. */
export async function assertCanViewStudent(user: SessionUser, studentId: number): Promise<void> {
  const s = await queryOne<{ id: number; teacher_id: number | null }>("SELECT id, teacher_id FROM students WHERE id = ?", [studentId]);
  if (!s) throw notFound("Student not found");
  if (user.role === "admin") return;
  if (user.role === "teacher" && user.teacherId !== null && s.teacher_id === user.teacherId) return;
  if (user.role === "student" && user.studentId === studentId) return;
  throw forbidden();
}

export function requireStudent(user: SessionUser): number {
  if (user.role !== "student" || !user.studentId) throw forbidden("Only students can do this");
  return user.studentId;
}

/** SQL fragment converting a UTC column to the institute's local date. */
export function localDate(col: string, offset: string): string {
  const safe = /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : "+00:00";
  return `DATE(CONVERT_TZ(${col}, '+00:00', '${safe}'))`;
}
export function localToday(offset: string): string {
  const safe = /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : "+00:00";
  return `DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '${safe}'))`;
}
