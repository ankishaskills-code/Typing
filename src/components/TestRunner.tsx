"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { TypingSession, type SessionFinish } from "@/components/typing/TypingSession";
import { ResultPanel } from "@/components/typing/ResultPanel";
import { useApp } from "@/components/AppShell";
import { useToast } from "@/components/ui/Toast";
import { recordSession } from "@/lib/client/record";
import { useResultToasts } from "@/lib/client/useResultToasts";
import { formatDuration } from "@/typing/metrics";
import { getLayout, type LayoutCode } from "@/typing/layouts";

/** Exam-style timed test: instructions → 3-2-1 countdown → typing → saved result report. */
export function TestRunner({ text, layout, durationSec, allowBackspace, title, description, testId, onNewPassage }: {
  text: string; layout: LayoutCode; durationSec: number; allowBackspace: boolean; title: string; description?: string | null; testId?: number; onNewPassage?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const showToasts = useResultToasts();
  const { settings } = useApp();
  const [phase, setPhase] = useState<"ready" | "countdown" | "typing" | "saving" | "local">("ready");
  const [count, setCount] = useState(3);
  const [result, setResult] = useState<SessionFinish | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (phase !== "countdown") return;
    if (count === 0) {
      setPhase("typing");
      return;
    }
    const t = setTimeout(() => setCount((c) => c - 1), 800);
    return () => clearTimeout(t);
  }, [phase, count]);

  useEffect(() => {
    if (phase !== "ready") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        setCount(3);
        setPhase("countdown");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const onFinish = useCallback(
    async (r: SessionFinish) => {
      setResult(r);
      setPhase("saving");
      try {
        const res = await recordSession(r, { activity: "test", testId, title, durationSeconds: testId ? undefined : durationSec });
        showToasts(res);
        if (res.ok && res.data.attemptId) {
          router.push(`/reports/${res.data.attemptId}?new=1`);
          return;
        }
        if (!res.ok && "skipped" in res) toast({ kind: "info", title: "Nothing typed", body: "The test was not saved because no keys were typed." });
      } catch (e) {
        toast({ kind: "error", title: "Result not saved", body: (e as Error).message });
      }
      setPhase("local");
    },
    [testId, title, durationSec, router, showToasts, toast],
  );

  const def = getLayout(layout);
  if (phase === "ready" || phase === "countdown") {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card relative overflow-hidden p-8 text-center">
          {phase === "countdown" && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/90 dark:bg-slate-900/90">
              <div key={count} className="animate-[pop_0.8s_ease-out] text-8xl font-black text-brand-600" aria-live="assertive">{count || "Go!"}</div>
            </div>
          )}
          <div className="text-5xl">⏱️</div>
          <h1 className="mt-3 text-2xl font-bold">{title}</h1>
          {description && <p className="muted mt-2">{description}</p>}
          <div className="mt-6 grid grid-cols-3 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="muted text-xs">Duration</div><div className="text-lg font-bold">{formatDuration(durationSec * 1000)}</div></div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="muted text-xs">Layout</div><div className="text-base font-bold">{def.name}</div></div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="muted text-xs">Backspace</div><div className="text-lg font-bold">{allowBackspace ? "Allowed" : "Disabled"}</div></div>
          </div>
          <ul className="muted mx-auto mt-6 max-w-md space-y-1 text-left text-sm">
            <li>• The timer starts with your first keystroke.</li>
            <li>• Leaving the window pauses the test; it resumes when you click back.</li>
            <li>• {settings.block_paste ? "Copy and paste are disabled." : "Type the text exactly as shown."} Mistakes stay red until corrected.</li>
            <li>• Net WPM deducts uncorrected errors; accuracy counts every wrong keystroke.</li>
          </ul>
          <button className="btn-primary mt-7 px-8 py-3 text-base" onClick={() => { setCount(3); setPhase("countdown"); }} data-testid="begin-test">Begin test (Enter)</button>
        </div>
      </div>
    );
  }
  if (phase === "saving") return <div className="card card-pad text-center">Saving your result…</div>;
  if (phase === "local" && result) {
    return (
      <div className="mx-auto max-w-5xl">
        <ResultPanel stats={result.stats} engine={result.engine} title={title} fingerWarnings={result.fingerWarnings}>
          <button className="btn-primary" onClick={() => { setRun((r) => r + 1); onNewPassage?.(); setPhase("ready"); }}>Take again</button>
        </ResultPanel>
      </div>
    );
  }
  return (
    <TypingSession
      key={run}
      text={text}
      layout={layout}
      durationSec={durationSec}
      allowBackspace={allowBackspace}
      blockPaste={settings.block_paste}
      examMode
      allowFinishEarly
      onFinish={onFinish}
      onRestart={() => { setRun((r) => r + 1); setPhase("ready"); }}
      title={<h1 className="text-lg font-bold">{title}</h1>}
    />
  );
}
