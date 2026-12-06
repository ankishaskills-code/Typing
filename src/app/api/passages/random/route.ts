import { z } from "zod";
import { route } from "@/lib/server/http";
import { randomPassageText } from "@/lib/server/passages";
import { layoutSchema } from "@/lib/server/validation";

const q = z.object({
  layout: layoutSchema.default("en-qwerty"),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  minChars: z.coerce.number().int().min(50).max(60000).default(400),
});

export const GET = route({ query: q }, async ({ query }) => randomPassageText(query.layout, query.minChars, query.difficulty));
