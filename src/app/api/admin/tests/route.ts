import { z } from "zod";
import { testBody } from "@/lib/server/schemas";
import { route } from "@/lib/server/http";
import { execute, query } from "@/lib/server/db";
import { layoutSchema } from "@/lib/server/validation";

export const GET = route({ roles: ["admin", "teacher"] }, async () => {
  const tests = await query(
    `SELECT t.*, kl.name AS layout_name, p.title AS passage_title,
            (SELECT COUNT(*) FROM test_attempts a WHERE a.test_id = t.id) AS attempts,
            (SELECT ROUND(AVG(net_wpm),1) FROM test_attempts a WHERE a.test_id = t.id) AS avg_wpm
       FROM typing_tests t JOIN keyboard_layouts kl ON kl.code = t.layout LEFT JOIN typing_passages p ON p.id = t.passage_id
      ORDER BY kl.sort_order, t.duration_seconds`,
  );
  return { tests };
});

export const POST = route({ roles: ["admin"], body: testBody }, async ({ user, body }) => {
  const r = await execute(
    "INSERT INTO typing_tests (title, description, layout, duration_seconds, passage_id, difficulty, allow_backspace, is_active, created_by) VALUES (?,?,?,?,?,?,?,?,?)",
    [body.title, body.description ?? null, body.layout, body.duration_seconds, body.passage_id ?? null, body.difficulty ?? null, body.allow_backspace ? 1 : 0, body.is_active ? 1 : 0, user.id],
  );
  return { id: r.insertId };
});
