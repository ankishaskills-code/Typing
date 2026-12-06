"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DailyBars } from "@/components/Charts";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { Empty, fmtNum, GradeBadge, Spinner, StatCard } from "@/components/ui/bits";
import { api } from "@/lib/client/api";
import type { StudentRow } from "./StudentTable";

type Overview = {
  counts: { students: number; active_today: number; active_week: number; pending_assignments: number; completed_week: number };
  activity: { d: string; students: number; minutes: number; wpm: number }[];
  weakKeys: { key: string; label: string; hits: number; errorRate: number; students: number }[];
  recent: { id: number; student_id: number; name: string; title: string; net_wpm: number; accuracy: number; grade: string; created_at: string }[];
};

/** Class monitoring: activity, class-wide weak keys, students who need attention, latest tests. */
export function ClassOverview({ studentBase }: { studentBase: string }) {
  const [layout, setLayout] = useState("en-qwerty");
  const [o, setO] = useState<Overview | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  useEffect(() => { api<Overview>(`/api/teacher/overview?layout=${layout}`).then(setO); }, [layout]);
  useEffect(() => { api<{ students: StudentRow[] }>("/api/teacher/students").then((r) => setStudents(r.students)); }, []);
  if (!o) return <Spinner />;
  const c = o.counts;
  const inactive = students.filter((s) => !s.last_active || Date.now() - new Date(s.last_active).getTime() > 7 * 86400000);
  const belowTarget = students.filter((s) => s.current_wpm !== null && s.current_wpm < s.target_wpm * 0.7);
  const goalToday = students.filter((s) => (s.today_minutes ?? 0) >= s.daily_goal_minutes).length;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard icon="👥" label="Students" value={c.students ?? 0} />
        <StatCard icon="🟢" tone="green" label="Active today" value={Number(c.active_today ?? 0)} sub={`${Number(c.active_week ?? 0)} this week`} />
        <StatCard icon="🎯" tone="violet" label="Met daily goal" value={goalToday} sub="today" />
        <StatCard icon="📋" tone="amber" label="Pending assignments" value={c.pending_assignments ?? 0} />
        <StatCard icon="✅" tone="slate" label="Completed (7 days)" value={c.completed_week ?? 0} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="mb-2 font-bold">Practice minutes per day · last 14 days</h2>
          {o.activity.length ? <DailyBars data={o.activity} x="d" y="minutes" name="Minutes" unit=" min" /> : <p className="muted py-8 text-center text-sm">No practice recorded yet.</p>}
        </div>
        <div className="card card-pad">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-bold">Class weak keys</h2>
            <div className="w-52"><LayoutSelect id="wk-layout" value={layout} onChange={setLayout} /></div>
          </div>
          {!o.weakKeys.length ? <p className="muted py-8 text-center text-sm">Not enough data for this layout yet.</p> : (
            <table className="table">
              <thead><tr><th>Key</th><th className="text-right">Error rate</th><th className="text-right">Presses</th><th className="text-right">Students</th></tr></thead>
              <tbody>{o.weakKeys.map((k) => <tr key={k.key}><td className={layout.startsWith("hi") ? "font-mangal" : "font-typing"}><b>{k.label}</b></td><td className="text-right tabular-nums">{k.errorRate}%</td><td className="text-right tabular-nums">{k.hits}</td><td className="text-right tabular-nums">{k.students}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="mb-3 font-bold">Needs attention</h2>
          {!inactive.length && !belowTarget.length ? <p className="muted text-sm">Everyone is practising and on track. 🎉</p> : (
            <ul className="space-y-2 text-sm">
              {inactive.slice(0, 8).map((s) => <li key={`i${s.id}`} className="flex justify-between"><Link href={`${studentBase}/${s.id}`} className="font-semibold hover:text-brand-600">{s.name}</Link><span className="text-amber-600">no practice for 7+ days</span></li>)}
              {belowTarget.slice(0, 8).map((s) => <li key={`b${s.id}`} className="flex justify-between"><Link href={`${studentBase}/${s.id}`} className="font-semibold hover:text-brand-600">{s.name}</Link><span className="text-rose-600">{fmtNum(s.current_wpm)} WPM vs target {s.target_wpm}</span></li>)}
            </ul>
          )}
        </div>
        <div className="card card-pad">
          <h2 className="mb-3 font-bold">Latest test results</h2>
          {!o.recent.length ? <Empty title="No tests yet" /> : (
            <table className="table">
              <tbody>
                {o.recent.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`${studentBase}/${r.student_id}`} className="font-semibold hover:text-brand-600">{r.name}</Link><div className="muted text-xs">{r.title}</div></td>
                    <td className="text-right tabular-nums">{r.net_wpm.toFixed(1)} WPM<div className="muted text-xs">{r.accuracy.toFixed(1)}%</div></td>
                    <td><GradeBadge grade={r.grade} /></td>
                    <td><Link href={`/results/${r.id}`} className="btn-ghost btn-sm">View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
