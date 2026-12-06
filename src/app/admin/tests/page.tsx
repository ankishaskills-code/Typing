"use client";
import { useCallback, useEffect, useState } from "react";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { Modal, confirmAction } from "@/components/ui/Modal";
import { Empty, fmtNum, PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { getLayout } from "@/typing/layouts";

type Test = { id: number; title: string; description: string | null; layout: string; layout_name: string; duration_seconds: number; passage_id: number | null; passage_title: string | null; difficulty: string | null; allow_backspace: number; is_active: number; attempts: number; avg_wpm: number | null };
type Passage = { id: number; title: string; layout: string; language: string };
type Form = { title: string; description: string; layout: string; minutes: string; passage_id: number; difficulty: string; allow_backspace: boolean; is_active: boolean };

/** which passages a test on this layout can use (mirrors the server's passage filter) */
const fits = (layout: string, p: Passage) => (layout.startsWith("en-") ? p.language === "en" : layout === "hi-krutidev" ? p.language === "hi" : p.language === "hi" && p.layout !== "hi-krutidev");

export default function AdminTests() {
  const toast = useToast();
  const [rows, setRows] = useState<Test[] | null>(null);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [edit, setEdit] = useState<{ id: number | null; f: Form } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<{ tests: Test[] }>("/api/admin/tests").then((r) => setRows(r.tests)), []);
  useEffect(() => {
    void load();
    api<{ passages: Passage[] }>("/api/admin/passages").then((r) => setPassages(r.passages));
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const f = edit.f;
    const secs = Math.round(Number(f.minutes) * 60);
    if (!(secs >= 15 && secs <= 7200)) return toast({ kind: "error", title: "Duration must be between 0.25 and 120 minutes" });
    setBusy(true);
    try {
      const body = { title: f.title, description: f.description || null, layout: f.layout, duration_seconds: secs, passage_id: f.passage_id || null, difficulty: f.difficulty || null, allow_backspace: f.allow_backspace, is_active: f.is_active };
      await api(edit.id ? `/api/admin/tests/${edit.id}` : "/api/admin/tests", { method: edit.id ? "PUT" : "POST", json: body });
      toast({ kind: "success", title: "Test saved" });
      setEdit(null);
      void load();
    } catch (err) { toast({ kind: "error", title: "Could not save", body: (err as Error).message }); }
    setBusy(false);
  };
  const remove = async (t: Test) => {
    if (!confirmAction(`Delete test “${t.title}”? Past results are kept.`)) return;
    try { await api(`/api/admin/tests/${t.id}`, { method: "DELETE" }); void load(); } catch (e) { toast({ kind: "error", title: "Failed", body: (e as Error).message }); }
  };
  const f = edit?.f;
  const setF = (p: Partial<Form>) => edit && setEdit({ ...edit, f: { ...edit.f, ...p } });

  return (
    <div>
      <PageHeader title="Typing Tests" subtitle="Official timed tests students can take. Leave the passage empty to give each attempt a random passage." actions={<button className="btn-primary" onClick={() => setEdit({ id: null, f: { title: "", description: "", layout: "en-qwerty", minutes: "5", passage_id: 0, difficulty: "", allow_backspace: true, is_active: true } })}>+ New test</button>} />
      {!rows ? <Spinner /> : !rows.length ? <Empty title="No tests" /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Title</th><th>Layout</th><th className="text-right">Duration</th><th>Passage</th><th>Backspace</th><th className="text-right">Attempts</th><th className="text-right">Avg WPM</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className={t.is_active ? "" : "opacity-60"}>
                  <td><div className="font-semibold">{t.title}</div>{t.description && <div className="muted max-w-xs truncate text-xs">{t.description}</div>}</td>
                  <td className="whitespace-nowrap">{t.layout_name}</td>
                  <td className="text-right tabular-nums">{fmtNum(t.duration_seconds / 60, 2)} min</td>
                  <td className="text-sm">{t.passage_title ?? <span className="muted">Random{t.difficulty ? ` (${t.difficulty})` : ""}</span>}</td>
                  <td>{t.allow_backspace ? "Allowed" : "Disabled"}</td>
                  <td className="text-right tabular-nums">{t.attempts}</td>
                  <td className="text-right tabular-nums">{fmtNum(t.avg_wpm)}</td>
                  <td>{t.is_active ? <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">Published</span> : <span className="badge bg-slate-200 text-slate-700">Hidden</span>}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className="btn-ghost btn-sm" onClick={() => setEdit({ id: t.id, f: { title: t.title, description: t.description ?? "", layout: t.layout, minutes: String(+(t.duration_seconds / 60).toFixed(2)), passage_id: t.passage_id ?? 0, difficulty: t.difficulty ?? "", allow_backspace: !!t.allow_backspace, is_active: !!t.is_active } })}>Edit</button>
                    <button className="btn-ghost btn-sm text-rose-600" onClick={() => remove(t)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit test" : "New test"} wide>
        {f && (
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
            <div className="sm:col-span-2"><label className="label" htmlFor="t-title">Title *</label><input id="t-title" className="input" required minLength={2} maxLength={150} value={f.title} onChange={(e) => setF({ title: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="t-desc">Description</label><input id="t-desc" className="input" maxLength={500} value={f.description} onChange={(e) => setF({ description: e.target.value })} /></div>
            <div><label className="label" htmlFor="layout">Layout *</label><LayoutSelect value={f.layout} onChange={(v) => setF({ layout: v, passage_id: 0 })} /></div>
            <div><label className="label" htmlFor="t-min">Duration (minutes) *</label><input id="t-min" className="input" type="number" min={0.25} max={120} step={0.25} required value={f.minutes} onChange={(e) => setF({ minutes: e.target.value })} /></div>
            <div><label className="label" htmlFor="t-pass">Passage</label><select id="t-pass" className="input" value={f.passage_id} onChange={(e) => setF({ passage_id: Number(e.target.value) })}><option value={0}>Random passage</option>{passages.filter((p) => fits(f.layout, p)).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
            <div><label className="label" htmlFor="t-diff">Random passage difficulty</label><select id="t-diff" className="input" value={f.difficulty} disabled={!!f.passage_id} onChange={(e) => setF({ difficulty: e.target.value })}><option value="">Any</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.allow_backspace} onChange={(e) => setF({ allow_backspace: e.target.checked })} /> Allow backspace</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ is_active: e.target.checked })} /> Published</label>
            <p className="muted text-xs sm:col-span-2">{getLayout(f.layout).description}</p>
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save test"}</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
