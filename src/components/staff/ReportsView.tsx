"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MultiLine } from "@/components/Charts";
import { Empty, fmtNum, GradeBadge, PageHeader, Spinner, StatCard } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { getLayout } from "@/typing/layouts";
import type { StudentRow } from "./StudentTable";

type Attempt = { id: number; student_id: number; student_name: string; roll_no: string | null; batch: string | null; title: string; layout: string; duration_seconds: number; gross_wpm: number; net_wpm: number; cpm: number; accuracy: number; total_errors: number; grade: string; created_at: string };

const MAX_COMPARE = 8; // one fixed palette hue per student

function exportUrl(type: "attempts" | "students", format: "csv" | "xlsx", f: { batch: string; from: string; to: string }) {
  const q = new URLSearchParams({ type, format });
  if (f.batch) q.set("batch", f.batch);
  if (type === "attempts") {
    if (f.from) q.set("from", f.from);
    if (f.to) q.set("to", f.to);
  }
  return `/api/reports/export?${q}`;
}

export function ReportsView({ studentBase }: { studentBase: string }) {
  const toast = useToast();
  const [tab, setTab] = useState<"results" | "compare">("results");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [f, setF] = useState({ batch: "", language: "", from: "", to: "", studentId: "" });
  const [rows, setRows] = useState<Attempt[] | null>(null);
  const [cmp, setCmp] = useState<Set<number>>(new Set());
  const [cmpData, setCmpData] = useState<{ students: StudentRow[]; trend: { student_id: number; d: string; wpm: number; accuracy: number }[] } | null>(null);
  const [metric, setMetric] = useState<"wpm" | "accuracy">("wpm");

  useEffect(() => { api<{ students: StudentRow[] }>("/api/teacher/students").then((r) => setStudents(r.students)); }, []);
  useEffect(() => {
    setRows(null);
    const q = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => v && q.set(k, v));
    api<{ attempts: Attempt[] }>(`/api/reports/attempts?${q}`).then((r) => setRows(r.attempts)).catch((e) => toast({ kind: "error", title: "Could not load", body: e.message }));
  }, [f, toast]);
  useEffect(() => {
    if (!cmp.size) return setCmpData(null);
    api<NonNullable<typeof cmpData>>(`/api/reports/compare?ids=${[...cmp].join(",")}`).then(setCmpData).catch((e) => toast({ kind: "error", title: "Compare failed", body: e.message }));
  }, [cmp, toast]);

  const batches = useMemo(() => [...new Set(students.map((s) => s.batch).filter(Boolean))].sort() as string[], [students]);
  const summary = useMemo(() => {
    if (!rows?.length) return null;
    const n = rows.length;
    return {
      n,
      students: new Set(rows.map((r) => r.student_id)).size,
      avgWpm: rows.reduce((s, r) => s + r.net_wpm, 0) / n,
      avgAcc: rows.reduce((s, r) => s + r.accuracy, 0) / n,
      best: Math.max(...rows.map((r) => r.net_wpm)),
    };
  }, [rows]);

  // one row per day, one column per student (fixed slot = order of selection)
  const order = [...cmp];
  const chart = useMemo(() => {
    if (!cmpData) return [];
    const byDay = new Map<string, Record<string, unknown>>();
    for (const t of cmpData.trend) {
      const row = byDay.get(t.d) ?? { d: t.d };
      row[`s${t.student_id}`] = metric === "wpm" ? t.wpm : t.accuracy;
      byDay.set(t.d, row);
    }
    return [...byDay.values()].sort((a, b) => String(a.d).localeCompare(String(b.d)));
  }, [cmpData, metric]);

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Test results, student comparison and spreadsheet export."
        actions={
          <div className="flex flex-wrap gap-2">
            <a className="btn-secondary btn-sm" href={exportUrl("attempts", "csv", f)} download>⬇ Results CSV</a>
            <a className="btn-secondary btn-sm" href={exportUrl("attempts", "xlsx", f)} download data-testid="export-xlsx">⬇ Results Excel</a>
            <a className="btn-secondary btn-sm" href={exportUrl("students", "csv", f)} download>⬇ Students CSV</a>
            <a className="btn-secondary btn-sm" href={exportUrl("students", "xlsx", f)} download>⬇ Students Excel</a>
          </div>
        }
      />
      <div className="mb-4 flex gap-2" role="tablist">
        {(["results", "compare"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === t ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
            {t === "results" ? "Test results" : "Compare students"}
          </button>
        ))}
      </div>

      {tab === "results" && (
        <>
          <div className="card card-pad mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div><label className="label" htmlFor="st">Student</label><select id="st" className="input" value={f.studentId} onChange={(e) => setF({ ...f, studentId: e.target.value })}><option value="">All</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><label className="label" htmlFor="b">Batch</label><select id="b" className="input" value={f.batch} onChange={(e) => setF({ ...f, batch: e.target.value })}><option value="">All</option>{batches.map((b) => <option key={b}>{b}</option>)}</select></div>
            <div><label className="label" htmlFor="l">Language</label><select id="l" className="input" value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}><option value="">All</option><option value="en">English</option><option value="hi">Hindi</option></select></div>
            <div><label className="label" htmlFor="from">From</label><input id="from" type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></div>
            <div><label className="label" htmlFor="to">To</label><input id="to" type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div>
          </div>
          {summary && (
            <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              <StatCard label="Tests" value={summary.n} sub={`${summary.students} students`} />
              <StatCard label="Average net WPM" value={fmtNum(summary.avgWpm)} tone="amber" />
              <StatCard label="Average accuracy" value={`${fmtNum(summary.avgAcc)}%`} tone="rose" />
              <StatCard label="Best net WPM" value={fmtNum(summary.best)} tone="green" />
            </div>
          )}
          {!rows ? <Spinner /> : !rows.length ? <Empty title="No test results" body="No test matches these filters." /> : (
            <div className="card overflow-x-auto">
              <table className="table">
                <thead><tr><th>Date</th><th>Student</th><th>Test</th><th>Layout</th><th className="text-right">Net WPM</th><th className="text-right">Gross</th><th className="text-right">CPM</th><th className="text-right">Accuracy</th><th className="text-right">Errors</th><th>Grade</th><th></th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap text-sm">{new Date(r.created_at).toLocaleString()}</td>
                      <td><Link href={`${studentBase}/${r.student_id}`} className="font-semibold hover:text-brand-600">{r.student_name}</Link><div className="muted text-xs">{[r.roll_no, r.batch].filter(Boolean).join(" · ")}</div></td>
                      <td>{r.title}</td>
                      <td className="whitespace-nowrap">{getLayout(r.layout).name}</td>
                      <td className="text-right font-semibold tabular-nums">{r.net_wpm.toFixed(1)}</td>
                      <td className="text-right tabular-nums">{r.gross_wpm.toFixed(1)}</td>
                      <td className="text-right tabular-nums">{r.cpm.toFixed(0)}</td>
                      <td className="text-right tabular-nums">{r.accuracy.toFixed(1)}%</td>
                      <td className="text-right tabular-nums">{r.total_errors}</td>
                      <td><GradeBadge grade={r.grade} /></td>
                      <td><Link href={`/results/${r.id}`} className="btn-ghost btn-sm">View</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === "compare" && (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div className="card card-pad">
            <div className="label">Choose up to {MAX_COMPARE} students</div>
            <div className="max-h-[480px] space-y-1 overflow-y-auto">
              {students.map((s) => {
                const on = cmp.has(s.id);
                const slot = order.indexOf(s.id) + 1;
                return (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                    <input type="checkbox" checked={on} disabled={!on && cmp.size >= MAX_COMPARE} onChange={() => { const n = new Set(cmp); if (on) n.delete(s.id); else n.add(s.id); setCmp(n); }} />
                    {on && <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: `var(--series-${slot})` }} />}
                    <span className="flex-1">{s.name}</span><span className="muted text-xs">{s.batch}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="space-y-4">
            {!cmp.size ? <Empty title="Select students to compare" body="Daily average speed and accuracy over the last 30 days." /> : !cmpData ? <Spinner /> : (
              <>
                <div className="card card-pad">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="font-bold">{metric === "wpm" ? "Daily average net WPM" : "Daily average accuracy"} · last 30 days</h2>
                    <select className="input h-8 w-auto py-0 text-sm" value={metric} onChange={(e) => setMetric(e.target.value as "wpm" | "accuracy")} aria-label="Measure">
                      <option value="wpm">Net WPM</option><option value="accuracy">Accuracy</option>
                    </select>
                  </div>
                  {chart.length ? (
                    <MultiLine data={chart} x="d" unit={metric === "wpm" ? " WPM" : "%"} series={order.map((id, i) => ({ key: `s${id}`, name: students.find((s) => s.id === id)?.name ?? `#${id}`, slot: i + 1 }))} />
                  ) : <p className="muted py-8 text-center text-sm">No practice in the last 30 days for these students.</p>}
                </div>
                <div className="card overflow-x-auto">
                  <table className="table">
                    <thead><tr><th>Student</th><th className="text-right">Current WPM</th><th className="text-right">Best test</th><th className="text-right">Accuracy</th><th className="text-right">Practice</th><th className="text-right">Tests</th><th className="text-right">Lessons</th></tr></thead>
                    <tbody>
                      {order.map((id, i) => {
                        const s = cmpData.students.find((x) => x.id === id);
                        if (!s) return null;
                        return (
                          <tr key={id}>
                            <td><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: `var(--series-${i + 1})` }} />{s.name}</td>
                            <td className="text-right tabular-nums">{fmtNum(s.current_wpm)}</td>
                            <td className="text-right tabular-nums">{fmtNum(s.best_wpm)}</td>
                            <td className="text-right tabular-nums">{s.avg_accuracy !== null ? `${fmtNum(s.avg_accuracy)}%` : "—"}</td>
                            <td className="text-right tabular-nums">{s.practice_minutes} min</td>
                            <td className="text-right tabular-nums">{s.tests}</td>
                            <td className="text-right tabular-nums">{s.lessons_completed}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
