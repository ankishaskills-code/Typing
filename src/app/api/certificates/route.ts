import { z } from "zod";
import crypto from "crypto";
import { route, notFound, forbidden, HttpError } from "@/lib/server/http";
import { execute, queryOne } from "@/lib/server/db";
import { assertCanViewStudent } from "@/lib/server/access";
import { getSettings } from "@/lib/server/settings";

const body = z.object({ attemptId: z.number().int().positive() });

/**
 * Get (or request) the certificate for a test result.
 * - Students created by the institute, teachers and admins: the certificate is issued at once.
 * - Self-registered students: a request is recorded (status "pending"); only an admin can issue it,
 *   and the student never receives the certificate number or a downloadable certificate.
 */
export const POST = route({ body }, async ({ user, body }) => {
  const a = await queryOne<{ id: number; student_id: number; net_wpm: number; accuracy: number; duration_seconds: number; self_registered: number }>(
    `SELECT a.id, a.student_id, a.net_wpm, a.accuracy, a.duration_seconds, s.self_registered
       FROM test_attempts a JOIN students s ON s.id = a.student_id WHERE a.id = ?`,
    [body.attemptId],
  );
  if (!a) throw notFound("Result not found");
  await assertCanViewStudent(user, a.student_id);
  const selfRegistered = !!a.self_registered;
  const existing = await queryOne<{ id: number; certificate_no: string; is_revoked: number; status: "issued" | "pending" }>(
    "SELECT id, certificate_no, is_revoked, status FROM certificates WHERE attempt_id = ?",
    [a.id],
  );
  if (existing?.is_revoked) throw new HttpError(403, "The certificate for this result was revoked by the institute");

  if (selfRegistered && user.role !== "admin") {
    if (user.role !== "student") throw forbidden("Certificates for self-registered students are issued by the admin");
    if (existing) return { status: existing.status };
    await assertEligible(a);
    await execute("INSERT INTO certificates (certificate_no, student_id, attempt_id, issued_by, status) VALUES (?,?,?,NULL,'pending')", [newNumber(), a.student_id, a.id]);
    return { status: "pending" };
  }

  if (existing) {
    if (existing.status === "pending") {
      await execute("UPDATE certificates SET status = 'issued', issued_by = ?, issued_at = UTC_TIMESTAMP() WHERE id = ?", [user.id, existing.id]);
    }
    return { status: "issued", certificateNo: existing.certificate_no };
  }
  await assertEligible(a);
  const no = newNumber();
  await execute("INSERT INTO certificates (certificate_no, student_id, attempt_id, issued_by, status) VALUES (?,?,?,?,'issued')", [no, a.student_id, a.id, user.id]);
  return { status: "issued", certificateNo: no };
});

function newNumber() {
  return `TM-${new Date().getUTCFullYear()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

async function assertEligible(a: { net_wpm: number; accuracy: number; duration_seconds: number }) {
  const s = await getSettings();
  if (a.net_wpm < s.certificate_min_wpm || a.accuracy < s.certificate_min_accuracy || a.duration_seconds < s.certificate_min_duration) {
    throw new HttpError(422, `Certificate requires at least ${s.certificate_min_wpm} net WPM, ${s.certificate_min_accuracy}% accuracy and a test of ${Math.round(s.certificate_min_duration / 60)} minute(s) or longer`);
  }
}
