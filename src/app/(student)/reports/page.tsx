"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TrendLine } from "@/components/Charts";
import { Empty, fmtDate, GradeBadge, PageHeader, Spinner, StatCard } from "@/components/ui/bits";
import { api } from "@/lib/client/api";
import { getLayout } from "@/typing/layouts";

type Attempt = { id: number; title: string; layout: string; duration_seconds: number; elapsed_ms: number; gross_wpm: number; net_wpm: number; cpm: number; accuracy: number; total_errors: number; grade: string; created_at: string; certificate_no: string | null };

export default function ReportsPage() {
  const [rows, setRows] = useState<Attempt[] | null>(null);
  const [lang, setLang] = useState<"all" | "en" | "hi">("all");
  useEffect(() => { api<{ attempts: Attempt[] }>("/api/attempts?limit=500").then((r) => setRows(r.attempts)); }, []);
  if (!rows) return <Spinner />;
  const list = rows.filter((r) => lang === "all" || r.layout.startsWith(lang + "-"));
  const best = list.reduce((m, r) => Math.max(m, r.net_wpm), 0);
  const avgAcc = list.length ? list.reduce((s, r) => s + r.accuracy, 0) / list.length : 0;
  const avgWpm = list.length ? list.reduce((s, r) => s + r.net_wpm, 0) / list.length : 0;
  const trend = [...list].reverse().map((r) => ({ label: fmtDate(r.created_at), value: r.net_wpm }));

  return (
    <div>
      <PageHeader
        title="My Results"
        subtitle="Every typing test you have taken. Open a result to download the PDF report or your certificate."
        actions={
          <div className="flex rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-800">
            {(["all", "en", "hi"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={`rounded-md px-3 py-1 font-semibold ${lang === l ? "bg-white shadow dark:bg-slate-900" : "text-slate-500"}`}>{l === "all" ? "All" : l === "en" ? "English" : "Hindi"}</button>
            ))}
          </div>
        }
      />
      {!list.length ? (
        <Empty title="No test results yet" body="Take a typing test to get your first official result." action={{ href: "/tests", label: "Take a test" }} />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard label="Tests taken" value={list.length} />
            <StatCard label="Best net WPM" value={best.toFixed(1)} />
            <StatCard label="Average net WPM" value={avgWpm.toFixed(1)} />
            <StatCard label="Average accuracy" value={`${avgAcc.toFixed(1)}%`} />
          </div>
          {trend.length > 1 && (
            <div className="card card-pad mb-6">
              <h2 className="mb-2 font-bold">Net WPM per test</h2>
              <TrendLine data={trend} x="label" y="value" name="Net WPM" unit=" WPM" height={220} />
            </div>
          )}
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Date</th><th>Test</th><th>Layout</th><th className="text-right">Net WPM</th><th className="text-right">Gross</th><th className="text-right">CPM</th><th className="text-right">Accuracy</th><th className="text-right">Errors</th><th>Grade</th><th></th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                    <td>{r.title}</td>
                    <td className="whitespace-nowrap">{getLayout(r.layout).name}</td>
                    <td className="text-right font-semibold tabular-nums">{r.net_wpm.toFixed(1)}</td>
                    <td className="text-right tabular-nums">{r.gross_wpm.toFixed(1)}</td>
                    <td className="text-right tabular-nums">{r.cpm.toFixed(0)}</td>
                    <td className="text-right tabular-nums">{r.accuracy.toFixed(1)}%</td>
                    <td className="text-right tabular-nums">{r.total_errors}</td>
                    <td><GradeBadge grade={r.grade} /> {r.certificate_no && <span title={`Certificate ${r.certificate_no}`}>🏅</span>}</td>
                    <td><Link href={`/reports/${r.id}`} className="btn-ghost btn-sm">View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
