import "server-only";
import { query, queryOne } from "./db";
import { localDate, localToday } from "./access";
import { practiceStreak } from "./achievements";
import { getSettings } from "./settings";
import { notFound } from "./http";
import { getLayout, tokenLabel, type LayoutCode } from "@/typing/layouts";

export async function studentProfile(studentId: number) {
  const p = await queryOne<{
    student_id: number; user_id: number; name: string; username: string; email: string | null; roll_no: string | null; batch: string | null;
    phone: string | null; daily_goal_minutes: number; target_wpm: number; target_accuracy: number; preferred_layout: string;
    teacher_id: number | null; teacher_name: string | null; is_active: number; created_at: Date; last_login_at: Date | null;
  }>(
    `SELECT s.id AS student_id, u.id AS user_id, u.name, u.username, u.email, s.roll_no, s.batch, s.phone, s.daily_goal_minutes,
            s.target_wpm, s.target_accuracy, s.preferred_layout, s.teacher_id, tu.name AS teacher_name, u.is_active, u.created_at, u.last_login_at
       FROM students s JOIN users u ON u.id = s.user_id
       LEFT JOIN teachers t ON t.id = s.teacher_id LEFT JOIN users tu ON tu.id = t.user_id
      WHERE s.id = ?`,
    [studentId],
  );
  if (!p) throw notFound("Student not found");
  return p;
}

export async function keyPerformance(studentId: number, layout: string) {
  const rows = await query<{ key_char: string; hits: number; errors: number; total_latency_ms: number }>(
    "SELECT key_char, hits, errors, total_latency_ms FROM key_performance WHERE student_id = ? AND layout = ?",
    [studentId, layout],
  );
  return rows
    .filter((r) => r.key_char !== " " && r.key_char !== "\n")
    .map((r) => {
      const correct = Math.max(1, r.hits - r.errors);
      return {
        key: r.key_char,
        label: tokenLabel(layout as LayoutCode, r.key_char),
        hits: r.hits,
        errors: r.errors,
        errorRate: r.hits ? Math.round((r.errors / r.hits) * 1000) / 10 : 0,
        avgMs: Math.round(r.total_latency_ms / correct),
      };
    });
}

/** Keys the student struggles with most (by error rate, then slowness). */
export async function weakKeys(studentId: number, layout: string, limit = 8) {
  const all = (await keyPerformance(studentId, layout)).filter((k) => k.hits >= 8);
  const weak = [...all].filter((k) => k.errorRate > 0 || k.avgMs > 0).sort((a, b) => b.errorRate - a.errorRate || b.avgMs - a.avgMs).slice(0, limit);
  const strong = [...all].sort((a, b) => a.errorRate - b.errorRate || a.avgMs - b.avgMs).slice(0, limit);
  return { weak, strong, all };
}

