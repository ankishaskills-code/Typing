"use client";
import { useApp } from "@/components/AppShell";
import { PasswordForm } from "@/components/PasswordForm";
import { PageHeader } from "@/components/ui/bits";

export default function TeacherProfile() {
  const { user } = useApp();
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="My Profile" subtitle={`${user.name} · @${user.username}`} />
      <PasswordForm />
    </div>
  );
}
