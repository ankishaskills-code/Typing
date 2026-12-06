"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppShell";
import { Empty, PageHeader, Spinner } from "@/components/ui/bits";
import { api } from "@/lib/client/api";

type Row = { student_id: number; name: string; batch: string | null; best_wpm: number; avg_accuracy: number; tests: number };
type Data = { rows: Row[]; me: number; minAccuracy: number; batches: string[] };

export default function LeaderboardPage() {
  const { student } = useApp();
  const [period, setPeriod] = useState("week");
  const [language, setLanguage] = useState("en");
  const [batch, setBatch] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    const q = new URLSearchParams({ period, language });
    if (batch) q.set("batch", batch);
    api<Data>(`/api/leaderboard?${q}`).then(setData).catch((e) => setError(e.message));
  }, [period, language, batch]);
  if (error) return <div className="card card-pad">{error}</div>;
  const medal = ["🥇", "🥈", "🥉"];
  return (
    <div>
      <PageHeader title="Leaderboard" subtitle={data ? `Best net WPM in tests of 1 minute or longer, with at least ${data.minAccuracy}% accuracy.` : undefined} />
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="input w-auto" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period">
          <option value="today">Today</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option><option value="all">All time</option>
        </select>
        <select className="input w-auto" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
          <option value="en">English</option><option value="hi">Hindi</option>
        </select>
        {data && data.batches.length > 0 && (
          <select className="input w-auto" value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch">
            <option value="">All batches</option>{data.batches.map((b) => <option key={b}>{b}</option>)}
          </select>
        )}
        {student?.batch && !batch && <button className="btn-ghost btn-sm" onClick={() => setBatch(student.batch!)}>My batch</button>}
      </div>
      {!data ? <Spinner /> : !data.rows.length ? <Empty title="No qualifying results yet" body="Take a test of one minute or longer to appear here." /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th className="w-16">Rank</th><th>Student</th><th>Batch</th><th className="text-right">Best net WPM</th><th className="text-right">Avg accuracy</th><th className="text-right">Tests</th></tr></thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={r.student_id} className={r.student_id === data.me ? "bg-brand-50 font-semibold dark:bg-brand-950/60" : ""}>
                  <td className="text-lg">{medal[i] ?? i + 1}</td>
                  <td>{r.name}{r.student_id === data.me && " (you)"}</td>
                  <td>{r.batch ?? "—"}</td>
                  <td className="text-right tabular-nums">{Number(r.best_wpm).toFixed(1)}</td>
                  <td className="text-right tabular-nums">{Number(r.avg_accuracy).toFixed(1)}%</td>
                  <td className="text-right tabular-nums">{r.tests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
