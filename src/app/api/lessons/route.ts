import { z } from "zod";
import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";

const q = z.object({ layout: z.string().max(30).optional() });

export const GET = route({ query: q }, async ({ user, query: qs }) => {
  const params: (string | number)[] = [user.studentId ?? 0];
  let where = "l.is_active = 1 AND kl.is_enabled = 1";
  if (qs.layout) {
    where += " AND l.layout = ?";
    params.push(qs.layout);
  }
  const lessons = await query(
    `SELECT l.id, l.slug, l.title, l.level, l.layout, l.sort_order, l.min_accuracy, l.min_wpm, l.focus_keys,
            (SELECT COUNT(*) FROM lesson_contents c WHERE c.lesson_id = l.id) AS exercises,
            p.status, p.exercises_done, p.best_wpm, p.best_accuracy, p.attempts, p.completed_at
       FROM lessons l JOIN keyboard_layouts kl ON kl.code = l.layout
       LEFT JOIN student_progress p ON p.lesson_id = l.id AND p.student_id = ?
      WHERE ${where} ORDER BY kl.sort_order, FIELD(l.level, 'beginner','intermediate','advanced'), l.sort_order`,
    params,
  );
  return { lessons };
});
