"use client";
import Link from "next/link";
import { DailyBars, TrendLine } from "@/components/Charts";
import { VirtualKeyboard } from "@/components/typing/VirtualKeyboard";
import { Empty, fmtDate, fmtNum, GradeBadge, Progress, StatCard } from "@/components/ui/bits";
import { getLayout, keyForToken, LAYOUTS, type LayoutCode } from "@/typing/layouts";

export interface DashboardData {
  profile: { student_id: number; name: string; username: string; roll_no: string | null; batch: string | null; teacher_name: string | null; daily_goal_minutes: number; target_wpm: number; target_accuracy: number; preferred_layout: string; last_login_at: string | null };
  summary: { practiceMinutes: number; sessions: number; lessonsCompleted: number; lessonsTotal: number; currentWpm: number; bestWpm: number; bestSessionWpm: number; avgAccuracy: number; testsAttempted: number; avgTestWpm: number; todayMinutes: number; dailyGoal: number; streak: number };
  lessonProgress: { level: string; layout: string; total: number; completed: number }[];
  history: { date: string; minutes: number; wpm: number | null; accuracy: number | null; sessions: number }[];
  testTrend: { id: number; created_at: string; net_wpm: number; accuracy: number }[];
  keyLayout: string;
  keyLayouts: string[];
  keys: { weak: KeyRow[]; strong: KeyRow[]; all: KeyRow[] };
  achievements: { code: string; name: string; description: string; icon: string; earned_at: string | null }[];
  recentAttempts: { id: number; title: string; layout: string; duration_seconds: number; net_wpm: number; accuracy: number; grade: string; created_at: string }[];
  recentSessions: { id: number; activity: string; mode: string | null; layout: string; duration_ms: number; net_wpm: number; accuracy: number; created_at: string }[];
  assignments: { id: number; type: string; status: string; due_date: string | null; notes: string | null; target_wpm: number | null; target_accuracy: number | null; target_minutes: number | null; lesson_id: number | null; lesson_title: string | null; test_id: number | null; test_title: string | null; assigned_by_name: string }[];
  games: { game: string; best: number; plays: number; level: number }[];
}
type KeyRow = { key: string; label: string; hits: number; errors: number; errorRate: number; avgMs: number };

const GAME_NAMES: Record<string, string> = { race: "Typing Race", "word-challenge": "Word Challenge", "falling-words": "Falling Words", "time-attack": "Time Attack", accuracy: "Accuracy Challenge", daily: "Daily Challenge" };

function GoalRing({ value, goal }: { value: number; goal: number }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="h-24 w-24" role="img" aria-label={`${Math.round(pct * 100)}% of daily goal`}>
      <circle cx="40" cy="40" r={r} fill="none" stroke="var(--viz-grid)" strokeWidth="8" />
      <circle cx="40" cy="40" r={r} fill="none" stroke={pct >= 1 ? "var(--series-6)" : "var(--series-1)"} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 40 40)" />
      <text x="40" y="44" textAnchor="middle" className="fill-slate-800 text-[15px] font-bold dark:fill-slate-100">{Math.round(pct * 100)}%</text>
    </svg>
  );
}

