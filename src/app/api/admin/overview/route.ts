import { route } from "@/lib/server/http";
import { query, queryOne } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { localDate, localToday } from "@/lib/server/access";

export const GET = route({ roles: ["admin"] }, async () => {
  const off = (await getSettings()).utc_offset;
  const counts = await queryOne(
    `SELECT (SELECT COUNT(*) FROM students s JOIN users u ON u.id = s.user_id WHERE u.is_active = 1) AS students,
            (SELECT COUNT(*) FROM teachers t JOIN users u ON u.id = t.user_id WHERE u.is_active = 1) AS teachers,
            (SELECT COUNT(*) FROM lessons WHERE is_active = 1) AS lessons,
            (SELECT COUNT(*) FROM typing_passages WHERE is_active = 1) AS passages,
            (SELECT COUNT(*) FROM typing_tests WHERE is_active = 1) AS tests,
            (SELECT COUNT(*) FROM test_attempts) AS attempts,
            (SELECT COUNT(*) FROM test_attempts WHERE ${localDate("created_at", off)} = ${localToday(off)}) AS attempts_today,
            (SELECT COUNT(DISTINCT student_id) FROM typing_statistics WHERE ${localDate("created_at", off)} = ${localToday(off)}) AS active_today,
            (SELECT ROUND(COALESCE(SUM(duration_ms),0)/3600000, 1) FROM typing_statistics) AS practice_hours,
            (SELECT ROUND(AVG(net_wpm), 1) FROM test_attempts WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY) AS avg_wpm_30d,
            (SELECT COUNT(*) FROM certificates WHERE is_revoked = 0 AND status = 'issued') AS certificates,
            (SELECT COUNT(*) FROM certificates WHERE is_revoked = 0 AND status = 'pending') AS certificate_requests`,
  );
  const activity = await query(
    `SELECT DATE_FORMAT(${localDate("created_at", off)}, '%Y-%m-%d') AS d, COUNT(DISTINCT student_id) AS students, ROUND(SUM(duration_ms)/60000) AS minutes,
            ROUND(AVG(net_wpm), 1) AS wpm
       FROM typing_statistics WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 14 DAY GROUP BY d ORDER BY d`,
  );
  const recent = await query(
    `SELECT a.id, u.name, a.title, a.net_wpm, a.accuracy, a.grade, a.created_at FROM test_attempts a JOIN students s ON s.id = a.student_id
       JOIN users u ON u.id = s.user_id ORDER BY a.created_at DESC LIMIT 10`,
  );
  const top = await query(
    `SELECT s.id, u.name, s.batch, MAX(a.net_wpm) AS best_wpm, ROUND(AVG(a.accuracy),1) AS accuracy FROM test_attempts a JOIN students s ON s.id = a.student_id
       JOIN users u ON u.id = s.user_id WHERE a.created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY GROUP BY s.id, u.name, s.batch ORDER BY best_wpm DESC LIMIT 10`,
  );
  const grades = await query("SELECT grade, COUNT(*) AS n FROM test_attempts GROUP BY grade ORDER BY grade");
  return { counts, activity, recent, top, grades };
});
