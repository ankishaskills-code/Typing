"use client";
import { formatDuration, type FullStats } from "@/typing/metrics";
import type { TypingEngine } from "@/typing/engine";
import { keyForToken, LAYOUTS, tokenLabel } from "@/typing/layouts";

export function ResultPanel({ stats, title, engine, children, fingerWarnings }: { stats: FullStats; title?: string; engine?: TypingEngine; children?: React.ReactNode; fingerWarnings?: number }) {
  const rows: [string, string][] = [
    ["Net WPM", stats.netWpm.toFixed(1)],
    ["Gross WPM", stats.grossWpm.toFixed(1)],
    ["CPM", stats.cpm.toFixed(0)],
    ["Accuracy", `${stats.accuracy.toFixed(1)}%`],
    ["Time", formatDuration(stats.elapsedMs)],
    ["Keystrokes", String(stats.totalKeystrokes)],
    ["Correct chars", String(stats.correctChars)],
    ["Mistakes", String(stats.totalErrors)],
    ["Uncorrected", String(stats.incorrectChars)],
    ["Backspaces", String(stats.backspaces)],
    ["Correct words", String(stats.correctWords)],
    ["Wrong words", String(stats.incorrectWords)],
  ];
  const missed = engine
    ? engine.keyStatsArray().filter((k) => k.errors > 0).sort((a, b) => b.errors - a.errors).slice(0, 8)
    : [];
  return (
    <div className="card animate-pop p-6" data-testid="result-panel">
      {title && <h2 className="mb-4 text-xl font-bold">{title}</h2>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {rows.map(([l, v], i) => (
          <div key={l} className={`rounded-xl p-3 ${i < 4 ? "bg-brand-50 dark:bg-brand-950/60" : "bg-slate-50 dark:bg-slate-800/60"}`}>
            <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{l}</div>
            <div className="text-xl font-bold tabular-nums" data-result={l.toLowerCase().replace(/\s+/g, "-")}>{v}</div>
          </div>
        ))}
      </div>
      {(missed.length > 0 || !!fingerWarnings) && engine && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          {missed.length > 0 && <span className="muted">Keys you missed:</span>}
          {missed.map((k) => {
            const kk = keyForToken(engine.target.layout, k.key);
            const def = LAYOUTS[engine.target.layout];
            return (
              <span key={k.key} className="badge bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300">
                <span className={def.language === "hi" ? "font-mangal" : ""}>{kk && def.language === "hi" && def.inputMethod !== "phonetic" ? def.labels[kk.code]?.[kk.shift ? 1 : 0] : tokenLabel(engine.target.layout, k.key)}</span> × {k.errors}
              </span>
            );
          })}
          {!!fingerWarnings && <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">{fingerWarnings} finger/Shift warning{fingerWarnings > 1 ? "s" : ""}</span>}
        </div>
      )}
      {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
