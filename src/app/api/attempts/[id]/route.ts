import { route, idParam, notFound } from "@/lib/server/http";
import { queryOne } from "@/lib/server/db";
import { assertCanViewStudent } from "@/lib/server/access";
import { getSettings } from "@/lib/server/settings";

export const GET = route<{ id: string }>({}, async ({ user, params }) => {
  const id = idParam(params.id);
  const attempt = await queryOne<{ student_id: number } & Record<string, unknown>>(
    `SELECT a.*, u.name AS student_name, s.roll_no, s.batch, kl.name AS layout_name, c.certificate_no, c.issued_at AS certificate_issued_at
       FROM test_attempts a JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id
       JOIN keyboard_layouts kl ON kl.code = a.layout
       LEFT JOIN certificates c ON c.attempt_id = a.id AND c.is_revoked = 0
      WHERE a.id = ?`,
    [id],
  );
  if (!attempt) throw notFound("Result not found");
  await assertCanViewStudent(user, attempt.student_id);
  const s = await getSettings();
  return {
    attempt,
    institute: { name: s.institute_name, address: s.institute_address, logo: s.institute_logo, app_name: s.app_name },
    certificate: {
      title: s.certificate_title, signatory: s.certificate_signatory, signatory_title: s.certificate_signatory_title,
      min_wpm: s.certificate_min_wpm, min_accuracy: s.certificate_min_accuracy, min_duration: s.certificate_min_duration,
    },
  };
});
