"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { downloadCertificatePdf } from "@/lib/client/pdf";

type V = {
  certificate: { certificate_no: string; issued_at: string; is_revoked: number; student_name: string; title: string; layout_name: string; duration_seconds: number; net_wpm: number; gross_wpm: number; accuracy: number; grade: string; test_date: string };
  institute: { name: string; address: string; logo: string };
  template: { title: string; signatory: string; signatory_title: string };
};

/** Public page: anyone holding a certificate number can check it is genuine. */
export default function VerifyPage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = use(params);
  const [data, setData] = useState<V | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<V>(`/api/certificates/${encodeURIComponent(no)}`).then(setData).catch((e) => setError(e.message)); }, [no]);
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="card w-full max-w-lg p-8 text-center">
        {!data && !error && <p className="muted">Checking certificate…</p>}
        {error && (
          <>
            <div className="text-5xl">❌</div>
            <h1 className="mt-3 text-xl font-bold">Certificate not found</h1>
            <p className="muted mt-2 text-sm">No certificate with number <b>{no}</b> exists. Check the number printed on the certificate.</p>
          </>
        )}
        {data && (() => {
          const c = data.certificate;
          const valid = !c.is_revoked;
          return (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {data.institute.logo && <img src={data.institute.logo} alt="" className="mx-auto mb-3 h-16 w-16 object-contain" />}
              <div className="text-sm font-semibold text-slate-500">{data.institute.name}</div>
              <div className={`mx-auto mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold ${valid ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300" : "bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300"}`} data-testid="verify-status">
                {valid ? "✓ Valid certificate" : "✕ Revoked certificate"}
              </div>
              <h1 className="mt-4 text-2xl font-bold">{c.student_name}</h1>
              <p className="muted text-sm">{data.template.title}</p>
              <dl className="mt-6 grid grid-cols-2 gap-3 text-left text-sm">
                {[
                  ["Certificate no.", c.certificate_no], ["Issued", new Date(c.issued_at).toLocaleDateString()],
                  ["Test", c.title], ["Layout", c.layout_name], ["Duration", `${+(c.duration_seconds / 60).toFixed(1)} min`], ["Test date", new Date(c.test_date).toLocaleDateString()],
                  ["Net speed", `${c.net_wpm.toFixed(1)} WPM`], ["Accuracy", `${c.accuracy.toFixed(1)}%`],
                ].map(([l, v]) => <div key={l} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><dt className="muted text-xs">{l}</dt><dd className="font-semibold">{v}</dd></div>)}
              </dl>
              {valid && (
                <button className="btn-secondary mt-6" onClick={() => downloadCertificatePdf({ ...c, issued_at: c.issued_at }, data.institute, data.template, location.href)}>⬇ Download certificate</button>
              )}
            </>
          );
        })()}
        <div className="mt-6"><Link href="/login" className="text-xs text-slate-400 hover:underline">Sign in</Link></div>
      </div>
    </main>
  );
}
