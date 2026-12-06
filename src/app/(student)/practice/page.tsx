"use client";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppShell";
import { PageHeader } from "@/components/ui/bits";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { TypingSession, type SessionFinish } from "@/components/typing/TypingSession";
import { ResultPanel } from "@/components/typing/ResultPanel";
import { VirtualKeyboard } from "@/components/typing/VirtualKeyboard";
import { generatePractice, PRACTICE_MODES, selectableKeys, type PracticeMode } from "@/typing/content";
import { getLayout, type LayoutCode } from "@/typing/layouts";
import { recordSession } from "@/lib/client/record";
import { useResultToasts } from "@/lib/client/useResultToasts";
import { api } from "@/lib/client/api";
import { useToast } from "@/components/ui/Toast";

type Phase = "setup" | "typing" | "done";

export default function PracticePage() {
  const { student, settings } = useApp();
  const toast = useToast();
  const showToasts = useResultToasts();
  const [layout, setLayout] = useState<LayoutCode>((student?.preferred_layout ?? settings.default_layout) as LayoutCode);
  const [mode, setMode] = useState<PracticeMode>("home-row");
  const [words, setWords] = useState(30);
  const [timed, setTimed] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set(["KeyF", "KeyJ"]));
  const [custom, setCustom] = useState("");
  const [weak, setWeak] = useState<{ key: string; label: string; errorRate: number }[]>([]);
  const [passages, setPassages] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("setup");
  const [result, setResult] = useState<SessionFinish | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ passages: { content: string }[] }>(`/api/passages?layout=${layout}`).then((r) => setPassages(r.passages.map((p) => p.content))).catch(() => setPassages([]));
    api<{ weak: { key: string; label: string; errorRate: number }[] }>(`/api/keys/weak?layout=${layout}`).then((r) => setWeak(r.weak)).catch(() => setWeak([]));
  }, [layout]);

  const keyOptions = selectableKeys(layout);
  const build = useCallback((): string => {
    const tokens =
      mode === "keys" ? keyOptions.filter((k) => selected.has(k.code)).map((k) => k.token)
      : mode === "weak-keys" ? weak.map((w) => w.key)
      : undefined;
    return generatePractice({ layout, mode, words, tokens, passages, custom });
  }, [layout, mode, words, selected, weak, passages, custom, keyOptions]);

  const start = () => {
    if (mode === "weak-keys" && weak.length === 0) return toast({ kind: "info", title: "No weak keys yet", body: "Practise a few lessons or tests first; weak keys are detected automatically." });
    if (mode === "keys" && selected.size === 0) return toast({ kind: "error", title: "Select at least one key" });
    const t = build();
    if (!t.trim()) return toast({ kind: "error", title: mode === "custom" ? "Enter or upload some text first" : "Could not generate practice text" });
    const prepared = getLayout(layout).prepare(t);
    if (!prepared.keys.length) return toast({ kind: "error", title: "This text cannot be typed with the selected layout" });
    setText(t);
    setResult(null);
    setPhase("typing");
  };

  const onFinish = useCallback(
    async (r: SessionFinish) => {
      setResult(r);
      setPhase("done");
      setSaving(true);
      try {
        showToasts(await recordSession(r, { activity: "practice", mode }));
      } catch (e) {
        toast({ kind: "error", title: "Result not saved", body: (e as Error).message });
      } finally {
        setSaving(false);
      }
    },
    [mode, showToasts, toast],
  );

  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 500_000) return toast({ kind: "error", title: "File too large (max 500 KB)" });
    setCustom((await f.text()).slice(0, 20000));
  };

  if (phase === "typing") {
    return (
      <TypingSession
        text={text}
        layout={layout}
        durationSec={timed || null}
        allowFinishEarly
        onFinish={onFinish}
        onRestart={() => setText(build())}
        title={<div className="flex items-center gap-2"><button className="btn-ghost btn-sm" onClick={() => setPhase("setup")}>← Modes</button><h1 className="text-lg font-bold">{PRACTICE_MODES.find((m) => m.id === mode)?.name} Practice</h1></div>}
      />
    );
  }
  if (phase === "done" && result) {
    return (
      <div className="space-y-4">
        <PageHeader title="Practice complete" subtitle={saving ? "Saving…" : "Your result has been recorded in your progress."} />
        <ResultPanel stats={result.stats} engine={result.engine} fingerWarnings={result.fingerWarnings}>
          <button className="btn-primary" onClick={start}>Practice again (new text)</button>
          <button className="btn-secondary" onClick={() => setPhase("typing")}>Retry same text</button>
          <button className="btn-ghost" onClick={() => setPhase("setup")}>Change mode</button>
        </ResultPanel>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Practice" subtitle="Choose a mode. Every practice session updates your statistics and weak-key analysis." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {PRACTICE_MODES.map((m) => (
            <button key={m.id} onClick={() => setMode(m.id)} data-mode={m.id} className={`card p-4 text-left transition hover:border-brand-400 ${mode === m.id ? "border-brand-500 ring-2 ring-brand-200 dark:ring-brand-900" : ""}`}>
              <div className="text-2xl">{m.icon}</div>
              <div className="mt-2 font-semibold">{m.name}</div>
              <div className="muted mt-1 text-xs">{m.description}</div>
            </button>
          ))}
        </div>
        <div className="card card-pad h-fit space-y-4">
          <div>
            <label className="label" htmlFor="layout">Keyboard layout</label>
            <LayoutSelect value={layout} onChange={(v) => setLayout(v as LayoutCode)} />
          </div>
          {!["custom", "paragraph"].includes(mode) && (
            <div>
              <label className="label" htmlFor="words">Length: {words} words</label>
              <input id="words" type="range" min={10} max={120} step={5} value={words} onChange={(e) => setWords(Number(e.target.value))} className="w-full" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="timed">Time limit</label>
            <select id="timed" className="input" value={timed} onChange={(e) => setTimed(Number(e.target.value))}>
              <option value={0}>No limit (finish the text)</option>
              <option value={60}>1 minute</option>
              <option value={120}>2 minutes</option>
              <option value={300}>5 minutes</option>
              <option value={600}>10 minutes</option>
            </select>
          </div>
          {mode === "weak-keys" && (
            <div className="text-sm">
              {weak.length ? (
                <>
                  <div className="label">Your weakest keys</div>
                  <div className="flex flex-wrap gap-1">{weak.map((w) => <span key={w.key} className="badge bg-rose-100 font-mangal text-rose-800 dark:bg-rose-900/50 dark:text-rose-300">{w.label} · {w.errorRate}%</span>)}</div>
                </>
              ) : <p className="muted">No weak keys detected yet for this layout. They appear after a few sessions.</p>}
            </div>
          )}
          {mode === "custom" && (
            <div className="space-y-2">
              <label className="label" htmlFor="custom">Your text</label>
              <textarea id="custom" className={`input h-40 ${getLayout(layout).language === "hi" ? "font-mangal" : ""}`} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Paste or type any text…" />
              <label className="btn-secondary btn-sm cursor-pointer">Upload .txt file<input type="file" accept=".txt,text/plain" className="hidden" onChange={(e) => upload(e.target.files?.[0])} /></label>
            </div>
          )}
          <button className="btn-primary w-full" onClick={start} data-testid="start-practice">Start practice</button>
        </div>
      </div>
      {mode === "keys" && (
        <div className="card card-pad mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">Select the keys to practise</div>
              <div className="muted text-sm">Click keys on the keyboard. Selected: {selected.size}</div>
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary btn-sm" onClick={() => setSelected(new Set(["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon"]))}>Home row</button>
              <button className="btn-ghost btn-sm" onClick={() => setSelected(new Set())}>Clear</button>
            </div>
          </div>
          <VirtualKeyboard
            layout={layout}
            variant="compact"
            selected={selected}
            onKeyClick={(code) => {
              if (!keyOptions.some((k) => k.code === code)) return;
              setSelected((s) => {
                const n = new Set(s);
                if (n.has(code)) n.delete(code);
                else n.add(code);
                return n;
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
