"use client";
import { useEffect, useState } from "react";
import { StudentTable, type StudentRow } from "@/components/staff/StudentTable";
import { PageHeader, Spinner } from "@/components/ui/bits";
import { api } from "@/lib/client/api";

export default function TeacherStudents() {
  const [rows, setRows] = useState<StudentRow[] | null>(null);
  useEffect(() => { api<{ students: StudentRow[] }>("/api/teacher/students").then((r) => setRows(r.students)); }, []);
  return (
    <div>
      <PageHeader title="My Students" subtitle="Students assigned to you. Open a student for the full report, weak keys and targets." />
      {!rows ? <Spinner /> : <StudentTable rows={rows} base="/teacher/students" />}
    </div>
  );
}
