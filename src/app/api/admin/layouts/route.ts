import { z } from "zod";
import { route, badRequest } from "@/lib/server/http";
import { execute, query, queryOne } from "@/lib/server/db";
import { layoutSchema } from "@/lib/server/validation";
import { getSettings } from "@/lib/server/settings";

export const GET = route({ roles: ["admin"] }, async () => {
  const layouts = await query(
    `SELECT kl.*, (SELECT COUNT(*) FROM lessons l WHERE l.layout = kl.code) AS lessons,
            (SELECT COUNT(*) FROM typing_tests t WHERE t.layout = kl.code) AS tests,
            (SELECT COUNT(*) FROM typing_statistics s WHERE s.layout = kl.code) AS sessions
       FROM keyboard_layouts kl ORDER BY kl.sort_order`,
  );
  return { layouts };
});

const body = z.object({ code: layoutSchema, is_enabled: z.boolean() });

export const PATCH = route({ roles: ["admin"], body }, async ({ body }) => {
  if (!body.is_enabled) {
    const s = await getSettings();
    if (s.default_layout === body.code) throw badRequest("The default layout cannot be disabled. Change the default in Settings first.");
    const n = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM keyboard_layouts WHERE is_enabled = 1 AND code <> ?", [body.code]);
    if (!n?.n) throw badRequest("At least one layout must remain enabled");
  }
  await execute("UPDATE keyboard_layouts SET is_enabled = ? WHERE code = ?", [body.is_enabled ? 1 : 0, body.code]);
  return { ok: true };
});
