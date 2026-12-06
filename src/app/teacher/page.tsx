"use client";
import Link from "next/link";
import { useApp } from "@/components/AppShell";
import { ClassOverview } from "@/components/staff/ClassOverview";
import { PageHeader } from "@/components/ui/bits";

export default function TeacherHome() {
  const { user } = useApp();
  return (
    <div>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} subtitle="Your class at a glance." actions={<Link href="/teacher/assignments" className="btn-primary">+ Assign work</Link>} />
      <ClassOverview studentBase={user.role === "admin" ? "/admin/students" : "/teacher/students"} />
    </div>
  );
}
