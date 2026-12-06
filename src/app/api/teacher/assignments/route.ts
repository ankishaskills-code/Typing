import { z } from "zod";
import { route, badRequest, notFound } from "@/lib/server/http";
import { execute, query, queryOne, transaction } from "@/lib/server/db";
import { studentScope } from "@/lib/server/students";
import { assertCanViewStudent } from "@/lib/server/access";
import { updateAssignments } from "@/lib/server/sessions";
import { getSettings } from "@/lib/server/settings";

export const GET = route({ roles: ["teacher", "admin"] }, async ({ user }) => {
  const scope = studentScope(user);
  const assignments = await query(
    `SELECT a.*, u.name AS student_name, s.roll_no, s.batch, l.title AS lesson_title, t.title AS test_title, bu.name AS assigned_by_name
       FROM assignments a JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id
       LEFT JOIN lessons l ON l.id = a.lesson_id LEFT JOIN typing_tests t ON t.id = a.test_id JOIN users bu ON bu.id = a.assigned_by
      WHERE ${scope.sql} ORDER BY a.status = 'completed', a.created_at DESC LIMIT 1000`,
    scope.params,
  );
  return { assignments };
});

const body = z
  .object({
    studentIds: z.array(z.number().int().positive()).min(1).max(500),
    type: z.enum(["lesson", "test", "practice_target"]),
    lessonId: z.number().int().positive().optional(),
    testId: z.number().int().positive().optional(),
    target_wpm: z.number().int().min(0).max(200).optional(),
    target_accuracy: z.number().int().min(0).max(100).optional(),
    target_minutes: z.number().int().min(0).max(600).optional(),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .refine((b) => b.type !== "lesson" || b.lessonId, { message: "Choose a lesson", path: ["lessonId"] })
  .refine((b) => b.type !== "test" || b.testId, { message: "Choose a test", path: ["testId"] })
  .refine((b) => b.type !== "practice_target" || (b.target_minutes ?? 0) > 0 || (b.target_wpm ?? 0) > 0, { message: "Set minutes or a WPM target", path: ["target_minutes"] });

export const POST = route({ roles: ["teacher", "admin"], body }, async ({ user, body }) => {
  for (const sid of body.studentIds) await assertCanViewStudent(user, sid);
  if (body.lessonId && !(await queryOne("SELECT id FROM lessons WHERE id = ?", [body.lessonId]))) throw notFound("Lesson not found");
  if (body.testId && !(await queryOne("SELECT id FROM typing_tests WHERE id = ?", [body.testId]))) throw notFound("Test not found");
  if (body.type === "lesson" && body.testId) throw badRequest("A lesson assignment cannot have a test");
  const off = (await getSettings()).utc_offset;
  await transaction(async (c) => {
    for (const sid of body.studentIds) {
      await execute(
        `INSERT INTO assignments (assigned_by, student_id, type, lesson_id, test_id, target_wpm, target_accuracy, target_minutes, notes, due_date)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [user.id, sid, body.type, body.type === "lesson" ? body.lessonId! : null, body.type === "test" ? body.testId! : null,
          body.target_wpm ?? null, body.target_accuracy ?? null, body.type === "practice_target" ? body.target_minutes ?? null : null,
          body.notes ?? null, body.due_date ?? null],
        c,
      );
    }
  });
  // a lesson that is already completed counts immediately
  for (const sid of body.studentIds) await updateAssignments(sid, off);
  return { ok: true, created: body.studentIds.length };
});
