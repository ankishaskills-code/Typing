"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal, confirmAction } from "@/components/ui/Modal";
import { Empty, fmtDate, PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import type { StudentRow } from "./StudentTable";

type Assignment = {
  id: number; student_id: number; student_name: string; roll_no: string | null; batch: string | null; type: "lesson" | "test" | "practice_target"; status: string;
  lesson_title: string | null; test_title: string | null; target_wpm: number | null; target_accuracy: number | null; target_minutes: number | null;
  due_date: string | null; notes: string | null; created_at: string; completed_at: string | null; assigned_by_name: string;
};

const TYPE_LABEL = { lesson: "Lesson", test: "Test", practice_target: "Practice target" } as const;

export function describe(a: Pick<Assignment, "type" | "lesson_title" | "test_title" | "target_wpm" | "target_accuracy" | "target_minutes">) {
  if (a.type === "lesson") return `Complete lesson “${a.lesson_title}”`;
  if (a.type === "test") return `Take “${a.test_title}”${a.target_wpm ? ` — reach ${a.target_wpm} WPM` : ""}${a.target_accuracy ? ` at ${a.target_accuracy}%` : ""}`;
  return [a.target_minutes && `Practise ${a.target_minutes} min in a day`, a.target_wpm && `reach ${a.target_wpm} WPM`, a.target_accuracy && `at ${a.target_accuracy}% accuracy`].filter(Boolean).join(", ");
}

export function AssignmentsManager() {
  const toast = useToast();
  const [rows, setRows] = useState<Assignment[] | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [lessons, setLessons] = useState<{ id: number; title: string; layout: string; level: string }[]>([]);
  const [tests, setTests] = useState<{ id: number; title: string; layout_name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("pending");
  const [form, setForm] = useState({ type: "lesson" as Assignment["type"], lessonId: 0, testId: 0, target_wpm: "", target_accuracy: "", target_minutes: "", due_date: "", notes: "" });
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [batch, setBatch] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<{ assignments: Assignment[] }>("/api/teacher/assignments").then((r) => setRows(r.assignments)), []);
  useEffect(() => {
    void load();
    api<{ students: StudentRow[] }>("/api/teacher/students").then((r) => setStudents(r.students));
    api<{ lessons: { id: number; title: string; layout: string; level: string }[] }>("/api/lessons").then((r) => setLessons(r.lessons));
    api<{ tests: { id: number; title: string; layout_name: string }[] }>("/api/tests").then((r) => setTests(r.tests));
  }, [load]);

  const batches = useMemo(() => [...new Set(students.map((s) => s.batch).filter(Boolean))] as string[], [students]);
  const shown = rows?.filter((r) => status === "all" || r.status === status) ?? [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked.size) return toast({ kind: "error", title: "Choose at least one student" });
    setBusy(true);
    const num = (v: string) => (v === "" ? undefined : Number(v));
    try {
      const r = await api<{ created: number }>("/api/teacher/assignments", {
        method: "POST",
        json: {
          studentIds: [...picked], type: form.type,
          lessonId: form.type === "lesson" ? form.lessonId || undefined : undefined,
          testId: form.type === "test" ? form.testId || undefined : undefined,
          target_wpm: num(form.target_wpm), target_accuracy: num(form.target_accuracy), target_minutes: form.type === "practice_target" ? num(form.target_minutes) : undefined,
          due_date: form.due_date || null, notes: form.notes || null,
        },
      });
      toast({ kind: "success", title: `Assigned to ${r.created} student${r.created > 1 ? "s" : ""}` });
      setOpen(false);
      setPicked(new Set());
      void load();
    } catch (err) {
      toast({ kind: "error", title: "Could not assign", body: (err as Error).message });
    }
    setBusy(false);
  };

  const remove = async (a: Assignment) => {
    if (!confirmAction(`Delete this assignment for ${a.student_name}?`)) return;
    try {
      await api(`/api/teacher/assignments/${a.id}`, { method: "DELETE" });
      void load();
    } catch (err) {
      toast({ kind: "error", title: "Could not delete", body: (err as Error).message });
    }
  };

  return (
    <div>
      <PageHeader title="Assignments" subtitle="Assign lessons, tests and practice targets. They complete automatically when the student meets them." actions={<button className="btn-primary" onClick={() => setOpen(true)} data-testid="new-assignment">+ New assignment</button>} />
      <div className="mb-3 flex gap-2">
        {["pending", "completed", "all"].map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${status === s ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{s}</button>
        ))}
      </div>
      {!rows ? <Spinner /> : !shown.length ? <Empty title="No assignments" body="Create one with the button above." /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Student</th><th>Type</th><th>Task</th><th>Due</th><th>Status</th><th>Assigned</th><th></th></tr></thead>
            <tbody>
              {shown.map((a) => {
                const overdue = a.status === "pending" && a.due_date && new Date(a.due_date) < new Date(new Date().toDateString());
                return (
                  <tr key={a.id}>
                    <td><div className="font-semibold">{a.student_name}</div><div className="muted text-xs">{[a.roll_no, a.batch].filter(Boolean).join(" · ")}</div></td>
                    <td>{TYPE_LABEL[a.type]}</td>
                    <td className="max-w-sm">{describe(a)}{a.notes && <div className="muted text-xs">“{a.notes}”</div>}</td>
                    <td className={overdue ? "font-semibold text-rose-600" : ""}>{a.due_date ? fmtDate(a.due_date) : "—"}{overdue && " (overdue)"}</td>
                    <td>{a.status === "completed" ? <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">✓ {fmtDate(a.completed_at)}</span> : <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">Pending</span>}</td>
                    <td className="text-sm">{fmtDate(a.created_at)}<div className="muted text-xs">{a.assigned_by_name}</div></td>
                    <td><button className="btn-ghost btn-sm text-rose-600" onClick={() => remove(a)} aria-label="Delete assignment">Delete</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New assignment" wide>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={submit}>
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="type">Type</label>
              <select id="type" className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Assignment["type"] })}>
                <option value="lesson">Complete a lesson</option><option value="test">Take a test</option><option value="practice_target">Practice target</option>
              </select>
            </div>
            {form.type === "lesson" && (
              <div><label className="label" htmlFor="lesson">Lesson</label>
                <select id="lesson" className="input" required value={form.lessonId || ""} onChange={(e) => setForm({ ...form, lessonId: Number(e.target.value) })}>
                  <option value="">Choose…</option>
                  {lessons.map((l) => <option key={l.id} value={l.id}>[{l.layout}] {l.title}</option>)}
                </select></div>
            )}
            {form.type === "test" && (
              <div><label className="label" htmlFor="test">Test</label>
                <select id="test" className="input" required value={form.testId || ""} onChange={(e) => setForm({ ...form, testId: Number(e.target.value) })}>
                  <option value="">Choose…</option>
                  {tests.map((t) => <option key={t.id} value={t.id}>{t.title} ({t.layout_name})</option>)}
                </select></div>
            )}
            {form.type === "practice_target" && (
              <div><label className="label" htmlFor="mins">Minutes of practice in one day</label><input id="mins" className="input" type="number" min={1} max={600} value={form.target_minutes} onChange={(e) => setForm({ ...form, target_minutes: e.target.value })} /></div>
            )}
            {form.type !== "lesson" && (
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label" htmlFor="tw">Target WPM</label><input id="tw" className="input" type="number" min={0} max={200} value={form.target_wpm} onChange={(e) => setForm({ ...form, target_wpm: e.target.value })} placeholder="optional" /></div>
                <div><label className="label" htmlFor="ta">Target accuracy %</label><input id="ta" className="input" type="number" min={0} max={100} value={form.target_accuracy} onChange={(e) => setForm({ ...form, target_accuracy: e.target.value })} placeholder="optional" /></div>
              </div>
            )}
            <div><label className="label" htmlFor="due">Due date</label><input id="due" className="input" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
            <div><label className="label" htmlFor="notes">Note to students</label><textarea id="notes" className="input" rows={2} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="label mb-0">Students ({picked.size} selected)</span>
              <div className="flex gap-1">
                {batches.length > 0 && <select className="input h-8 w-auto py-0 text-xs" value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch"><option value="">All batches</option>{batches.map((b) => <option key={b}>{b}</option>)}</select>}
                <button type="button" className="btn-ghost btn-sm" onClick={() => setPicked(new Set(students.filter((s) => !batch || s.batch === batch).map((s) => s.id)))}>All</button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setPicked(new Set())}>None</button>
              </div>
            </div>
            <div className="max-h-80 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
              {students.filter((s) => !batch || s.batch === batch).map((s) => (
                <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                  <input type="checkbox" checked={picked.has(s.id)} onChange={() => { const n = new Set(picked); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); setPicked(n); }} />
                  <span className="flex-1">{s.name}</span><span className="muted text-xs">{s.batch}</span>
                </label>
              ))}
              {!students.length && <p className="muted p-2 text-sm">No students assigned to you yet.</p>}
            </div>
          </div>
          <div className="flex justify-end gap-2 md:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy ? "Assigning…" : "Assign"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
