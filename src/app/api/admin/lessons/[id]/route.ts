import { route, idParam, notFound } from "@/lib/server/http";
import { execute, query, queryOne, transaction } from "@/lib/server/db";
import { lessonBody } from "@/lib/server/schemas";

export const GET = route<{ id: string }>({ roles: ["admin", "teacher"] }, async ({ params }) => {
  const id = idParam(params.id);
  const lesson = await queryOne("SELECT * FROM lessons WHERE id = ?", [id]);
  if (!lesson) throw notFound("Lesson not found");
  const contents = await query("SELECT id, sort_order, title, content FROM lesson_contents WHERE lesson_id = ? ORDER BY sort_order, id", [id]);
  return { lesson, contents };
});

export const PUT = route<{ id: string }, typeof lessonBody>({ roles: ["admin"], body: lessonBody }, async ({ params, body }) => {
  const id = idParam(params.id);
  const exists = await queryOne("SELECT id FROM lessons WHERE id = ?", [id]);
  if (!exists) throw notFound("Lesson not found");
  await transaction(async (c) => {
    await execute(
      `UPDATE lessons SET title = ?, level = ?, layout = ?, sort_order = ?, instructions = ?, focus_keys = ?, min_accuracy = ?, min_wpm = ?,
              stop_on_error = ?, auto_indent = ?, is_active = ? WHERE id = ?`,
      [body.title, body.level, body.layout, body.sort_order, body.instructions, body.focus_keys ?? null, body.min_accuracy, body.min_wpm,
        body.stop_on_error ? 1 : 0, body.auto_indent ? 1 : 0, body.is_active ? 1 : 0, id],
      c,
    );
    // exercises are replaced as a whole; existing progress is kept
    await execute("DELETE FROM lesson_contents WHERE lesson_id = ?", [id], c);
    for (const [i, content] of body.exercises.entries()) {
      await execute("INSERT INTO lesson_contents (lesson_id, sort_order, title, content) VALUES (?,?,?,?)", [id, i, `Exercise ${i + 1}`, content], c);
    }
  });
  return { ok: true };
});

export const DELETE = route<{ id: string }>({ roles: ["admin"] }, async ({ params }) => {
  const id = idParam(params.id);
  const r = await execute("DELETE FROM lessons WHERE id = ?", [id]);
  if (!r.affectedRows) throw notFound("Lesson not found");
  return { ok: true };
});
