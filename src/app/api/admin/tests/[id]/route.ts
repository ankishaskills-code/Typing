import { route, idParam, notFound } from "@/lib/server/http";
import { execute } from "@/lib/server/db";
import { testBody } from "@/lib/server/schemas";

export const PUT = route<{ id: string }, typeof testBody>({ roles: ["admin"], body: testBody }, async ({ params, body }) => {
  const r = await execute(
    "UPDATE typing_tests SET title = ?, description = ?, layout = ?, duration_seconds = ?, passage_id = ?, difficulty = ?, allow_backspace = ?, is_active = ? WHERE id = ?",
    [body.title, body.description ?? null, body.layout, body.duration_seconds, body.passage_id ?? null, body.difficulty ?? null, body.allow_backspace ? 1 : 0, body.is_active ? 1 : 0, idParam(params.id)],
  );
  if (!r.affectedRows) throw notFound("Test not found");
  return { ok: true };
});

export const DELETE = route<{ id: string }>({ roles: ["admin"] }, async ({ params }) => {
  const r = await execute("DELETE FROM typing_tests WHERE id = ?", [idParam(params.id)]);
  if (!r.affectedRows) throw notFound("Test not found");
  return { ok: true };
});
