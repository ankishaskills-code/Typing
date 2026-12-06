"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { confirmAction } from "@/components/ui/Modal";
import { Empty, fmtDate, GradeBadge, PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { downloadCertificateFor } from "@/lib/client/certificate";

type Cert = {
  id: number; certificate_no: string; issued_at: string; is_revoked: number; status: "issued" | "pending"; student_name: string; email: string | null; phone: string | null;
  self_registered: number; roll_no: string | null; title: string; net_wpm: number; accuracy: number; grade: string; attempt_id: number; issued_by_name: string | null;
};
type Filter = "all" | "pending" | "issued";

export default function AdminCertificates() {
  const toast = useToast();
  const [rows, setRows] = useState<Cert[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState<number | null>(null);
  const load = useCallback(() => api<{ certificates: Cert[] }>("/api/admin/certificates").then((r) => setRows(r.certificates)), []);
  useEffect(() => { void load(); }, [load]);
  const fail = (e: unknown) => toast({ kind: "error", title: "Failed", body: (e as Error).message });
  const toggle = async (c: Cert) => {
    if (!c.is_revoked && !confirmAction(`Revoke certificate ${c.certificate_no}? The verification page will show it as revoked.`)) return;
    try { await api(`/api/admin/certificates/${c.id}`, { method: "PATCH", json: { is_revoked: !c.is_revoked } }); void load(); } catch (e) { fail(e); }
  };
  const print = async (c: Cert) => {
    setBusy(c.id);
    try {
      await downloadCertificateFor(c.attempt_id);
      if (c.status === "pending") toast({ kind: "success", title: "Certificate issued", body: `${c.student_name}'s certificate is now valid and downloaded for printing.` });
      void load();
    } catch (e) { fail(e); }
    setBusy(null);
  };
  const reject = async (c: Cert) => {
    if (!confirmAction(`Reject ${c.student_name}'s certificate request? They can request again later.`)) return;
    try { await api(`/api/admin/certificates/${c.id}`, { method: "DELETE" }); void load(); } catch (e) { fail(e); }
  };
  const pendingCount = rows?.filter((r) => r.status === "pending").length ?? 0;
  const shown = rows?.filter((r) => (filter === "all" || r.status === filter) && (!q || `${r.certificate_no} ${r.student_name} ${r.roll_no ?? ""} ${r.phone ?? ""}`.toLowerCase().includes(q.toLowerCase()))) ?? [];
  return (
    <div>
      <PageHeader title="Certificates" subtitle="Certificates for qualifying test results. Self-registered students request one; approve it here, print it and hand it over." actions={<Link href="/admin/settings#certificate" className="btn-secondary">Certificate settings</Link>} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(["all", "pending", "issued"] as Filter[]).map((f) => (
          <button key={f} className={`btn-sm rounded-lg px-3 font-semibold ring-1 ${filter === f ? "bg-brand-600 text-white ring-brand-600" : "ring-slate-200 dark:ring-slate-700"}`} onClick={() => setFilter(f)} data-testid={`cert-filter-${f}`}>
            {f === "all" ? "All" : f === "pending" ? `Requests${pendingCount ? ` (${pendingCount})` : ""}` : "Issued"}
          </button>
        ))}
        <input className="input ml-auto max-w-xs" placeholder="Search number, student, phone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search certificates" />
      </div>
      {!rows ? <Spinner /> : !shown.length ? <Empty title={filter === "pending" ? "No pending requests" : "No certificates"} body="Students get a certificate from a qualifying test result." /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Number</th><th>Student</th><th>Test</th><th className="text-right">Net WPM</th><th className="text-right">Accuracy</th><th>Grade</th><th>Date</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id} className={c.is_revoked ? "opacity-60" : ""} data-testid="cert-row">
                  <td className="font-mono text-sm">{c.status === "issued" ? <Link href={`/verify/${c.certificate_no}`} target="_blank" className="hover:text-brand-600">{c.certificate_no}</Link> : <span className="muted">—</span>}</td>
                  <td>
                    {c.student_name}
                    {c.self_registered ? <span className="badge ml-1 bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300">Self sign-up</span> : null}
                    <div className="muted text-xs">{[c.roll_no, c.phone, c.email].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="text-sm"><Link href={`/results/${c.attempt_id}`} className="hover:text-brand-600">{c.title}</Link></td>
                  <td className="text-right tabular-nums">{c.net_wpm.toFixed(1)}</td>
                  <td className="text-right tabular-nums">{c.accuracy.toFixed(1)}%</td>
                  <td><GradeBadge grade={c.grade} /></td>
                  <td className="text-sm">{fmtDate(c.issued_at)}<div className="muted text-xs">{c.status === "pending" ? "requested" : c.issued_by_name}</div></td>
                  <td>
                    {c.is_revoked ? <span className="badge bg-rose-100 text-rose-800">Revoked</span>
                      : c.status === "pending" ? <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">Requested</span>
                      : <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">Valid</span>}
                  </td>
                  <td className="whitespace-nowrap">
                    {c.status === "pending" ? (
                      <>
                        <button className="btn-primary btn-sm" onClick={() => print(c)} disabled={busy === c.id} data-testid="cert-approve">{busy === c.id ? "…" : "Approve & print"}</button>
                        <button className="btn-ghost btn-sm text-rose-600" onClick={() => reject(c)}>Reject</button>
                      </>
                    ) : (
                      <>
                        {!c.is_revoked && <button className="btn-ghost btn-sm" onClick={() => print(c)} disabled={busy === c.id}>{busy === c.id ? "…" : "🖨 Print"}</button>}
                        <button className={`btn-ghost btn-sm ${c.is_revoked ? "" : "text-rose-600"}`} onClick={() => toggle(c)}>{c.is_revoked ? "Restore" : "Revoke"}</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
