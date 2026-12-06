import { z } from "zod";
import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { assertCanViewStudent, requireStudent } from "@/lib/server/access";

const q = z.object({ studentId: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().min(1).max(500).default(100) });

export const GET = route({ query: q }, async ({ user, query: qs }) => {
  let sid: number;
  if (qs.studentId && user.role !== "student") {
    await assertCanViewStudent(user, qs.studentId);
    sid = qs.studentId;
  } else sid = requireStudent(user);
  const attempts = await query(
    `SELECT a.id, a.title, a.layout, a.duration_seconds, a.elapsed_ms, a.gross_wpm, a.net_wpm, a.cpm, a.accuracy, a.total_errors, a.grade, a.created_at,
            c.certificate_no
       FROM test_attempts a LEFT JOIN certificates c ON c.attempt_id = a.id AND c.is_revoked = 0 AND c.status = 'issued'
      WHERE a.student_id = ? ORDER BY a.created_at DESC LIMIT ?`,
    [sid, qs.limit],
  );
  return { attempts };
});
