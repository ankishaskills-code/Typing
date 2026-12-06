import { AppShell } from "@/components/AppShell";
import { loadShell } from "@/lib/server/shell";

export const dynamic = "force-dynamic";

export default async function ResultsLayout({ children }: { children: React.ReactNode }) {
  const s = await loadShell(["admin", "teacher", "student"]);
  return <AppShell user={s.user} settings={s.settings} student={s.student} layouts={s.layouts}>{children}</AppShell>;
}
