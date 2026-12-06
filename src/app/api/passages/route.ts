import { z } from "zod";
import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { passageFilter } from "@/lib/server/passages";
import { layoutSchema } from "@/lib/server/validation";

const q = z.object({ layout: layoutSchema.default("en-qwerty") });

/** Passage pool for offline practice (paragraph/random modes). */
export const GET = route({ query: q }, async ({ query: qs }) => {
  const f = passageFilter(qs.layout);
  const rows = await query(`SELECT id, title, difficulty, category, content FROM typing_passages WHERE is_active = 1 AND ${f.sql} ORDER BY id LIMIT 200`, f.params);
  return { passages: rows };
});
