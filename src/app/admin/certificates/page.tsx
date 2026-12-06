"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { confirmAction } from "@/components/ui/Modal";
import { Empty, fmtDate, GradeBadge, PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";

type Cert = { id: number; certificate_no: string; issued_at: string; is_revoked: number; student_name: string; roll_no: string | null; title: string; net_wpm: number; accuracy: number; grade: string; attempt_id: number; issued_by_name: string | null };

export default function AdminCertificates() {
  const toast = useToast();
  const [rows, setRows] = useState<Cert[] | null>(null);
  const [q, setQ] = useState("");
  const load = useCallback(() => api<{ certificates: Cert[] }>("/api/admin/certificates").then((r) => setRows(r.certificates)), []);
  useEffect(() => { void load(); }, [load]);
  const toggle = async (c: Cert) => {
    if (!c.is_revoked && !confirmAction(`Revoke certificate ${c.certificate_no}? The verification page will show it as revoked.`)) return;
    try { await api(`/api/admin/certificates/${c.id}`, { method: "PATCH", json: { is_revoked: !c.is_revoked } }); void load(); } catch (e) { toast({ kind: "error", title: "Failed", body: (e as Error).message }); }
  };
  const shown = rows?.filter((r) => !q || `${r.certificate_no} ${r.student_name} ${r.roll_no ?? ""}`.toLowerCase().includes(q.toLowerCase())) ?? [];
  return (
    <div>
      <PageHeader title="Certificates" subtitle="Certificates issued for qualifying test results. Template and eligibility rules are in Settings." actions={<Link href="/admin/settings#certificate" className="btn-secondary">Certificate settings</Link>} />
      <input className="input mb-3 max-w-xs" placeholder="Search number or student…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search certificates" />
      {!rows ? <Spinner /> : !shown.length ? <Empty title="No certificates" body="Students get a certificate from a qualifying test result." /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Number</th><th>Student</th><th>Test</th><th className="text-right">Net WPM</th><th className="text-right">Accuracy</th><th>Grade</th><th>Issued</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id} className={c.is_revoked ? "opacity-60" : ""}>
                  <td className="font-mono text-sm"><Link href={`/verify/${c.certificate_no}`} target="_blank" className="hover:text-brand-600">{c.certificate_no}</Link></td>
                  <td>{c.student_name}<div className="muted text-xs">{c.roll_no}</div></td>
                  <td className="text-sm"><Link href={`/results/${c.attempt_id}`} className="hover:text-brand-600">{c.title}</Link></td>
                  <td className="text-right tabular-nums">{c.net_wpm.toFixed(1)}</td>
                  <td className="text-right tabular-nums">{c.accuracy.toFixed(1)}%</td>
                  <td><GradeBadge grade={c.grade} /></td>
                  <td className="text-sm">{fmtDate(c.issued_at)}<div className="muted text-xs">{c.issued_by_name}</div></td>
                  <td>{c.is_revoked ? <span className="badge bg-rose-100 text-rose-800">Revoked</span> : <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">Valid</span>}</td>
                  <td><button className={`btn-ghost btn-sm ${c.is_revoked ? "" : "text-rose-600"}`} onClick={() => toggle(c)}>{c.is_revoked ? "Restore" : "Revoke"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
