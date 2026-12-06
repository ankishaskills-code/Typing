"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppShell";
import { confirmAction } from "@/components/ui/Modal";
import { Empty, PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { getLayout } from "@/typing/layouts";

type Lesson = { id: number; title: string; level: string; layout: string; sort_order: number; min_accuracy: number; min_wpm: number; is_active: number; exercises: number; completions: number };

export default function AdminLessons() {
  const toast = useToast();
  const { layouts } = useApp();
  const [rows, setRows] = useState<Lesson[] | null>(null);
  const [layout, setLayout] = useState("");
  const load = useCallback(() => api<{ lessons: Lesson[] }>("/api/admin/lessons").then((r) => setRows(r.lessons)), []);
  useEffect(() => { void load(); }, [load]);
  const remove = async (l: Lesson) => {
    if (!confirmAction(`Delete lesson “${l.title}”? Student progress for this lesson is deleted too.`)) return;
    try { await api(`/api/admin/lessons/${l.id}`, { method: "DELETE" }); toast({ kind: "success", title: "Lesson deleted" }); void load(); } catch (e) { toast({ kind: "error", title: "Failed", body: (e as Error).message }); }
  };
  const shown = rows?.filter((r) => !layout || r.layout === layout) ?? [];
  return (
    <div>
      <PageHeader
        title="Lessons"
        subtitle="The course students follow. Lessons are ordered by level, then by sort order."
        actions={<div className="flex gap-2"><select className="input w-auto" value={layout} onChange={(e) => setLayout(e.target.value)} aria-label="Layout"><option value="">All layouts</option>{layouts.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select><Link href="/admin/lessons/new" className="btn-primary">+ New lesson</Link></div>}
      />
      {!rows ? <Spinner /> : !shown.length ? <Empty title="No lessons" /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Title</th><th>Layout</th><th>Level</th><th className="text-right">Order</th><th className="text-right">Exercises</th><th>Pass at</th><th className="text-right">Completed by</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} className={l.is_active ? "" : "opacity-60"}>
                  <td className="font-semibold"><Link href={`/admin/lessons/${l.id}`} className="hover:text-brand-600">{l.title}</Link></td>
                  <td className="whitespace-nowrap">{getLayout(l.layout).name}</td>
                  <td className="capitalize">{l.level}</td>
                  <td className="text-right tabular-nums">{l.sort_order}</td>
                  <td className="text-right tabular-nums">{l.exercises}</td>
                  <td className="text-sm">{l.min_accuracy}%{l.min_wpm ? ` · ${l.min_wpm} WPM` : ""}</td>
                  <td className="text-right tabular-nums">{l.completions}</td>
                  <td>{l.is_active ? <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">Published</span> : <span className="badge bg-slate-200 text-slate-700">Hidden</span>}</td>
                  <td className="whitespace-nowrap text-right"><Link className="btn-ghost btn-sm" href={`/admin/lessons/${l.id}`}>Edit</Link><button className="btn-ghost btn-sm text-rose-600" onClick={() => remove(l)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
