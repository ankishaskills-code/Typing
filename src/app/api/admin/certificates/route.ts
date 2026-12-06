import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";

export const GET = route({ roles: ["admin"] }, async () => {
  const certificates = await query(
    `SELECT c.id, c.certificate_no, c.issued_at, c.is_revoked, c.status, u.name AS student_name, u.email, s.phone, s.self_registered, s.roll_no, a.title, a.net_wpm, a.accuracy, a.grade, a.id AS attempt_id,
            iu.name AS issued_by_name
       FROM certificates c JOIN students s ON s.id = c.student_id JOIN users u ON u.id = s.user_id
       JOIN test_attempts a ON a.id = c.attempt_id LEFT JOIN users iu ON iu.id = c.issued_by
      ORDER BY c.status = 'pending' DESC, c.issued_at DESC LIMIT 1000`,
  );
  return { certificates };
});
