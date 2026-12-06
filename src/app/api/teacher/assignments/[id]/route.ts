import { route, idParam, notFound } from "@/lib/server/http";
import { execute, queryOne } from "@/lib/server/db";
import { assertCanViewStudent } from "@/lib/server/access";

export const DELETE = route<{ id: string }>({ roles: ["teacher", "admin"] }, async ({ user, params }) => {
  const id = idParam(params.id);
  const a = await queryOne<{ student_id: number }>("SELECT student_id FROM assignments WHERE id = ?", [id]);
  if (!a) throw notFound("Assignment not found");
  await assertCanViewStudent(user, a.student_id);
  await execute("DELETE FROM assignments WHERE id = ?", [id]);
  return { ok: true };
});
