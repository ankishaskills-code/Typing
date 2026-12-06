import { z } from "zod";
import { lessonBody } from "@/lib/server/schemas";
import { route } from "@/lib/server/http";
import { execute, query, transaction } from "@/lib/server/db";
import { layoutSchema } from "@/lib/server/validation";

export const GET = route({ roles: ["admin", "teacher"] }, async () => {
  const lessons = await query(
    `SELECT l.id, l.slug, l.title, l.level, l.layout, l.sort_order, l.min_accuracy, l.min_wpm, l.is_active, l.updated_at,
            (SELECT COUNT(*) FROM lesson_contents c WHERE c.lesson_id = l.id) AS exercises,
            (SELECT COUNT(*) FROM student_progress p WHERE p.lesson_id = l.id AND p.status = 'completed') AS completions
       FROM lessons l JOIN keyboard_layouts kl ON kl.code = l.layout
      ORDER BY kl.sort_order, FIELD(l.level, 'beginner','intermediate','advanced'), l.sort_order`,
  );
  return { lessons };
});

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "lesson";

export const POST = route({ roles: ["admin"], body: lessonBody }, async ({ user, body }) => {
  const id = await transaction(async (c) => {
    const slug = `${slugify(body.title)}-${Date.now().toString(36)}`;
    const r = await execute(
      `INSERT INTO lessons (slug, title, level, layout, sort_order, instructions, focus_keys, min_accuracy, min_wpm, stop_on_error, auto_indent, is_active, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [slug, body.title, body.level, body.layout, body.sort_order, body.instructions, body.focus_keys ?? null, body.min_accuracy, body.min_wpm,
        body.stop_on_error ? 1 : 0, body.auto_indent ? 1 : 0, body.is_active ? 1 : 0, user.id],
      c,
    );
    for (const [i, content] of body.exercises.entries()) {
      await execute("INSERT INTO lesson_contents (lesson_id, sort_order, title, content) VALUES (?,?,?,?)", [r.insertId, i, `Exercise ${i + 1}`, content], c);
    }
    return r.insertId;
  });
  return { id };
});
