import { z } from "zod";
import crypto from "crypto";
import { route, notFound, HttpError } from "@/lib/server/http";
import { execute, queryOne } from "@/lib/server/db";
import { assertCanViewStudent } from "@/lib/server/access";
import { getSettings } from "@/lib/server/settings";

const body = z.object({ attemptId: z.number().int().positive() });

export const POST = route({ body }, async ({ user, body }) => {
  const a = await queryOne<{ id: number; student_id: number; net_wpm: number; accuracy: number; duration_seconds: number; elapsed_ms: number }>(
    "SELECT id, student_id, net_wpm, accuracy, duration_seconds, elapsed_ms FROM test_attempts WHERE id = ?",
    [body.attemptId],
  );
  if (!a) throw notFound("Result not found");
  await assertCanViewStudent(user, a.student_id);
  const existing = await queryOne<{ certificate_no: string; is_revoked: number }>("SELECT certificate_no, is_revoked FROM certificates WHERE attempt_id = ?", [a.id]);
  if (existing && !existing.is_revoked) return { certificateNo: existing.certificate_no };
  if (existing?.is_revoked) throw new HttpError(403, "The certificate for this result was revoked by the institute");
  const s = await getSettings();
  if (a.net_wpm < s.certificate_min_wpm || a.accuracy < s.certificate_min_accuracy || a.duration_seconds < s.certificate_min_duration) {
    throw new HttpError(422, `Certificate requires at least ${s.certificate_min_wpm} net WPM, ${s.certificate_min_accuracy}% accuracy and a test of ${Math.round(s.certificate_min_duration / 60)} minute(s) or longer`);
  }
  const no = `TM-${new Date().getUTCFullYear()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  await execute("INSERT INTO certificates (certificate_no, student_id, attempt_id, issued_by) VALUES (?,?,?,?)", [no, a.student_id, a.id, user.id]);
  return { certificateNo: no };
});
