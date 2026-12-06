import { route, idParam, notFound } from "@/lib/server/http";
import { execute, queryOne } from "@/lib/server/db";
import { passageBody, passageColumns } from "@/lib/server/schemas";

export const GET = route<{ id: string }>({ roles: ["admin", "teacher"] }, async ({ params }) => {
  const p = await queryOne("SELECT * FROM typing_passages WHERE id = ?", [idParam(params.id)]);
  if (!p) throw notFound("Passage not found");
  return { passage: p };
});

export const PUT = route<{ id: string }, typeof passageBody>({ roles: ["admin"], body: passageBody }, async ({ params, body }) => {
  const id = idParam(params.id);
  const c = passageColumns(body);
  const r = await execute(
    "UPDATE typing_passages SET title = ?, layout = ?, language = ?, difficulty = ?, category = ?, content = ?, word_count = ?, is_active = ? WHERE id = ?",
    [body.title, c.layout, c.language, body.difficulty, body.category, body.content, c.word_count, body.is_active ? 1 : 0, id],
  );
  if (!r.affectedRows) throw notFound("Passage not found");
  return { ok: true };
});

export const DELETE = route<{ id: string }>({ roles: ["admin"] }, async ({ params }) => {
  const r = await execute("DELETE FROM typing_passages WHERE id = ?", [idParam(params.id)]);
  if (!r.affectedRows) throw notFound("Passage not found");
  return { ok: true };
});
