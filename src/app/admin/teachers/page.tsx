"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Modal, confirmAction } from "@/components/ui/Modal";
import { Empty, fmtDate, PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";

type Teacher = { id: number; user_id: number; name: string; username: string; email: string | null; is_active: number; phone: string | null; department: string | null; last_login_at: string | null; created_at: string; students: number };

function TeacherForm({ t, onDone, onCancel }: { t: Teacher | null; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: t?.name ?? "", username: t?.username ?? "", email: t?.email ?? "", password: "", phone: t?.phone ?? "", department: t?.department ?? "", is_active: t ? !!t.is_active : true });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const body: Record<string, unknown> = { name: f.name, username: f.username, email: f.email, phone: f.phone, department: f.department };
        if (f.password || !t) body.password = f.password;
        if (t) body.is_active = f.is_active;
        try {
          await api(t ? `/api/admin/teachers/${t.id}` : "/api/admin/teachers", { method: t ? "PATCH" : "POST", json: body });
          toast({ kind: "success", title: t ? "Teacher updated" : "Teacher account created" });
          onDone();
        } catch (err) { toast({ kind: "error", title: "Could not save", body: (err as Error).message }); }
        setBusy(false);
      }}
    >
      <div><label className="label" htmlFor="tf-name">Full name *</label><input id="tf-name" className="input" required minLength={2} value={f.name} onChange={set("name")} /></div>
      <div><label className="label" htmlFor="tf-user">Username *</label><input id="tf-user" className="input" required pattern="[A-Za-z0-9._\-]{3,40}" value={f.username} onChange={set("username")} autoComplete="off" /></div>
      <div><label className="label" htmlFor="tf-pass">{t ? "New password (leave blank to keep)" : "Password *"}</label><input id="tf-pass" className="input" type="password" required={!t} minLength={8} value={f.password} onChange={set("password")} autoComplete="new-password" /></div>
      <div><label className="label" htmlFor="tf-email">Email</label><input id="tf-email" className="input" type="email" value={f.email} onChange={set("email")} /></div>
      <div><label className="label" htmlFor="tf-phone">Phone</label><input id="tf-phone" className="input" value={f.phone} onChange={set("phone")} /></div>
      <div><label className="label" htmlFor="tf-dept">Department</label><input id="tf-dept" className="input" value={f.department} onChange={set("department")} /></div>
      {t && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Account active</label>}
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : t ? "Save" : "Create teacher"}</button></div>
    </form>
  );
}

export default function AdminTeachers() {
  const toast = useToast();
  const [rows, setRows] = useState<Teacher[] | null>(null);
  const [edit, setEdit] = useState<Teacher | null | "new">(null);
  const load = useCallback(() => api<{ teachers: Teacher[] }>("/api/admin/teachers").then((r) => setRows(r.teachers)), []);
  useEffect(() => { void load(); }, [load]);
  const remove = async (t: Teacher) => {
    if (!confirmAction(`Delete teacher ${t.name}? Their ${t.students} student(s) keep all data and become unassigned.`)) return;
    try { await api(`/api/admin/teachers/${t.id}`, { method: "DELETE" }); void load(); } catch (e) { toast({ kind: "error", title: "Failed", body: (e as Error).message }); }
  };
  return (
    <div>
      <PageHeader title="Teachers" subtitle="Teacher accounts. Assign students to a teacher from the Students page." actions={<button className="btn-primary" onClick={() => setEdit("new")}>+ Add teacher</button>} />
      {!rows ? <Spinner /> : !rows.length ? <Empty title="No teachers yet" /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Name</th><th>Department</th><th>Contact</th><th className="text-right">Students</th><th>Last login</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className={t.is_active ? "" : "opacity-60"}>
                  <td><div className="font-semibold">{t.name}</div><div className="muted text-xs">@{t.username}</div></td>
                  <td>{t.department ?? "—"}</td>
                  <td className="text-sm">{[t.email, t.phone].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="text-right tabular-nums"><Link className="hover:text-brand-600" href={`/admin/students`}>{t.students}</Link></td>
                  <td className="text-sm">{t.last_login_at ? fmtDate(t.last_login_at, true) : "never"}</td>
                  <td>{t.is_active ? <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">Active</span> : <span className="badge bg-slate-200 text-slate-700">Inactive</span>}</td>
                  <td className="whitespace-nowrap text-right"><button className="btn-ghost btn-sm" onClick={() => setEdit(t)}>Edit</button><button className="btn-ghost btn-sm text-rose-600" onClick={() => remove(t)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit === "new" ? "Add teacher" : "Edit teacher"} wide>
        {edit !== null && <TeacherForm t={edit === "new" ? null : edit} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); void load(); }} />}
      </Modal>
    </div>
  );
}
