import { z } from "zod";
import { route } from "@/lib/server/http";
import { assertCanViewStudent, requireStudent } from "@/lib/server/access";
import { studentDashboard } from "@/lib/server/stats";

const q = z.object({ studentId: z.coerce.number().int().positive().optional(), layout: z.string().max(30).optional() });

export const GET = route({ query: q }, async ({ user, query: qs }) => {
  let sid: number;
  if (qs.studentId && user.role !== "student") {
    await assertCanViewStudent(user, qs.studentId);
    sid = qs.studentId;
  } else sid = requireStudent(user);
  return studentDashboard(sid, qs.layout);
});
