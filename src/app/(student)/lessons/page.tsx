"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppShell";
import { PageHeader, Progress, Spinner } from "@/components/ui/bits";
import { api } from "@/lib/client/api";
import { getLayout } from "@/typing/layouts";

type Lesson = { id: number; title: string; level: string; layout: string; exercises: number; status: string | null; exercises_done: number | null; best_wpm: number | null; best_accuracy: number | null; min_accuracy: number; min_wpm: number };

const LEVELS = [["beginner", "Beginner", "🌱"], ["intermediate", "Intermediate", "🌿"], ["advanced", "Advanced", "🌳"]] as const;

export default function LessonsPage() {
  const { layouts, student } = useApp();
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [layout, setLayout] = useState<string>("");
  useEffect(() => {
    api<{ lessons: Lesson[] }>("/api/lessons").then((r) => {
      setLessons(r.lessons);
      const pref = student?.preferred_layout;
      setLayout(r.lessons.some((l) => l.layout === pref) ? pref! : r.lessons[0]?.layout ?? "en-qwerty");
    });
  }, [student?.preferred_layout]);
  const tabs = useMemo(() => layouts.filter((l) => lessons?.some((x) => x.layout === l.code)), [layouts, lessons]);
  if (!lessons) return <Spinner />;
  const list = lessons.filter((l) => l.layout === layout);
  const done = list.filter((l) => l.status === "completed").length;
  const nextUp = list.find((l) => l.status !== "completed");

  return (
    <div>
      <PageHeader title="Lessons" subtitle="Structured course from the home row to exam-level speed. Each lesson shows finger guidance on the keyboard." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist">
        {tabs.map((t) => (
          <button key={t.code} role="tab" aria-selected={layout === t.code} onClick={() => setLayout(t.code)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${layout === t.code ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"}`}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="card card-pad mb-6 flex flex-wrap items-center gap-6">
        <div className="flex-1">
          <div className="text-sm font-semibold">{getLayout(layout).name}: {done} of {list.length} lessons completed</div>
          <div className="mt-2"><Progress value={done} max={list.length} /></div>
          <p className="muted mt-2 text-xs">{getLayout(layout).description}</p>
        </div>
        {nextUp && <Link href={`/lessons/${nextUp.id}`} className="btn-primary">{done ? "Continue" : "Start"}: {nextUp.title} →</Link>}
      </div>
      {LEVELS.map(([lv, name, icon]) => {
        const items = list.filter((l) => l.level === lv);
        if (!items.length) return null;
        return (
          <section key={lv} className="mb-8">
            <h2 className="mb-3 text-lg font-bold">{icon} {name}</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((l) => {
                const completed = l.status === "completed";
                return (
                  <Link key={l.id} href={`/lessons/${l.id}`} className={`card group p-4 transition hover:border-brand-400 hover:shadow-md ${completed ? "border-emerald-300 dark:border-emerald-800" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold group-hover:text-brand-600">{l.title}</div>
                      {completed ? <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">✓ Done</span> : l.status ? <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">In progress</span> : null}
                    </div>
                    <div className="muted mt-1 text-xs">{l.exercises} exercises · pass at {l.min_accuracy}% accuracy{l.min_wpm ? ` and ${l.min_wpm} WPM` : ""}</div>
                    <div className="mt-3"><Progress value={l.exercises_done ?? 0} max={l.exercises} tone={completed ? "bg-emerald-500" : "bg-brand-600"} /></div>
                    {l.best_wpm !== null && <div className="muted mt-2 text-xs">Best: {Number(l.best_wpm).toFixed(0)} WPM · {Number(l.best_accuracy).toFixed(0)}%</div>}
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
