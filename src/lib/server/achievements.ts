import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { query, queryOne, execute } from "./db";
import { localDate, localToday } from "./access";

export { ACHIEVEMENTS } from "./achievements-data";

export async function practiceStreak(studentId: number, offset: string, conn?: PoolConnection): Promise<number> {
  const rows = await query<{ d: string; today: string }>(
    `SELECT DISTINCT DATE_FORMAT(${localDate("created_at", offset)}, '%Y-%m-%d') AS d, DATE_FORMAT(${localToday(offset)}, '%Y-%m-%d') AS today
       FROM typing_statistics WHERE student_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 400 DAY ORDER BY d DESC`,
    [studentId],
    conn,
  );
  if (!rows.length) return 0;
  const days = new Set(rows.map((r) => r.d));
  const cursor = new Date(rows[0].today + "T00:00:00Z");
  if (!days.has(rows[0].today)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

/** Award any achievements the student now qualifies for. Returns newly earned ones. */
export async function evaluateAchievements(studentId: number, offset: string, conn?: PoolConnection) {
  const m = await queryOne<Record<string, number>>(
    `SELECT
       (SELECT COUNT(*) FROM typing_statistics WHERE student_id = ?) AS sessions,
       (SELECT COUNT(*) FROM student_progress WHERE student_id = ? AND status = 'completed') AS lessons,
       (SELECT COUNT(*) FROM test_attempts WHERE student_id = ?) AS tests,
       (SELECT COALESCE(MAX(net_wpm), 0) FROM test_attempts WHERE student_id = ?) AS best_wpm,
       (SELECT COALESCE(MAX(accuracy), 0) FROM test_attempts WHERE student_id = ? AND elapsed_ms >= 60000) AS test_accuracy,
       (SELECT COUNT(*) FROM typing_statistics WHERE student_id = ? AND accuracy >= 100 AND total_keystrokes >= 100) AS perfect,
       (SELECT COALESCE(SUM(duration_ms), 0) / 60000 FROM typing_statistics WHERE student_id = ?) AS minutes,
       (SELECT COUNT(*) FROM game_scores WHERE student_id = ?) AS games,
       (SELECT COUNT(DISTINCT play_date) FROM game_scores WHERE student_id = ? AND game = 'daily') AS daily,
       (SELECT COUNT(*) FROM typing_statistics WHERE student_id = ? AND layout LIKE 'hi-%') AS hindi`,
    Array(10).fill(studentId),
    conn,
  );
  if (!m) return [];
  const streak = await practiceStreak(studentId, offset, conn);
  const values: Record<string, number> = { ...m, streak, perfect: m.perfect > 0 ? 100 : 0 };
  const all = await query<{ id: number; code: string; name: string; description: string; icon: string; criteria_type: string; criteria_value: number; earned: number }>(
    `SELECT a.*, (sa.student_id IS NOT NULL) AS earned FROM achievements a
       LEFT JOIN student_achievements sa ON sa.achievement_id = a.id AND sa.student_id = ?`,
    [studentId],
    conn,
  );
  const fresh = [];
  for (const a of all) {
    if (a.earned) continue;
    if (Number(values[a.criteria_type] ?? 0) >= a.criteria_value) {
      await execute("INSERT IGNORE INTO student_achievements (student_id, achievement_id) VALUES (?, ?)", [studentId, a.id], conn);
      fresh.push({ code: a.code, name: a.name, description: a.description, icon: a.icon });
    }
  }
  return fresh;
}
