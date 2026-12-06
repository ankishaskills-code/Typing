"use client";
import { use } from "react";
import { StudentDetail } from "@/components/staff/StudentDetail";

export default function TeacherStudent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <StudentDetail id={id} back="/teacher/students" />;
}
