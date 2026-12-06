"use client";
import { useEffect, useState } from "react";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/client/api";
import type { StudentRow } from "./StudentTable";

type Teacher = { id: number; name: string; is_active: number };

/** Create or edit a student account (admin only). Blank password on edit keeps the current one. */
export function StudentForm({ student, onDone, onCancel }: { student?: StudentRow | null; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [f, setF] = useState({
    name: student?.name ?? "", username: student?.username ?? "", email: student?.email ?? "", password: "",
    roll_no: student?.roll_no ?? "", batch: student?.batch ?? "", phone: student?.phone ?? "", teacher_id: student?.teacher_id ?? 0,
    daily_goal_minutes: student?.daily_goal_minutes ?? 15, target_wpm: student?.target_wpm ?? 30, target_accuracy: student?.target_accuracy ?? 95,
    preferred_layout: student?.preferred_layout ?? "en-qwerty", is_active: student ? !!student.is_active : true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<{ teachers: Teacher[] }>("/api/admin/teachers").then((r) => setTeachers(r.teachers)); }, []);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.type === "number" ? Number(e.target.value) : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const body: Record<string, unknown> = {
      name: f.name, username: f.username, email: f.email, roll_no: f.roll_no, batch: f.batch, phone: f.phone,
      teacher_id: f.teacher_id || null, daily_goal_minutes: f.daily_goal_minutes, target_wpm: f.target_wpm, target_accuracy: f.target_accuracy, preferred_layout: f.preferred_layout,
    };
    if (f.password || !student) body.password = f.password;
    if (student) body.is_active = f.is_active;
    try {
      await api(student ? `/api/admin/students/${student.id}` : "/api/admin/students", { method: student ? "PATCH" : "POST", json: body });
      toast({ kind: "success", title: student ? "Student updated" : "Student account created", body: student ? undefined : `Username: ${f.username}` });
      onDone();
    } catch (err) {
      const d = (err as ApiError).details as { issues?: { path: string; message: string }[] } | undefined;
      if (d?.issues) setErrors(Object.fromEntries(d.issues.map((i) => [i.path, i.message])));
      toast({ kind: "error", title: "Could not save", body: (err as Error).message });
    }
    setBusy(false);
  };
  const err = (k: string) => errors[k] && <p className="mt-1 text-xs text-rose-600">{errors[k]}</p>;

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
      <div><label className="label" htmlFor="sf-name">Full name *</label><input id="sf-name" className="input" required minLength={2} value={f.name} onChange={set("name")} />{err("name")}</div>
      <div><label className="label" htmlFor="sf-user">Username *</label><input id="sf-user" className="input" required pattern="[A-Za-z0-9._\-]{3,40}" title="3–40 letters, digits, dot, dash or underscore" value={f.username} onChange={set("username")} autoComplete="off" />{err("username")}</div>
      <div><label className="label" htmlFor="sf-pass">{student ? "New password (leave blank to keep)" : "Password *"}</label><input id="sf-pass" className="input" type="password" required={!student} minLength={8} value={f.password} onChange={set("password")} autoComplete="new-password" />{err("password")}</div>
      <div><label className="label" htmlFor="sf-email">Email</label><input id="sf-email" className="input" type="email" value={f.email} onChange={set("email")} />{err("email")}</div>
      <div><label className="label" htmlFor="sf-roll">Roll no</label><input id="sf-roll" className="input" value={f.roll_no} onChange={set("roll_no")} /></div>
      <div><label className="label" htmlFor="sf-batch">Batch</label><input id="sf-batch" className="input" value={f.batch} onChange={set("batch")} placeholder="e.g. Morning 2026" /></div>
      <div><label className="label" htmlFor="sf-phone">Phone</label><input id="sf-phone" className="input" value={f.phone} onChange={set("phone")} /></div>
      <div><label className="label" htmlFor="sf-teacher">Teacher</label><select id="sf-teacher" className="input" value={f.teacher_id} onChange={set("teacher_id")}><option value={0}>— none —</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_active ? "" : " (inactive)"}</option>)}</select></div>
      <div><label className="label" htmlFor="layout">Default layout</label><LayoutSelect value={f.preferred_layout} onChange={(v) => setF({ ...f, preferred_layout: v })} /></div>
      <div><label className="label" htmlFor="sf-goal">Daily goal (min)</label><input id="sf-goal" className="input" type="number" min={5} max={240} value={f.daily_goal_minutes} onChange={set("daily_goal_minutes")} /></div>
      <div><label className="label" htmlFor="sf-wpm">Target WPM</label><input id="sf-wpm" className="input" type="number" min={5} max={200} value={f.target_wpm} onChange={set("target_wpm")} /></div>
      <div><label className="label" htmlFor="sf-acc">Target accuracy %</label><input id="sf-acc" className="input" type="number" min={50} max={100} value={f.target_accuracy} onChange={set("target_accuracy")} /></div>
      {student && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Account active (inactive students cannot sign in)</label>}
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : student ? "Save changes" : "Create student"}</button></div>
    </form>
  );
}