export async function studentDashboard(studentId: number, layoutParam?: string) {
  const settings = await getSettings();
  const off = settings.utc_offset;
  const profile = await studentProfile(studentId);

  const totals = await queryOne<Record<string, number>>(
    `SELECT COALESCE(SUM(duration_ms), 0) AS practice_ms, COUNT(*) AS sessions,
            COALESCE(AVG(accuracy), 0) AS avg_accuracy, COALESCE(MAX(net_wpm), 0) AS best_session_wpm
       FROM typing_statistics WHERE student_id = ?`,
    [studentId],
  );
  const tests = await queryOne<{ tests: number; best_wpm: number; avg_wpm: number; avg_acc: number }>(
    "SELECT COUNT(*) AS tests, COALESCE(MAX(net_wpm),0) AS best_wpm, COALESCE(AVG(net_wpm),0) AS avg_wpm, COALESCE(AVG(accuracy),0) AS avg_acc FROM test_attempts WHERE student_id = ?",
    [studentId],
  );
  const recentSpeed = await queryOne<{ wpm: number; acc: number }>(
    `SELECT COALESCE(AVG(net_wpm),0) AS wpm, COALESCE(AVG(accuracy),0) AS acc FROM (
        SELECT net_wpm, accuracy FROM typing_statistics WHERE student_id = ? AND duration_ms >= 20000 ORDER BY created_at DESC LIMIT 5) x`,
    [studentId],
  );
  const recentAcc = await queryOne<{ acc: number }>(
    "SELECT COALESCE(AVG(accuracy),0) AS acc FROM (SELECT accuracy FROM typing_statistics WHERE student_id = ? ORDER BY created_at DESC LIMIT 30) x",
    [studentId],
  );
  const lessons = await query<{ level: string; layout: string; total: number; completed: number }>(
    `SELECT l.level, l.layout, COUNT(*) AS total, SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END) AS completed
       FROM lessons l LEFT JOIN student_progress p ON p.lesson_id = l.id AND p.student_id = ?
      WHERE l.is_active = 1 GROUP BY l.layout, l.level`,
    [studentId],
  );
  const lessonsCompleted = lessons.reduce((a, r) => a + Number(r.completed ?? 0), 0);
  const daily = await query<{ d: string; minutes: number; wpm: number; accuracy: number; sessions: number }>(
    `SELECT DATE_FORMAT(${localDate("created_at", off)}, '%Y-%m-%d') AS d, SUM(duration_ms)/60000 AS minutes,
            AVG(net_wpm) AS wpm, AVG(accuracy) AS accuracy, COUNT(*) AS sessions
       FROM typing_statistics WHERE student_id = ? AND created_at >= UTC_TIMESTAMP() - INTERVAL 31 DAY
      GROUP BY d ORDER BY d`,
    [studentId],
  );
  const today = await queryOne<{ minutes: number; today: string }>(
    `SELECT COALESCE(SUM(duration_ms),0)/60000 AS minutes, DATE_FORMAT(${localToday(off)}, '%Y-%m-%d') AS today
       FROM typing_statistics WHERE student_id = ? AND ${localDate("created_at", off)} = ${localToday(off)}`,
    [studentId],
  );
  // fill the last 30 days so charts have continuous axes
  const byDay = new Map(daily.map((d) => [d.d, d]));
  const history: { date: string; minutes: number; wpm: number | null; accuracy: number | null; sessions: number }[] = [];
  const base = new Date((today?.today ?? new Date().toISOString().slice(0, 10)) + "T00:00:00Z");
  for (let i = 29; i >= 0; i--) {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const r = byDay.get(key);
    history.push({
      date: key,
      minutes: r ? Math.round(Number(r.minutes) * 10) / 10 : 0,
      wpm: r ? Math.round(Number(r.wpm) * 10) / 10 : null,
      accuracy: r ? Math.round(Number(r.accuracy) * 10) / 10 : null,
      sessions: r ? Number(r.sessions) : 0,
    });
  }
  const testTrend = await query<{ id: number; created_at: Date; net_wpm: number; accuracy: number; gross_wpm: number }>(
    "SELECT id, created_at, net_wpm, gross_wpm, accuracy FROM test_attempts WHERE student_id = ? ORDER BY created_at DESC LIMIT 30",
    [studentId],
  );
  // which layout to analyse keys for: requested, or most used
  let layout: string | null = layoutParam && getLayout(layoutParam).code === layoutParam ? layoutParam : null;
  if (!layout) {
    const mu = await queryOne<{ layout: string }>(
      "SELECT layout FROM typing_statistics WHERE student_id = ? GROUP BY layout ORDER BY COUNT(*) DESC LIMIT 1",
      [studentId],
    );
    layout = mu?.layout ?? profile.preferred_layout;
  }
  const keys = await weakKeys(studentId, layout ?? "en-qwerty");
  const usedLayouts = await query<{ layout: string }>("SELECT DISTINCT layout FROM key_performance WHERE student_id = ?", [studentId]);
  const achievements = await query<{ code: string; name: string; description: string; icon: string; earned_at: Date | null }>(
    `SELECT a.code, a.name, a.description, a.icon, sa.earned_at FROM achievements a
       LEFT JOIN student_achievements sa ON sa.achievement_id = a.id AND sa.student_id = ? ORDER BY a.id`,
    [studentId],
  );
  const recentAttempts = await query(
    "SELECT id, title, layout, duration_seconds, net_wpm, gross_wpm, accuracy, grade, created_at FROM test_attempts WHERE student_id = ? ORDER BY created_at DESC LIMIT 10",
    [studentId],
  );
  const recentSessions = await query(
    "SELECT id, activity, mode, layout, duration_ms, net_wpm, accuracy, created_at FROM typing_statistics WHERE student_id = ? ORDER BY created_at DESC LIMIT 10",
    [studentId],
  );
  const assignments = await query(
    `SELECT a.id, a.type, a.status, a.due_date, a.notes, a.target_wpm, a.target_accuracy, a.target_minutes, a.created_at, a.completed_at,
            a.lesson_id, l.title AS lesson_title, a.test_id, t.title AS test_title, u.name AS assigned_by_name
       FROM assignments a LEFT JOIN lessons l ON l.id = a.lesson_id LEFT JOIN typing_tests t ON t.id = a.test_id
       JOIN users u ON u.id = a.assigned_by
      WHERE a.student_id = ? ORDER BY a.status = 'completed', a.due_date IS NULL, a.due_date, a.created_at DESC LIMIT 50`,
    [studentId],
  );
  const games = await query<{ game: string; best: number; plays: number; level: number }>(
    "SELECT game, MAX(score) AS best, COUNT(*) AS plays, MAX(level) AS level FROM game_scores WHERE student_id = ? GROUP BY game",
    [studentId],
  );

  return {
    profile,
    summary: {
      practiceMinutes: Math.round(Number(totals?.practice_ms ?? 0) / 60000),
      sessions: Number(totals?.sessions ?? 0),
      lessonsCompleted,
      lessonsTotal: lessons.reduce((a, r) => a + Number(r.total), 0),
      currentWpm: Math.round(Number(recentSpeed?.wpm ?? 0) * 10) / 10,
      bestWpm: Math.round(Math.max(Number(tests?.best_wpm ?? 0), 0) * 10) / 10,
      bestSessionWpm: Math.round(Number(totals?.best_session_wpm ?? 0) * 10) / 10,
      avgAccuracy: Math.round(Number(recentAcc?.acc ?? 0) * 10) / 10,
      lifetimeAccuracy: Math.round(Number(totals?.avg_accuracy ?? 0) * 10) / 10,
      testsAttempted: Number(tests?.tests ?? 0),
      avgTestWpm: Math.round(Number(tests?.avg_wpm ?? 0) * 10) / 10,
      todayMinutes: Math.round(Number(today?.minutes ?? 0) * 10) / 10,
      dailyGoal: profile.daily_goal_minutes,
      streak: await practiceStreak(studentId, off),
    },
    lessonProgress: lessons.map((r) => ({ ...r, total: Number(r.total), completed: Number(r.completed ?? 0) })),
    history,
    testTrend: testTrend.reverse(),
    keyLayout: layout,
    keyLayouts: usedLayouts.map((r) => r.layout),
    keys,
    achievements,
    recentAttempts,
    recentSessions,
    assignments,
    games,
  };
}
