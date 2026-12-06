import { z } from "zod";
import { route, badRequest } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { listStudents } from "@/lib/server/students";
import { idList } from "@/lib/server/validation";

const q = z.object({ ids: idList });

export const GET = route({ roles: ["admin", "teacher"], query: q }, async ({ user, query: qs }) => {
  if (!qs.ids.length) throw badRequest("Select at least one student");
  if (qs.ids.length > 10) throw badRequest("Compare at most 10 students at a time");
  const students = await listStudents(user, { ids: qs.ids }); // scope-checked
  const allowed = (students as { id: number }[]).map((s) => s.id);
  if (!allowed.length) return { students: [], trend: [] };
  const trend = await query(
    `SELECT student_id, DATE_FORMAT(created_at, '%Y-%m-%d') AS d, ROUND(AVG(net_wpm),1) AS wpm, ROUND(AVG(accuracy),1) AS accuracy
       FROM typing_statistics WHERE student_id IN (${allowed.map(() => "?").join(",")}) AND created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY
      GROUP BY student_id, d ORDER BY d`,
    allowed,
  );
  return { students, trend };
});
