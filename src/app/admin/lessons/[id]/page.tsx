"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useMemo, useState } from "react";
import { Markdown } from "@/components/Markdown";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { getLayout, keyForToken, type LayoutCode } from "@/typing/layouts";

type Form = { title: string; level: string; layout: string; instructions: string; focus_keys: string; min_accuracy: number; min_wpm: number; stop_on_error: boolean; auto_indent: boolean; is_active: boolean; sort_order: number; exercises: string[] };

const EMPTY: Form = { title: "", level: "beginner", layout: "en-qwerty", instructions: "", focus_keys: "", min_accuracy: 90, min_wpm: 0, stop_on_error: false, auto_indent: false, is_active: true, sort_order: 100, exercises: [""] };

/** Keys in the exercise that cannot be typed on the chosen layout (so admins catch mistakes before students do). */
function untypable(layout: string, text: string): string[] {
  try {
    const p = getLayout(layout).prepare(text);
    const bad = new Set<string>();
    for (const k of p.keys) if (!keyForToken(layout as LayoutCode, k) && k !== "\t") bad.add(k);
    return [...bad];
  } catch {
    return ["(cannot be converted)"];
  }
}

export default function LessonEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState<Form | null>(isNew ? EMPTY : null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (isNew) return;
    api<{ lesson: Record<string, unknown>; contents: { content: string }[] }>(`/api/admin/lessons/${id}`).then(({ lesson: l, contents }) =>
      setF({
        title: String(l.title), level: String(l.level), layout: String(l.layout), instructions: String(l.instructions), focus_keys: String(l.focus_keys ?? ""),
        min_accuracy: Number(l.min_accuracy), min_wpm: Number(l.min_wpm), stop_on_error: !!l.stop_on_error, auto_indent: !!l.auto_indent, is_active: !!l.is_active,
        sort_order: Number(l.sort_order), exercises: contents.length ? contents.map((c) => c.content) : [""],
      }),
    );
  }, [id, isNew]);
  const problems = useMemo(() => (f ? f.exercises.map((e) => (e.trim() ? untypable(f.layout, e) : [])) : []), [f]);
  if (!f) return <Spinner />;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF({ ...f, [k]: v });
  const setEx = (i: number, v: string) => set("exercises", f.exercises.map((e, j) => (j === i ? v : e)));
  const move = (i: number, d: -1 | 1) => {
    const a = [...f.exercises];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    set("exercises", a);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const exercises = f.exercises.map((x) => x.replace(/\r\n/g, "\n").trimEnd()).filter((x) => x.trim());
    if (!exercises.length) return toast({ kind: "error", title: "Add at least one exercise" });
    setBusy(true);
    try {
      const body = { ...f, exercises, focus_keys: f.focus_keys || null };
      if (isNew) {
        const r = await api<{ id: number }>("/api/admin/lessons", { method: "POST", json: body });
        toast({ kind: "success", title: "Lesson created" });
        router.replace(`/admin/lessons/${r.id}`);
      } else {
        await api(`/api/admin/lessons/${id}`, { method: "PUT", json: body });
        toast({ kind: "success", title: "Lesson saved" });
      }
    } catch (err) {
      toast({ kind: "error", title: "Could not save", body: (err as Error).message });
    }
    setBusy(false);
  };

  const hindi = getLayout(f.layout).language === "hi";
  return (
    <form onSubmit={save} className="space-y-4">
      <Link href="/admin/lessons" className="btn-ghost btn-sm">← All lessons</Link>
      <PageHeader title={isNew ? "New lesson" : `Edit: ${f.title}`} actions={<div className="flex gap-2">{!isNew && <Link href={`/lessons/${id}`} className="btn-secondary" target="_blank">Preview as student ↗</Link>}<button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save lesson"}</button></div>} />
      <div className="card card-pad grid gap-3 md:grid-cols-4">
        <div className="md:col-span-2"><label className="label" htmlFor="title">Title *</label><input id="title" className="input" required minLength={2} maxLength={150} value={f.title} onChange={(e) => set("title", e.target.value)} /></div>
        <div><label className="label" htmlFor="layout">Layout *</label><LayoutSelect value={f.layout} onChange={(v) => set("layout", v)} /></div>
        <div><label className="label" htmlFor="level">Level</label><select id="level" className="input" value={f.level} onChange={(e) => set("level", e.target.value)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div>
        <div><label className="label" htmlFor="order">Sort order</label><input id="order" className="input" type="number" min={0} max={10000} value={f.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} /></div>
        <div><label className="label" htmlFor="acc">Pass accuracy %</label><input id="acc" className="input" type="number" min={0} max={100} value={f.min_accuracy} onChange={(e) => set("min_accuracy", Number(e.target.value))} /></div>
        <div><label className="label" htmlFor="wpm">Pass net WPM</label><input id="wpm" className="input" type="number" min={0} max={200} value={f.min_wpm} onChange={(e) => set("min_wpm", Number(e.target.value))} /></div>
        <div><label className="label" htmlFor="focus">Focus keys</label><input id="focus" className="input" maxLength={255} value={f.focus_keys} onChange={(e) => set("focus_keys", e.target.value)} placeholder="e.g. a s d f j k l ;" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.stop_on_error} onChange={(e) => set("stop_on_error", e.target.checked)} /> Stop on error (must press correct key)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.auto_indent} onChange={(e) => set("auto_indent", e.target.checked)} /> Auto-indent after Enter (code)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Published</label>
      </div>
      <div className="card card-pad">
        <div className="mb-1 flex items-center justify-between"><label className="label mb-0" htmlFor="instr">Instructions *</label><button type="button" className="btn-ghost btn-sm" onClick={() => setPreview(!preview)}>{preview ? "Edit" : "Preview"}</button></div>
        {preview ? <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"><Markdown text={f.instructions} /></div> : <textarea id="instr" className="input min-h-32 font-mono text-sm" required value={f.instructions} onChange={(e) => set("instructions", e.target.value)} />}
        <p className="muted mt-1 text-xs">Plain text. Blank line = new paragraph, “- ” starts a bullet, **bold**.</p>
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-bold">Exercises ({f.exercises.length})</h2><button type="button" className="btn-secondary btn-sm" onClick={() => set("exercises", [...f.exercises, ""])} disabled={f.exercises.length >= 50}>+ Add exercise</button></div>
        {hindi && <p className="muted text-xs">{f.layout === "hi-krutidev" ? "Type Hindi in Unicode (Mangal) or paste Kruti Dev text; students see it in the Kruti Dev font." : "Write exercises in Unicode Hindi (Mangal). Students see the key sequence for the chosen layout."}</p>}
        {f.exercises.map((ex, i) => (
          <div key={i} className="card p-3">
            <div className="mb-2 flex items-center gap-2 text-sm">
              <b>Exercise {i + 1}</b>
              <span className="muted text-xs">{[...ex].length} chars</span>
              <div className="ml-auto flex gap-1">
                <button type="button" className="btn-ghost btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => move(i, 1)} disabled={i === f.exercises.length - 1} aria-label="Move down">↓</button>
                <button type="button" className="btn-ghost btn-sm text-rose-600" onClick={() => set("exercises", f.exercises.filter((_, j) => j !== i))} disabled={f.exercises.length === 1}>Remove</button>
              </div>
            </div>
            <textarea className={`input min-h-24 text-base ${hindi ? "font-mangal" : "font-typing"}`} value={ex} onChange={(e) => setEx(i, e.target.value)} aria-label={`Exercise ${i + 1} text`} />
            {problems[i]?.length > 0 && <p className="mt-1 text-xs text-rose-600">Not typable on {getLayout(f.layout).name}: {problems[i].map((k) => JSON.stringify(k)).join(" ")}</p>}
          </div>
        ))}
      </div>
    </form>
  );
}
