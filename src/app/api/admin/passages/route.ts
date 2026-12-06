import { z } from "zod";
import { passageBody, passageColumns } from "@/lib/server/schemas";
import { route } from "@/lib/server/http";
import { execute, query } from "@/lib/server/db";

const q = z.object({ language: z.enum(["en", "hi"]).optional(), q: z.string().max(100).optional() });

export const GET = route({ roles: ["admin", "teacher"], query: q }, async ({ query: qs }) => {
  const where: string[] = ["1=1"];
  const params: string[] = [];
  if (qs.language) { where.push("language = ?"); params.push(qs.language); }
  if (qs.q) { where.push("(title LIKE ? OR category LIKE ?)"); params.push(`%${qs.q}%`, `%${qs.q}%`); }
  const passages = await query(
    `SELECT id, title, layout, language, difficulty, category, word_count, is_active, LEFT(content, 160) AS preview, updated_at
       FROM typing_passages WHERE ${where.join(" AND ")} ORDER BY language, difficulty, title`,
    params,
  );
  return { passages };
});

export const POST = route({ roles: ["admin"], body: passageBody }, async ({ user, body }) => {
  const c = passageColumns(body);
  const r = await execute(
    "INSERT INTO typing_passages (title, layout, language, difficulty, category, content, word_count, is_active, created_by) VALUES (?,?,?,?,?,?,?,?,?)",
    [body.title, c.layout, c.language, body.difficulty, body.category, body.content, c.word_count, body.is_active ? 1 : 0, user.id],
  );
  return { id: r.insertId };
});
