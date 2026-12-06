import "server-only";
import { query } from "./db";
import type { SessionUser } from "./auth";
import { localDate, localToday } from "./access";
import { getSettings } from "./settings";
import { forbidden } from "./http";

/** Teachers see only their own students; admins see everyone. */
export function studentScope(user: SessionUser): { sql: string; params: number[] } {
  if (user.role === "admin") return { sql: "1=1", params: [] };
  if (user.role === "teacher" && user.teacherId) return { sql: "s.teacher_id = ?", params: [user.teacherId] };
  throw forbidden();
}

export interface StudentFilters {
  q?: string;
  teacherId?: number;
  batch?: string;
  status?: "active" | "inactive";
  ids?: number[];
}

export async function listStudents(user: SessionUser, f: StudentFilters = {}) {
  const off = (await getSettings()).utc_offset;
  const scope = studentScope(user);
  const where: string[] = [scope.sql];
  const params: (string | number)[] = [...scope.params];
  if (f.q) {
    where.push("(u.name LIKE ? OR u.username LIKE ? OR s.roll_no LIKE ? OR u.email LIKE ?)");
    const like = `%${f.q}%`;
    params.push(like, like, like, like);
  }
  if (f.teacherId) {
    where.push("s.teacher_id = ?");
    params.push(f.teacherId);
  }
  if (f.batch) {
    where.push("s.batch = ?");
    params.push(f.batch);
  }
  if (f.status) where.push(f.status === "active" ? "u.is_active = 1" : "u.is_active = 0");
  if (f.ids?.length) {
    where.push(`s.id IN (${f.ids.map(() => "?").join(",")})`);
    params.push(...f.ids);
  }
  return query(
    `SELECT s.id, u.id AS user_id, u.name, u.username, u.email, u.is_active, s.roll_no, s.batch, s.phone, s.teacher_id, tu.name AS teacher_name,
            s.daily_goal_minutes, s.target_wpm, s.target_accuracy, s.preferred_layout, u.last_login_at, u.created_at,
            (SELECT COUNT(*) FROM test_attempts a WHERE a.student_id = s.id) AS tests,
            (SELECT MAX(net_wpm) FROM test_attempts a WHERE a.student_id = s.id) AS best_wpm,
            (SELECT ROUND(AVG(x.net_wpm), 1) FROM (SELECT net_wpm FROM typing_statistics t WHERE t.student_id = s.id ORDER BY created_at DESC LIMIT 5) x) AS current_wpm,
            (SELECT ROUND(AVG(accuracy), 1) FROM typing_statistics t WHERE t.student_id = s.id) AS avg_accuracy,
            (SELECT ROUND(COALESCE(SUM(duration_ms), 0) / 60000) FROM typing_statistics t WHERE t.student_id = s.id) AS practice_minutes,
            (SELECT ROUND(COALESCE(SUM(duration_ms), 0) / 60000, 1) FROM typing_statistics t WHERE t.student_id = s.id AND ${localDate("t.created_at", off)} = ${localToday(off)}) AS today_minutes,
            (SELECT MAX(created_at) FROM typing_statistics t WHERE t.student_id = s.id) AS last_active,
            (SELECT COUNT(*) FROM student_progress p WHERE p.student_id = s.id AND p.status = 'completed') AS lessons_completed,
            (SELECT COUNT(*) FROM assignments g WHERE g.student_id = s.id AND g.status = 'pending') AS pending_assignments
       FROM students s JOIN users u ON u.id = s.user_id
       LEFT JOIN teachers t ON t.id = s.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
      WHERE ${where.join(" AND ")}
      ORDER BY u.name`,
    params,
  );
}
