import { z } from "zod";
import { route } from "@/lib/server/http";
import { requireStudent } from "@/lib/server/access";
import { weakKeys } from "@/lib/server/stats";
import { layoutSchema } from "@/lib/server/validation";

const q = z.object({ layout: layoutSchema.default("en-qwerty") });

export const GET = route({ query: q }, async ({ user, query: qs }) => {
  const sid = requireStudent(user);
  const k = await weakKeys(sid, qs.layout, 8);
  return { weak: k.weak, strong: k.strong };
});