function KeyList({ rows, layout, tone }: { rows: KeyRow[]; layout: string; tone: "weak" | "strong" }) {
  const def = LAYOUTS[layout as LayoutCode];
  if (!rows.length) return <p className="muted text-sm">Not enough data yet.</p>;
  return (
    <div className="space-y-1.5">
      {rows.map((r) => {
        const k = keyForToken(layout as LayoutCode, r.key);
        const glyph = k && def?.language === "hi" && def.inputMethod !== "phonetic" ? def.labels[k.code]?.[k.shift ? 1 : 0] : r.key === " " ? "Space" : r.key;
        return (
          <div key={r.key} className="flex items-center gap-2 text-sm">
            <kbd className={`flex h-7 min-w-9 items-center justify-center rounded-md border px-1.5 font-semibold ${def?.language === "hi" ? "font-mangal" : "font-typing"} ${tone === "weak" ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200" : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>{glyph}</kbd>
            <div className="flex-1"><Progress value={tone === "weak" ? r.errorRate : 100 - r.errorRate} tone={tone === "weak" ? "bg-rose-500" : "bg-emerald-500"} /></div>
            <span className="w-28 text-right text-xs text-slate-500 tabular-nums">{r.errorRate}% err · {r.avgMs}ms</span>
          </div>
        );
      })}
    </div>
  );
}

export function StudentReport({ data, staff, onLayout, actions }: { data: DashboardData; staff?: boolean; onLayout?: (l: string) => void; actions?: React.ReactNode }) {
  const s = data.summary;
  const def = getLayout(data.keyLayout);
  const heat: Record<string, { value: number; title: string }> = {};
  for (const k of data.keys.all) {
    const pk = keyForToken(def.code, k.key);
    if (!pk) continue;
    const prev = heat[pk.code];
    const v = Math.min(1, k.errorRate / 15);
    if (!prev || prev.value < v) heat[pk.code] = { value: v, title: `${k.label}: ${k.errorRate}% errors over ${k.hits} presses, ${k.avgMs} ms average` };
  }
  const levelRows = ["beginner", "intermediate", "advanced"].map((lv) => {
    const rows = data.lessonProgress.filter((r) => r.level === lv);
    return { level: lv, total: rows.reduce((a, r) => a + r.total, 0), completed: rows.reduce((a, r) => a + r.completed, 0) };
  });
  const byLayout = Object.values(
    data.lessonProgress.reduce<Record<string, { layout: string; total: number; completed: number }>>((acc, r) => {
      acc[r.layout] ??= { layout: r.layout, total: 0, completed: 0 };
      acc[r.layout].total += r.total;
      acc[r.layout].completed += r.completed;
      return acc;
    }, {}),
  );
  const pending = data.assignments.filter((a) => a.status === "pending");
  const earned = data.achievements.filter((a) => a.earned_at).length;

  return (
    <div className="space-y-6" data-testid="student-report">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1">
          <h1 className="page-title">{staff ? data.profile.name : `Welcome back, ${data.profile.name.split(" ")[0]}!`}</h1>
          <p className="muted text-sm">
            {[data.profile.roll_no && `Roll ${data.profile.roll_no}`, data.profile.batch, data.profile.teacher_name && `Teacher: ${data.profile.teacher_name}`, `@${data.profile.username}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        {actions}
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="card card-pad flex items-center gap-4">
          <GoalRing value={s.todayMinutes} goal={s.dailyGoal} />
          <div>
            <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Today’s goal</div>
            <div className="text-2xl font-bold tabular-nums">{fmtNum(s.todayMinutes)} / {s.dailyGoal} min</div>
            <div className="mt-1 text-sm">🔥 <b>{s.streak}</b> day streak</div>
            {!staff && <Link href="/practice" className="btn-primary btn-sm mt-2">Practise now</Link>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <StatCard icon="⏱️" label="Total practice" value={s.practiceMinutes >= 60 ? `${Math.floor(s.practiceMinutes / 60)}h ${s.practiceMinutes % 60}m` : `${s.practiceMinutes}m`} sub={`${s.sessions} sessions`} />
          <StatCard icon="📘" tone="violet" label="Lessons completed" value={`${s.lessonsCompleted}/${s.lessonsTotal}`} sub="all layouts" />
          <StatCard icon="⚡" tone="amber" label="Current speed" value={`${fmtNum(s.currentWpm)} WPM`} sub="avg of last 5 sessions" />
          <StatCard icon="🏆" tone="green" label="Best WPM (test)" value={fmtNum(s.bestWpm)} sub={`target ${data.profile.target_wpm} WPM`} />
          <StatCard icon="🎯" tone="rose" label="Average accuracy" value={`${fmtNum(s.avgAccuracy)}%`} sub="last 30 sessions" />
          <StatCard icon="📝" tone="slate" label="Tests attempted" value={s.testsAttempted} sub={s.testsAttempted ? `avg ${fmtNum(s.avgTestWpm)} WPM` : "none yet"} />
        </div>
      </div>

      {pending.length > 0 && (
        <div className="card card-pad">
          <h2 className="mb-3 font-semibold">Assigned by your teacher</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {pending.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/40">
                <span className="text-xl">{a.type === "lesson" ? "📘" : a.type === "test" ? "📝" : "🎯"}</span>
                <div className="min-w-0 flex-1 text-sm">
                  <div className="font-semibold">
                    {a.type === "lesson" ? a.lesson_title : a.type === "test" ? a.test_title : `Practice ${a.target_minutes ? `${a.target_minutes} min today` : ""}${a.target_wpm ? ` at ${a.target_wpm}+ WPM` : ""}`}
                    {a.type === "test" && (a.target_wpm || a.target_accuracy) ? ` (≥ ${a.target_wpm ?? 0} WPM, ${a.target_accuracy ?? 0}% acc.)` : ""}
                  </div>
                  <div className="muted text-xs">{a.assigned_by_name}{a.due_date ? ` · due ${fmtDate(a.due_date)}` : ""}{a.notes ? ` · ${a.notes}` : ""}</div>
                </div>
                {!staff && (a.type === "lesson" ? <Link className="btn-primary btn-sm" href={`/lessons/${a.lesson_id}`}>Start</Link> : a.type === "test" ? <Link className="btn-primary btn-sm" href={`/tests/${a.test_id}`}>Start</Link> : <Link className="btn-primary btn-sm" href="/practice">Practise</Link>)}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="font-semibold">Speed improvement</h2>
          <p className="muted mb-2 text-xs">Average net WPM per practice day (last 30 days)</p>
          {data.history.some((h) => h.wpm !== null) ? <TrendLine data={data.history} x="date" y="wpm" name="Net WPM" target={data.profile.target_wpm} /> : <Empty title="No practice yet" body="Your speed graph appears after your first session." />}
        </div>
        <div className="card card-pad">
          <h2 className="font-semibold">Accuracy</h2>
          <p className="muted mb-2 text-xs">Average accuracy per practice day</p>
          {data.history.some((h) => h.accuracy !== null) ? <TrendLine data={data.history} x="date" y="accuracy" name="Accuracy" unit="%" domain={["auto", 100]} target={data.profile.target_accuracy} /> : <Empty title="No data yet" />}
        </div>
      </div>

      <div className="card card-pad">
        <h2 className="font-semibold">Daily practice history</h2>
        <p className="muted mb-2 text-xs">Minutes practised per day, with your daily goal</p>
        <DailyBars data={data.history} x="date" y="minutes" name="Minutes" unit=" min" goal={s.dailyGoal} />
      </div>

      <div className="card card-pad">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Key performance</h2>
            <p className="muted text-xs">Keys are coloured by error rate (green = accurate, red = frequent mistakes). Hover a key for details.</p>
          </div>
          {data.keyLayouts.length > 1 && onLayout && (
            <select className="input w-auto" value={data.keyLayout} onChange={(e) => onLayout(e.target.value)} aria-label="Layout for key analysis">
              {data.keyLayouts.map((l) => <option key={l} value={l}>{getLayout(l).name}</option>)}
            </select>
          )}
        </div>
        {data.keys.all.length ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <VirtualKeyboard layout={def.code} variant="compact" heat={heat} fingerColors={false} maxUnit={48} />
            <div className="space-y-4">
              <div><div className="label">Weakest keys</div><KeyList rows={data.keys.weak} layout={def.code} tone="weak" /></div>
              <div><div className="label">Strongest keys</div><KeyList rows={data.keys.strong.slice(0, 5)} layout={def.code} tone="strong" /></div>
              {!staff && data.keys.weak.length > 0 && <Link href="/practice" className="btn-secondary btn-sm">Practise weak keys →</Link>}
            </div>
          </div>
        ) : <Empty title="No key data yet" body="Key statistics are collected automatically while you type." />}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="mb-3 font-semibold">Learning progress</h2>
          <div className="space-y-3">
            {levelRows.map((r) => (
              <div key={r.level}>
                <div className="mb-1 flex justify-between text-sm"><span className="capitalize">{r.level}</span><span className="tabular-nums">{r.completed}/{r.total}</span></div>
                <Progress value={r.completed} max={r.total} />
              </div>
            ))}
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              {byLayout.map((r) => (
                <div key={r.layout} className="flex justify-between py-0.5 text-sm"><span className="muted">{getLayout(r.layout).name}</span><span className="tabular-nums">{r.completed}/{r.total}</span></div>
              ))}
            </div>
          </div>
        </div>
        <div className="card card-pad">
          <h2 className="mb-3 font-semibold">Achievements <span className="muted text-sm font-normal">({earned}/{data.achievements.length})</span></h2>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {data.achievements.map((a) => (
              <div key={a.code} title={`${a.name}: ${a.description}${a.earned_at ? ` (earned ${fmtDate(a.earned_at)})` : ""}`} className={`flex flex-col items-center rounded-xl p-2 text-center ${a.earned_at ? "bg-amber-50 dark:bg-amber-950/40" : "opacity-35 grayscale"}`}>
                <span className="text-2xl">{a.icon}</span>
                <span className="mt-1 text-[10px] leading-tight font-semibold">{a.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad overflow-x-auto">
          <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">Recent tests</h2>{!staff && <Link href="/reports" className="text-sm text-brand-600">All results →</Link>}</div>
          {data.recentAttempts.length ? (
            <table className="table">
              <thead><tr><th>Test</th><th>WPM</th><th>Acc.</th><th>Grade</th><th>Date</th></tr></thead>
              <tbody>
                {data.recentAttempts.map((a) => (
                  <tr key={a.id}>
                    <td><Link href={staff ? `/results/${a.id}` : `/reports/${a.id}`} className="font-medium text-brand-600 hover:underline">{a.title}</Link></td>
                    <td className="tabular-nums">{fmtNum(a.net_wpm)}</td>
                    <td className="tabular-nums">{fmtNum(a.accuracy)}%</td>
                    <td><GradeBadge grade={a.grade} /></td>
                    <td className="muted text-xs">{fmtDate(a.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty title="No tests yet" action={staff ? undefined : { href: "/tests", label: "Take a test" }} />}
        </div>
        <div className="card card-pad overflow-x-auto">
          <h2 className="mb-2 font-semibold">Recent activity</h2>
          {data.recentSessions.length ? (
            <table className="table">
              <thead><tr><th>Activity</th><th>Layout</th><th>WPM</th><th>Acc.</th><th>When</th></tr></thead>
              <tbody>
                {data.recentSessions.map((r) => (
                  <tr key={r.id}>
                    <td className="capitalize">{r.activity}{r.mode ? <span className="muted"> · {GAME_NAMES[r.mode] ?? r.mode}</span> : null}</td>
                    <td className="muted text-xs">{getLayout(r.layout).name}</td>
                    <td className="tabular-nums">{fmtNum(r.net_wpm)}</td>
                    <td className="tabular-nums">{fmtNum(r.accuracy)}%</td>
                    <td className="muted text-xs">{fmtDate(r.created_at, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty title="No activity yet" />}
          {data.games.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {data.games.map((g) => <span key={g.game} className="badge bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-300">🎮 {GAME_NAMES[g.game] ?? g.game}: best {g.best} (lvl {g.level})</span>)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
