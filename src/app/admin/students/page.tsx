"use client";
import { useCallback, useEffect, useState } from "react";
import { StudentForm } from "@/components/staff/StudentForm";
import { StudentTable, type StudentRow } from "@/components/staff/StudentTable";
import { Modal, confirmAction } from "@/components/ui/Modal";
import { PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";

export default function AdminStudents() {
  const toast = useToast();
  const [rows, setRows] = useState<StudentRow[] | null>(null);
  const [status, setStatus] = useState<"" | "active" | "inactive">("");
  const [edit, setEdit] = useState<StudentRow | null | "new">(null);
  const load = useCallback(() => api<{ students: StudentRow[] }>(`/api/admin/students${status ? `?status=${status}` : ""}`).then((r) => setRows(r.students)), [status]);
  useEffect(() => { void load(); }, [load]);

  const toggle = async (s: StudentRow) => {
    try {
      await api(`/api/admin/students/${s.id}`, { method: "PATCH", json: { is_active: !s.is_active } });
      toast({ kind: "success", title: s.is_active ? `${s.name} deactivated` : `${s.name} activated` });
      void load();
    } catch (e) { toast({ kind: "error", title: "Failed", body: (e as Error).message }); }
  };
  const remove = async (s: StudentRow) => {
    if (!confirmAction(`Permanently delete ${s.name} and ALL of their results, progress and certificates? This cannot be undone. (Deactivate instead to keep the history.)`)) return;
    try {
      await api(`/api/admin/students/${s.id}`, { method: "DELETE" });
      toast({ kind: "success", title: "Student deleted" });
      void load();
    } catch (e) { toast({ kind: "error", title: "Failed", body: (e as Error).message }); }
  };

  return (
    <div>
      <PageHeader
        title="Students"
        subtitle="Create accounts, assign teachers and batches, reset passwords and deactivate students."
        actions={
          <div className="flex gap-2">
            <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status"><option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
            <button className="btn-primary" onClick={() => setEdit("new")} data-testid="add-student">+ Add student</button>
          </div>
        }
      />
      {!rows ? <Spinner /> : (
        <StudentTable
          rows={rows}
          base="/admin/students"
          showTeacher
          actions={(s) => (
            <div className="flex justify-end gap-1">
              <button className="btn-ghost btn-sm" onClick={() => setEdit(s)}>Edit</button>
              <button className="btn-ghost btn-sm" onClick={() => toggle(s)}>{s.is_active ? "Deactivate" : "Activate"}</button>
              <button className="btn-ghost btn-sm text-rose-600" onClick={() => remove(s)}>Delete</button>
            </div>
          )}
        />
      )}
      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit === "new" ? "Add student" : `Edit ${edit?.name ?? ""}`} wide>
        {edit !== null && <StudentForm student={edit === "new" ? null : edit} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); void load(); }} />}
      </Modal>
    </div>
  );
}
