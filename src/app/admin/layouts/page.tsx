"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { getLayout } from "@/typing/layouts";

type Layout = { code: string; name: string; language: string; description: string; is_enabled: number; lessons: number; tests: number; sessions: number };

export default function AdminLayouts() {
  const toast = useToast();
  const router = useRouter();
  const [rows, setRows] = useState<Layout[] | null>(null);
  const load = useCallback(() => api<{ layouts: Layout[] }>("/api/admin/layouts").then((r) => setRows(r.layouts)), []);
  useEffect(() => { void load(); }, [load]);
  const toggle = async (l: Layout) => {
    try {
      await api("/api/admin/layouts", { method: "PATCH", json: { code: l.code, is_enabled: !l.is_enabled } });
      toast({ kind: "success", title: `${l.name} ${l.is_enabled ? "disabled" : "enabled"}` });
      void load();
      router.refresh();
    } catch (e) { toast({ kind: "error", title: "Not changed", body: (e as Error).message }); }
  };
  if (!rows) return <Spinner />;
  return (
    <div>
      <PageHeader title="Keyboard Layouts" subtitle="Choose which keyboards and Hindi typing methods students can use. Disabled layouts are hidden everywhere; data is kept." />
      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((l) => {
          const def = getLayout(l.code);
          return (
            <div key={l.code} className={`card p-5 ${l.is_enabled ? "" : "opacity-70"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-lg font-bold">{l.name}</div>
                  <div className="muted text-xs uppercase">{l.language === "hi" ? "Hindi" : "English"} · {def.inputMethod === "os" ? "uses the computer's keyboard layout" : `${def.inputMethod} key mapping`} · display font: {def.font === "krutidev" ? "Kruti Dev 010" : def.font === "mangal" ? "Mangal / Unicode" : "standard"}</div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="peer sr-only" checked={!!l.is_enabled} onChange={() => toggle(l)} aria-label={`Enable ${l.name}`} />
                  <span className="relative h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-brand-600 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5 dark:bg-slate-700" />
                  {l.is_enabled ? "Enabled" : "Disabled"}
                </label>
              </div>
              <p className="mt-3 text-sm">{def.description}</p>
              <div className="muted mt-3 flex gap-4 text-xs"><span>{l.lessons} lessons</span><span>{l.tests} tests</span><span>{l.sessions} sessions typed</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
