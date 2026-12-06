import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { requireStudent } from "@/lib/server/access";

export const GET = route({ roles: ["student"] }, async ({ user }) => {
  const sid = requireStudent(user);
  const rows = await query(
    `SELECT a.id, a.type, a.status, a.due_date, a.notes, a.target_wpm, a.target_accuracy, a.target_minutes, a.created_at, a.completed_at,
            a.lesson_id, l.title AS lesson_title, a.test_id, t.title AS test_title, u.name AS assigned_by_name
       FROM assignments a LEFT JOIN lessons l ON l.id = a.lesson_id LEFT JOIN typing_tests t ON t.id = a.test_id JOIN users u ON u.id = a.assigned_by
      WHERE a.student_id = ? ORDER BY a.status = 'completed', a.due_date IS NULL, a.due_date, a.created_at DESC`,
    [sid],
  );
  return { assignments: rows };
});
