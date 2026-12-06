import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";

export const GET = route({}, async ({ user }) => {
  const sid = user.studentId ?? 0;
  const tests = await query(
    `SELECT t.id, t.title, t.description, t.layout, t.duration_seconds, t.difficulty, t.allow_backspace, kl.name AS layout_name,
            (SELECT MAX(net_wpm) FROM test_attempts a WHERE a.test_id = t.id AND a.student_id = ?) AS best_wpm,
            (SELECT COUNT(*) FROM test_attempts a WHERE a.test_id = t.id AND a.student_id = ?) AS attempts,
            (SELECT COUNT(*) FROM assignments s WHERE s.test_id = t.id AND s.student_id = ? AND s.status = 'pending') AS assigned
       FROM typing_tests t JOIN keyboard_layouts kl ON kl.code = t.layout
      WHERE t.is_active = 1 AND kl.is_enabled = 1
      ORDER BY assigned DESC, kl.sort_order, t.duration_seconds`,
    [sid, sid, sid],
  );
  return { tests };
});
