import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { localToday } from "@/lib/server/access";

export const GET = route({}, async ({ user }) => {
  const s = await getSettings();
  const mine = user.studentId
    ? await query("SELECT game, MAX(score) AS best, COUNT(*) AS plays, MAX(level) AS level FROM game_scores WHERE student_id = ? GROUP BY game", [user.studentId])
    : [];
  const daily = await query(
    `SELECT u.name, MAX(g.score) AS score, MAX(g.wpm) AS wpm, g.student_id FROM game_scores g JOIN students st ON st.id = g.student_id JOIN users u ON u.id = st.user_id
      WHERE g.game = 'daily' AND g.play_date = ${localToday(s.utc_offset)} GROUP BY g.student_id, u.name ORDER BY score DESC LIMIT 10`,
  );
  const today = await query<{ d: string }>(`SELECT DATE_FORMAT(${localToday(s.utc_offset)}, '%Y-%m-%d') AS d`);
  const playedToday = user.studentId
    ? await query(`SELECT MAX(score) AS best FROM game_scores WHERE student_id = ? AND game = 'daily' AND play_date = ${localToday(s.utc_offset)}`, [user.studentId])
    : [];
  return { mine, daily, today: today[0]?.d, myDailyBest: (playedToday[0] as { best: number | null } | undefined)?.best ?? null };
});
