"use client";
import { use, useState } from "react";
import { StudentDetail } from "@/components/staff/StudentDetail";
import { StudentForm } from "@/components/staff/StudentForm";
import type { StudentRow } from "@/components/staff/StudentTable";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/client/api";

export default function AdminStudent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [row, setRow] = useState<StudentRow | null>(null);
  const [v, setV] = useState(0);
  const openEdit = async () => {
    const r = await api<{ students: StudentRow[] }>(`/api/admin/students`);
    setRow(r.students.find((s) => String(s.id) === id) ?? null);
  };
  return (
    <>
      <StudentDetail key={v} id={id} back="/admin/students" extraActions={<button className="btn-secondary" onClick={openEdit}>✏️ Edit account</button>} />
      <Modal open={!!row} onClose={() => setRow(null)} title="Edit student" wide>
        {row && <StudentForm student={row} onCancel={() => setRow(null)} onDone={() => { setRow(null); setV((x) => x + 1); }} />}
      </Modal>
    </>
  );
}
