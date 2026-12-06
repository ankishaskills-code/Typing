import { z } from "zod";
import { route } from "@/lib/server/http";
import { listStudents } from "@/lib/server/students";

const q = z.object({ q: z.string().max(100).optional(), batch: z.string().max(80).optional() });

export const GET = route({ roles: ["teacher", "admin"], query: q }, async ({ user, query }) => ({ students: await listStudents(user, { ...query, status: "active" }) }));
