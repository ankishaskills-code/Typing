import "server-only";
import { query } from "./db";

/** SQL condition selecting passages usable with a layout. */
export function passageFilter(layout: string): { sql: string; params: string[] } {
  if (layout.startsWith("en-")) return { sql: "language = 'en'", params: [] };
  if (layout === "hi-krutidev") return { sql: "language = 'hi'", params: [] };
  return { sql: "language = 'hi' AND layout <> 'hi-krutidev'", params: [] };
}

/** Random passage text, extended with more passages until it is at least `minChars` long. */
export async function randomPassageText(layout: string, minChars: number, difficulty?: string | null, firstId?: number | null) {
  const f = passageFilter(layout);
  const params: (string | number)[] = [...f.params];
  let where = `is_active = 1 AND ${f.sql}`;
  if (difficulty) {
    where += " AND difficulty = ?";
    params.push(difficulty);
  }
  let rows = await query<{ id: number; title: string; content: string }>(`SELECT id, title, content FROM typing_passages WHERE ${where} ORDER BY RAND() LIMIT 40`, params);
  if (!rows.length && difficulty) rows = await query(`SELECT id, title, content FROM typing_passages WHERE is_active = 1 AND ${f.sql} ORDER BY RAND() LIMIT 40`, f.params);
  if (firstId) {
    const first = await query<{ id: number; title: string; content: string }>("SELECT id, title, content FROM typing_passages WHERE id = ?", [firstId]);
    rows = [...first, ...rows.filter((r) => r.id !== firstId)];
  }
  if (!rows.length) return { title: "Practice", text: "", passageIds: [] as number[] };
  const parts: string[] = [];
  const ids: number[] = [];
  let len = 0;
  let i = 0;
  while (len < minChars && i < 400) {
    const r = rows[i % rows.length];
    parts.push(r.content.trim());
    ids.push(r.id);
    len += r.content.length + 1;
    i++;
  }
  return { title: rows[0].title, text: parts.join(" "), passageIds: ids };
}
