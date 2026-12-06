import { z } from "zod";
import { route } from "@/lib/server/http";
import { query, queryOne } from "@/lib/server/db";
import { studentScope } from "@/lib/server/students";
import { getSettings } from "@/lib/server/settings";
import { localDate, localToday } from "@/lib/server/access";
import { layoutSchema } from "@/lib/server/validation";
import { tokenLabel, type LayoutCode } from "@/typing/layouts";

const q = z.object({ layout: layoutSchema.default("en-qwerty") });

/** Class overview for a teacher (or the whole institute for an admin). */
export const GET = route({ roles: ["teacher", "admin"], query: q }, async ({ user, query: qs }) => {
  const off = (await getSettings()).utc_offset;
  const scope = studentScope(user);
  const counts = await queryOne(
    `SELECT COUNT(*) AS students,
            SUM(EXISTS(SELECT 1 FROM typing_statistics t WHERE t.student_id = s.id AND ${localDate("t.created_at", off)} = ${localToday(off)})) AS active_today,
            SUM(EXISTS(SELECT 1 FROM typing_statistics t WHERE t.student_id = s.id AND t.created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY)) AS active_week,
            (SELECT COUNT(*) FROM assignments g JOIN students s2 ON s2.id = g.student_id WHERE g.status = 'pending' AND ${scope.sql.replace(/\bs\./g, "s2.")}) AS pending_assignments,
            (SELECT COUNT(*) FROM assignments g JOIN students s2 ON s2.id = g.student_id WHERE g.status = 'completed' AND g.completed_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY AND ${scope.sql.replace(/\bs\./g, "s2.")}) AS completed_week
       FROM students s JOIN users u ON u.id = s.user_id WHERE u.is_active = 1 AND ${scope.sql}`,
    [...scope.params, ...scope.params, ...scope.params],
  );
  const activity = await query(
    `SELECT DATE_FORMAT(${localDate("t.created_at", off)}, '%Y-%m-%d') AS d, COUNT(DISTINCT t.student_id) AS students,
            ROUND(SUM(t.duration_ms) / 60000) AS minutes, ROUND(AVG(t.net_wpm), 1) AS wpm
       FROM typing_statistics t JOIN students s ON s.id = t.student_id
      WHERE t.created_at >= UTC_TIMESTAMP() - INTERVAL 14 DAY AND ${scope.sql} GROUP BY d ORDER BY d`,
    scope.params,
  );
  const keys = await query<{ key_char: string; hits: number; errors: number; students: number }>(
    `SELECT k.key_char, SUM(k.hits) AS hits, SUM(k.errors) AS errors, COUNT(DISTINCT k.student_id) AS students
       FROM key_performance k JOIN students s ON s.id = k.student_id
      WHERE k.layout = ? AND k.key_char NOT IN (' ', '\n') AND ${scope.sql}
      GROUP BY k.key_char HAVING SUM(k.hits) >= 20 ORDER BY SUM(k.errors) / SUM(k.hits) DESC LIMIT 10`,
    [qs.layout, ...scope.params],
  );
  const recent = await query(
    `SELECT a.id, a.student_id, u.name, a.title, a.net_wpm, a.accuracy, a.grade, a.created_at
       FROM test_attempts a JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id
      WHERE ${scope.sql} ORDER BY a.created_at DESC LIMIT 10`,
    scope.params,
  );
  return {
    counts,
    activity,
    weakKeys: keys.map((k) => ({ key: k.key_char, label: tokenLabel(qs.layout as LayoutCode, k.key_char), hits: Number(k.hits), errorRate: Math.round((Number(k.errors) / Number(k.hits)) * 1000) / 10, students: k.students })),
    recent,
  };
});
