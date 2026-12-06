"use client";
import { formatDuration, type FullStats } from "@/typing/metrics";

export function StatsBar({ stats, remainingMs, className = "" }: { stats: FullStats; remainingMs?: number | null; className?: string }) {
  const items: [string, string, string, string][] = [
    ["WPM", String(Math.round(stats.netWpm)), `Gross ${Math.round(stats.grossWpm)}`, "text-brand-600 dark:text-brand-400"],
    ["Accuracy", `${stats.accuracy.toFixed(1)}%`, `Text ${stats.textAccuracy.toFixed(0)}%`, stats.accuracy >= 95 ? "text-emerald-600 dark:text-emerald-400" : stats.accuracy >= 85 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400"],
    ["CPM", String(Math.round(stats.cpm)), "correct chars/min", "text-violet-600 dark:text-violet-400"],
    [remainingMs != null ? "Time Left" : "Time", formatDuration(remainingMs != null ? remainingMs : stats.elapsedMs), remainingMs != null ? `${formatDuration(stats.elapsedMs)} elapsed` : "elapsed", remainingMs != null && remainingMs < 10000 ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-100"],
    ["Errors", String(stats.totalErrors), `${stats.incorrectChars} uncorrected`, stats.totalErrors ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-100"],
  ];
  return (
    <div className={`grid grid-cols-5 divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 ${className}`} data-testid="stats-bar">
      {items.map(([label, value, sub, color]) => (
        <div key={label} className="px-2 py-2 text-center [@media(max-height:820px)]:py-1">
          <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase sm:text-xs">{label}</div>
          <div className={`text-xl font-bold tabular-nums sm:text-2xl [@media(max-height:820px)]:text-xl ${color}`} data-stat={label}>{value}</div>
          <div className="hidden text-[11px] text-slate-400 sm:block [@media(max-height:820px)]:hidden">{sub}</div>
        </div>
      ))}
    </div>
  );
}
