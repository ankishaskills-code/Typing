import { z } from "zod";
import { attemptFilters } from "@/lib/server/schemas";
import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { studentScope } from "@/lib/server/students";

export const GET = route({ roles: ["admin", "teacher"], query: attemptFilters }, async ({ user, query: f }) => {
  const scope = studentScope(user);
  const where = [scope.sql];
  const params: (string | number)[] = [...scope.params];
  if (f.studentId) { where.push("a.student_id = ?"); params.push(f.studentId); }
  if (f.testId) { where.push("a.test_id = ?"); params.push(f.testId); }
  if (f.batch) { where.push("s.batch = ?"); params.push(f.batch); }
  if (f.language) where.push(f.language === "en" ? "a.layout LIKE 'en-%'" : "a.layout LIKE 'hi-%'");
  if (f.from) { where.push("a.created_at >= ?"); params.push(f.from + " 00:00:00"); }
  if (f.to) { where.push("a.created_at < DATE_ADD(?, INTERVAL 1 DAY)"); params.push(f.to); }
  const attempts = await query(
    `SELECT a.id, a.student_id, u.name AS student_name, s.roll_no, s.batch, a.title, a.layout, a.duration_seconds, a.gross_wpm, a.net_wpm, a.cpm,
            a.accuracy, a.total_errors, a.grade, a.created_at
       FROM test_attempts a JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id
      WHERE ${where.join(" AND ")} ORDER BY a.created_at DESC LIMIT 2000`,
    params,
  );
  return { attempts };
});
