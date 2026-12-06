"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { Markdown } from "@/components/Markdown";
import { Spinner } from "@/components/ui/bits";
import { TypingSession, type SessionFinish } from "@/components/typing/TypingSession";
import { ResultPanel } from "@/components/typing/ResultPanel";
import { api } from "@/lib/client/api";
import { recordSession, type RecordResponse } from "@/lib/client/record";
import { useResultToasts } from "@/lib/client/useResultToasts";
import { useToast } from "@/components/ui/Toast";
import { getLayout, type LayoutCode } from "@/typing/layouts";

type Lesson = { id: number; title: string; level: string; layout: string; instructions: string; focus_keys: string | null; min_accuracy: number; min_wpm: number; stop_on_error: number; auto_indent: number; status: string | null; exercises_done: number | null };
type Content = { id: number; title: string; content: string };

export default function LessonPlayer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const showToasts = useResultToasts();
  const [data, setData] = useState<{ lesson: Lesson; contents: Content[]; next: { id: number; title: string } | null; prev: { id: number; title: string } | null } | null>(null);
  const [error, setError] = useState("");
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"intro" | "typing" | "result">("intro");
  const [result, setResult] = useState<SessionFinish | null>(null);
  const [saved, setSaved] = useState<RecordResponse | null>(null);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    setData(null);
    setPhase("intro");
    api<NonNullable<typeof data>>(`/api/lessons/${id}`)
      .then((d) => {
        setData(d);
        setIdx(Math.min(d.lesson.exercises_done ?? 0, d.contents.length - 1));
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const onFinish = useCallback(
    async (r: SessionFinish) => {
      if (!data) return;
      setResult(r);
      setSaved(null);
      setPhase("result");
      try {
        const res = await recordSession(r, { activity: "lesson", lessonId: data.lesson.id, exerciseIndex: idx });
        showToasts(res);
        if (res.ok) {
          setSaved(res.data);
          if (res.data.lesson?.completed && !(data.lesson.status === "completed")) toast({ kind: "success", icon: "🎉", title: "Lesson completed!", body: data.lesson.title });
        }
      } catch (e) {
        toast({ kind: "error", title: "Result not saved", body: (e as Error).message });
      }
    },
    [data, idx, showToasts, toast],
  );

  if (error) return <div className="card card-pad text-rose-600">{error}</div>;
  if (!data) return <Spinner />;
  const { lesson, contents } = data;
  const layout = lesson.layout as LayoutCode;
  const ex = contents[idx];
  const passed = result ? result.stats.accuracy >= lesson.min_accuracy && result.stats.netWpm >= lesson.min_wpm : false;
  const isLast = idx >= contents.length - 1;

  const steps = (
    <div className="flex flex-wrap gap-1.5">
      {contents.map((c, i) => (
        <button key={c.id} onClick={() => { setIdx(i); setPhase("typing"); setRunKey((k) => k + 1); }} className={`h-7 min-w-7 rounded-full px-2 text-xs font-semibold ${i === idx ? "bg-brand-600 text-white" : i < (lesson.exercises_done ?? 0) ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300" : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`} title={c.title}>
          {i + 1}
        </button>
      ))}
    </div>
  );

  if (phase === "intro") {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href="/lessons" className="btn-ghost btn-sm">← All lessons</Link>
        <div className="card p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge bg-brand-100 text-brand-800 capitalize dark:bg-brand-900/50 dark:text-brand-300">{lesson.level}</span>
            <span className="badge bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{getLayout(layout).name}</span>
            {lesson.status === "completed" && <span className="badge bg-emerald-100 text-emerald-800">✓ Completed</span>}
          </div>
          <h1 className="mt-3 text-2xl font-bold">{lesson.title}</h1>
          <Markdown text={lesson.instructions} className={`mt-4 ${layout.startsWith("hi-") ? "font-mangal" : ""}`} />
          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60">
            <b>To pass each exercise:</b> {lesson.min_accuracy}% accuracy{lesson.min_wpm ? ` and ${lesson.min_wpm} net WPM` : ""}. {lesson.stop_on_error ? "A wrong key does not advance: press the correct key to continue." : ""}
            {lesson.focus_keys && <div className="mt-1"><b>Focus keys:</b> <span className="font-typing">{lesson.focus_keys}</span></div>}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            {steps}
            <button className="btn-primary" onClick={() => setPhase("typing")} data-testid="start-lesson">Start exercise {idx + 1} →</button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "result" && result) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className={`card flex flex-wrap items-center gap-4 p-5 ${passed ? "border-emerald-300 dark:border-emerald-800" : "border-amber-300 dark:border-amber-800"}`}>
          <div className="text-4xl">{passed ? "🎉" : "💪"}</div>
          <div className="flex-1">
            <div className="text-lg font-bold">{passed ? `Exercise ${idx + 1} passed!` : `Exercise ${idx + 1}: not passed yet`}</div>
            <div className="muted text-sm">
              {passed ? (saved?.lesson?.completed ? "You have completed this lesson." : `${saved?.lesson ? `${saved.lesson.exercisesDone}/${saved.lesson.totalExercises} exercises done.` : ""}`) : `You need ${lesson.min_accuracy}% accuracy${lesson.min_wpm ? ` and ${lesson.min_wpm} WPM` : ""}. Slow down and focus on accuracy.`}
            </div>
          </div>
        </div>
        <ResultPanel stats={result.stats} engine={result.engine} fingerWarnings={result.fingerWarnings}>
          {!passed && <button className="btn-primary" onClick={() => { setPhase("typing"); setRunKey((k) => k + 1); }}>Try again</button>}
          {passed && !isLast && <button className="btn-primary" onClick={() => { setIdx(idx + 1); setPhase("typing"); setRunKey((k) => k + 1); }} data-testid="next-exercise">Next exercise →</button>}
          {passed && isLast && data.next && <Link className="btn-primary" href={`/lessons/${data.next.id}`}>Next lesson: {data.next.title} →</Link>}
          {passed && <button className="btn-secondary" onClick={() => { setPhase("typing"); setRunKey((k) => k + 1); }}>Repeat</button>}
          <Link href="/lessons" className="btn-ghost">All lessons</Link>
        </ResultPanel>
      </div>
    );
  }

  return (
    <TypingSession
      key={`${ex.id}-${runKey}`}
      text={ex.content}
      layout={layout}
      stopOnError={!!lesson.stop_on_error}
      autoIndent={!!lesson.auto_indent}
      onFinish={onFinish}
      title={
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-ghost btn-sm" onClick={() => setPhase("intro")}>← Instructions</button>
          <h1 className="text-lg font-bold">{lesson.title}</h1>
          {steps}
        </div>
      }
    />
  );
}
