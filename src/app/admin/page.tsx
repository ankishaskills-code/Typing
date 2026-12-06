"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DailyBars } from "@/components/Charts";
import { ClassOverview } from "@/components/staff/ClassOverview";
import { Empty, fmtNum, GradeBadge, PageHeader, Spinner, StatCard } from "@/components/ui/bits";
import { api } from "@/lib/client/api";

type Overview = {
  counts: Record<string, number>;
  activity: { d: string; students: number; minutes: number; wpm: number }[];
  recent: { id: number; name: string; title: string; net_wpm: number; accuracy: number; grade: string; created_at: string }[];
  top: { id: number; name: string; batch: string | null; best_wpm: number; accuracy: number }[];
  grades: { grade: string; n: number }[];
};

export default function AdminHome() {
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => { api<Overview>("/api/admin/overview").then(setO); }, []);
  if (!o) return <Spinner />;
  const c = o.counts;
  return (
    <div className="space-y-6">
      <PageHeader title="Admin Dashboard" subtitle="Institute-wide activity and performance." actions={<div className="flex gap-2"><Link href="/admin/students" className="btn-primary">+ Add student</Link><Link href="/admin/reports" className="btn-secondary">Reports</Link></div>} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
        <StatCard icon="👥" label="Active students" value={c.students} />
        <StatCard icon="🧑‍🏫" tone="violet" label="Teachers" value={c.teachers} />
        <StatCard icon="🟢" tone="green" label="Practised today" value={c.active_today} />
        <StatCard icon="📝" tone="amber" label="Tests today" value={c.attempts_today} sub={`${c.attempts} total`} />
        <StatCard icon="⏱️" tone="slate" label="Practice hours" value={fmtNum(c.practice_hours)} />
        <StatCard icon="🏅" tone="rose" label="Certificates" value={c.certificates} sub={c.certificate_requests ? `${c.certificate_requests} request(s) waiting` : c.avg_wpm_30d ? `avg ${fmtNum(c.avg_wpm_30d)} WPM (30 d)` : undefined} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <h2 className="mb-2 font-bold">Students practising per day · last 14 days</h2>
          {o.activity.length ? <DailyBars data={o.activity} x="d" y="students" name="Students" /> : <p className="muted py-8 text-center text-sm">No practice recorded yet.</p>}
        </div>
        <div className="card card-pad">
          <h2 className="mb-2 font-bold">Grade distribution (all tests)</h2>
          {o.grades.length ? <DailyBars data={o.grades} x="grade" y="n" name="Tests" dateAxis={false} color="var(--series-2)" /> : <p className="muted py-8 text-center text-sm">No tests yet.</p>}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="mb-3 font-bold">Top students · 30 days</h2>
          {!o.top.length ? <Empty title="No tests in the last 30 days" /> : (
            <table className="table"><tbody>{o.top.map((t, i) => (
              <tr key={t.id}><td className="w-8">{i + 1}</td><td><Link href={`/admin/students/${t.id}`} className="font-semibold hover:text-brand-600">{t.name}</Link><div className="muted text-xs">{t.batch}</div></td><td className="text-right tabular-nums">{Number(t.best_wpm).toFixed(1)} WPM</td><td className="text-right tabular-nums">{Number(t.accuracy).toFixed(1)}%</td></tr>
            ))}</tbody></table>
          )}
        </div>
        <div className="card card-pad">
          <h2 className="mb-3 font-bold">Latest tests</h2>
          {!o.recent.length ? <Empty title="No tests yet" /> : (
            <table className="table"><tbody>{o.recent.map((r) => (
              <tr key={r.id}><td><div className="font-semibold">{r.name}</div><div className="muted text-xs">{r.title} · {new Date(r.created_at).toLocaleString()}</div></td><td className="text-right tabular-nums">{r.net_wpm.toFixed(1)} WPM</td><td><GradeBadge grade={r.grade} /></td><td><Link href={`/results/${r.id}`} className="btn-ghost btn-sm">View</Link></td></tr>
            ))}</tbody></table>
          )}
        </div>
      </div>
      <h2 className="pt-2 text-lg font-bold">Monitoring</h2>
      <ClassOverview studentBase="/admin/students" />
    </div>
  );
}
