import { route, idParam, notFound } from "@/lib/server/http";
import { query, queryOne } from "@/lib/server/db";

export const GET = route<{ id: string }>({}, async ({ user, params }) => {
  const id = idParam(params.id);
  const lesson = await queryOne(
    `SELECT l.*, p.status, p.exercises_done, p.best_wpm, p.best_accuracy, p.attempts
       FROM lessons l LEFT JOIN student_progress p ON p.lesson_id = l.id AND p.student_id = ?
      WHERE l.id = ? AND (l.is_active = 1 OR ? <> 'student')`,
    [user.studentId ?? 0, id, user.role],
  );
  if (!lesson) throw notFound("Lesson not found");
  const contents = await query("SELECT id, sort_order, title, content FROM lesson_contents WHERE lesson_id = ? ORDER BY sort_order, id", [id]);
  const siblings = await query<{ id: number; title: string }>(
    "SELECT id, title FROM lessons WHERE layout = ? AND is_active = 1 ORDER BY FIELD(level, 'beginner','intermediate','advanced'), sort_order",
    [(lesson as { layout: string }).layout],
  );
  const idx = siblings.findIndex((s) => s.id === id);
  return { lesson, contents, next: siblings[idx + 1] ?? null, prev: siblings[idx - 1] ?? null };
});
