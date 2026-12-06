"use client";
import { api } from "./api";
import { downloadCertificatePdf, type AttemptForPdf } from "./pdf";

type AttemptData = {
  attempt: AttemptForPdf;
  institute: { name: string; address: string; logo: string };
  certificate: { title: string; signatory: string; signatory_title: string };
};

/**
 * Issue (if needed) and download the certificate PDF for a test result.
 * Used by staff and by institute-created students; self-registered students only request one.
 */
export async function downloadCertificateFor(attemptId: number, loaded?: AttemptData): Promise<string> {
  const data = loaded ?? (await api<AttemptData>(`/api/attempts/${attemptId}`));
  const r = await api<{ status: "issued" | "pending"; certificateNo?: string }>("/api/certificates", { method: "POST", json: { attemptId } });
  if (r.status !== "issued" || !r.certificateNo) throw new Error("The certificate has not been issued yet.");
  const v = await api<{ certificate: { issued_at: string } }>(`/api/certificates/${r.certificateNo}`);
  const a = data.attempt;
  await downloadCertificatePdf(
    {
      certificate_no: r.certificateNo, student_name: a.student_name, net_wpm: a.net_wpm, gross_wpm: a.gross_wpm, accuracy: a.accuracy, grade: a.grade,
      layout_name: a.layout_name, duration_seconds: a.duration_seconds, test_date: a.created_at, issued_at: v.certificate.issued_at,
    },
    { name: data.institute.name, address: data.institute.address, logo: data.institute.logo },
    data.certificate,
    `${location.origin}/verify/${r.certificateNo}`,
  );
  return r.certificateNo;
}
