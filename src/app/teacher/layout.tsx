import { AppShell } from "@/components/AppShell";
import { loadShell } from "@/lib/server/shell";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await loadShell(["teacher", "admin"]);
  return (
    <AppShell user={s.user} settings={s.settings} student={s.student} layouts={s.layouts}>
      {children}
    </AppShell>
  );
}
