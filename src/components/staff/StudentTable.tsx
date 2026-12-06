"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Empty, fmtNum } from "@/components/ui/bits";

export type StudentRow = {
  id: number; user_id: number; name: string; username: string; email: string | null; is_active: number; self_registered?: number; roll_no: string | null; batch: string | null; phone: string | null;
  teacher_id: number | null; teacher_name: string | null; daily_goal_minutes: number; target_wpm: number; target_accuracy: number; preferred_layout: string;
  last_login_at: string | null; created_at: string; tests: number; best_wpm: number | null; current_wpm: number | null; avg_accuracy: number | null;
  practice_minutes: number; today_minutes: number | null; last_active: string | null; lessons_completed: number; pending_assignments: number;
};

const ago = (d: string | null) => {
  if (!d) return "never";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
};

/** Sortable, searchable student table shared by teacher and admin screens. */
export function StudentTable({ rows, base, actions, selectable, selected, onSelect, showTeacher }: {
  rows: StudentRow[]; base: string; actions?: (r: StudentRow) => React.ReactNode; selectable?: boolean; selected?: Set<number>; onSelect?: (s: Set<number>) => void; showTeacher?: boolean;
}) {
  const [q, setQ] = useState("");
  const [batch, setBatch] = useState("");
  const [sort, setSort] = useState<{ k: keyof StudentRow; dir: 1 | -1 }>({ k: "name", dir: 1 });
  const batches = useMemo(() => [...new Set(rows.map((r) => r.batch).filter(Boolean))].sort() as string[], [rows]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows
      .filter((r) => (!batch || r.batch === batch) && (!t || [r.name, r.username, r.roll_no, r.email].some((v) => v?.toLowerCase().includes(t))))
      .sort((a, b) => {
        const x = a[sort.k] ?? -Infinity;
        const y = b[sort.k] ?? -Infinity;
        return (typeof x === "string" && typeof y === "string" ? x.localeCompare(y) : Number(x) - Number(y)) * sort.dir;
      });
  }, [rows, q, batch, sort]);
  const th = (k: keyof StudentRow, label: string, right = false) => (
    <th className={right ? "text-right" : ""}>
      <button className="font-semibold hover:text-brand-600" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : k === "name" ? 1 : -1 }))}>
        {label}{sort.k === k ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );
  const allOn = selectable && list.length > 0 && list.every((r) => selected?.has(r.id));
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Search name, username, roll no…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
        {batches.length > 0 && (
          <select className="input w-auto" value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch">
            <option value="">All batches</option>{batches.map((b) => <option key={b}>{b}</option>)}
          </select>
        )}
        <span className="muted self-center text-sm">{list.length} student{list.length === 1 ? "" : "s"}</span>
      </div>
      {!list.length ? <Empty title="No students" body={rows.length ? "No student matches the filter." : "No students are assigned yet."} /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                {selectable && <th className="w-8"><input type="checkbox" aria-label="Select all" checked={!!allOn} onChange={() => { const s = new Set(selected); list.forEach((r) => (allOn ? s.delete(r.id) : s.add(r.id))); onSelect?.(s); }} /></th>}
                {th("name", "Student")}{th("batch", "Batch")}{showTeacher && th("teacher_name", "Teacher")}{th("current_wpm", "Current WPM", true)}{th("best_wpm", "Best test", true)}{th("avg_accuracy", "Accuracy", true)}{th("practice_minutes", "Practice", true)}{th("today_minutes", "Today", true)}{th("lessons_completed", "Lessons", true)}{th("last_active", "Last active")}<th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const goalMet = (r.today_minutes ?? 0) >= r.daily_goal_minutes;
                return (
                  <tr key={r.id} className={r.is_active ? "" : "opacity-60"}>
                    {selectable && <td><input type="checkbox" aria-label={`Select ${r.name}`} checked={!!selected?.has(r.id)} onChange={() => { const s = new Set(selected); if (s.has(r.id)) s.delete(r.id); else s.add(r.id); onSelect?.(s); }} /></td>}
                    <td><Link href={`${base}/${r.id}`} className="font-semibold hover:text-brand-600">{r.name}</Link>{r.self_registered ? <span className="badge ml-1 bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300" title="Created their own account at /signup">Self sign-up</span> : null}<div className="muted text-xs">@{r.username}{r.roll_no ? ` · ${r.roll_no}` : ""}{!r.is_active ? " · inactive" : ""}</div></td>
                    <td>{r.batch ?? "—"}</td>
                    {showTeacher && <td>{r.teacher_name ?? "—"}</td>}
                    <td className="text-right tabular-nums">{r.current_wpm !== null ? fmtNum(r.current_wpm) : "—"}</td>
                    <td className="text-right tabular-nums">{r.best_wpm !== null ? fmtNum(r.best_wpm) : "—"}</td>
                    <td className="text-right tabular-nums">{r.avg_accuracy !== null ? `${fmtNum(r.avg_accuracy)}%` : "—"}</td>
                    <td className="text-right tabular-nums">{r.practice_minutes >= 60 ? `${Math.floor(r.practice_minutes / 60)}h ${r.practice_minutes % 60}m` : `${r.practice_minutes}m`}</td>
                    <td className="text-right tabular-nums"><span className={goalMet ? "font-semibold text-emerald-600" : ""} title={`Daily goal ${r.daily_goal_minutes} min`}>{fmtNum(r.today_minutes ?? 0)}/{r.daily_goal_minutes}m</span></td>
                    <td className="text-right tabular-nums">{r.lessons_completed}</td>
                    <td className="whitespace-nowrap text-sm">{ago(r.last_active)}</td>
                    <td className="whitespace-nowrap text-right">{actions ? actions(r) : <Link href={`${base}/${r.id}`} className="btn-ghost btn-sm">Report</Link>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
