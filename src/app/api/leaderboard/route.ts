import { z } from "zod";
import { route, forbidden } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { localDate, localToday } from "@/lib/server/access";

const q = z.object({ period: z.enum(["today", "week", "month", "all"]).default("week"), language: z.enum(["en", "hi"]).default("en"), batch: z.string().max(80).optional() });

export const GET = route({ query: q }, async ({ user, query: qs }) => {
  const s = await getSettings();
  if (!s.leaderboard_enabled && user.role === "student") throw forbidden("The leaderboard is disabled by your institute");
  const off = s.utc_offset;
  const period =
    qs.period === "today" ? `AND ${localDate("a.created_at", off)} = ${localToday(off)}`
    : qs.period === "week" ? "AND a.created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY"
    : qs.period === "month" ? "AND a.created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY" : "";
  const params: (string | number)[] = [s.leaderboard_min_accuracy];
  let batch = "";
  if (qs.batch) {
    batch = "AND st.batch = ?";
    params.push(qs.batch);
  }
  const rows = await query(
    `SELECT st.id AS student_id, u.name, st.batch, MAX(a.net_wpm) AS best_wpm,
            ROUND(AVG(a.accuracy), 1) AS avg_accuracy, COUNT(*) AS tests
       FROM test_attempts a JOIN students st ON st.id = a.student_id JOIN users u ON u.id = st.user_id
      WHERE u.is_active = 1 AND a.accuracy >= ? AND a.layout ${qs.language === "en" ? "LIKE 'en-%'" : "LIKE 'hi-%'"} AND a.elapsed_ms >= 55000 ${period} ${batch}
      GROUP BY st.id, u.name, st.batch ORDER BY best_wpm DESC, avg_accuracy DESC LIMIT 50`,
    params,
  );
  const batches = await query<{ batch: string }>("SELECT DISTINCT batch FROM students WHERE batch IS NOT NULL AND batch <> '' ORDER BY batch");
  return { rows, me: user.studentId, minAccuracy: s.leaderboard_min_accuracy, batches: batches.map((b) => b.batch) };
});
