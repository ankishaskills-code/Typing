import { route, notFound } from "@/lib/server/http";
import { queryOne } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";

/** Public certificate verification: exposes only what is printed on the certificate. */
export const GET = route<{ no: string }>({ roles: "public" }, async ({ params }) => {
  const no = String(params.no ?? "").toUpperCase().slice(0, 40);
  const c = await queryOne(
    `SELECT c.certificate_no, c.issued_at, c.is_revoked, u.name AS student_name, a.title, a.layout, kl.name AS layout_name, a.duration_seconds,
            a.net_wpm, a.gross_wpm, a.accuracy, a.grade, a.created_at AS test_date, a.id AS attempt_id
       FROM certificates c JOIN students s ON s.id = c.student_id JOIN users u ON u.id = s.user_id
       JOIN test_attempts a ON a.id = c.attempt_id JOIN keyboard_layouts kl ON kl.code = a.layout
      WHERE c.certificate_no = ? AND c.status = 'issued'`,
    [no],
  );
  if (!c) throw notFound("No certificate with this number");
  const s = await getSettings();
  return {
    certificate: c,
    institute: { name: s.institute_name, address: s.institute_address, logo: s.institute_logo },
    template: { title: s.certificate_title, signatory: s.certificate_signatory, signatory_title: s.certificate_signatory_title },
  };
});
