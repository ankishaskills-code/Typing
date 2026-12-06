"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppShell";
import { StudentReport, type DashboardData } from "@/components/StudentReport";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { downloadStudentReportPdf } from "@/lib/client/pdf";

/** Full report on one student for teachers and admins, with practice-target editing and a PDF export. */
export function StudentDetail({ id, back, extraActions }: { id: string; back: string; extraActions?: React.ReactNode }) {
  const { settings } = useApp();
  const toast = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [layout, setLayout] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({ daily_goal_minutes: 15, target_wpm: 30, target_accuracy: 95 });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<DashboardData>(`/api/dashboard?studentId=${id}${layout ? `&layout=${layout}` : ""}`).then(setData).catch((e) => setError(e.message));
  }, [id, layout]);
  useEffect(load, [load]);

  if (error) return <div className="card card-pad text-rose-600">{error}</div>;
  if (!data) return <Spinner />;

  const pdf = async () => {
    setBusy(true);
    try {
      await downloadStudentReportPdf(
        {
          profile: data.profile,
          summary: data.summary,
          history: data.history,
          keys: data.keys,
          recentAttempts: data.recentAttempts,
          achievements: data.achievements,
        },
        { name: settings.institute_name, address: settings.institute_address, logo: settings.institute_logo },
      );
    } catch (e) {
      toast({ kind: "error", title: "PDF failed", body: (e as Error).message });
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <Link href={back} className="btn-ghost btn-sm">← All students</Link>
      <StudentReport
        data={data}
        staff
        onLayout={setLayout}
        actions={
          <div className="flex flex-wrap gap-2">
            {extraActions}
            <button className="btn-secondary" onClick={() => { setForm({ daily_goal_minutes: data.profile.daily_goal_minutes, target_wpm: data.profile.target_wpm, target_accuracy: data.profile.target_accuracy }); setEdit(true); }}>🎯 Set targets</button>
            <button className="btn-primary" onClick={pdf} disabled={busy} data-testid="student-pdf">{busy ? "Preparing…" : "⬇ PDF report"}</button>
          </div>
        }
      />
      <Modal open={edit} onClose={() => setEdit(false)} title={`Practice targets for ${data.profile.name}`}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api(`/api/teacher/students/${id}`, { method: "PATCH", json: form });
              toast({ kind: "success", title: "Targets saved" });
              setEdit(false);
              load();
            } catch (err) {
              toast({ kind: "error", title: "Could not save", body: (err as Error).message });
            }
          }}
        >
          <div><label className="label" htmlFor="g">Daily practice goal (minutes)</label><input id="g" className="input" type="number" min={5} max={240} value={form.daily_goal_minutes} onChange={(e) => setForm({ ...form, daily_goal_minutes: Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="w">Target speed (net WPM)</label><input id="w" className="input" type="number" min={5} max={200} value={form.target_wpm} onChange={(e) => setForm({ ...form, target_wpm: Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="a">Target accuracy (%)</label><input id="a" className="input" type="number" min={50} max={100} value={form.target_accuracy} onChange={(e) => setForm({ ...form, target_accuracy: Number(e.target.value) })} /></div>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(false)}>Cancel</button><button className="btn-primary">Save targets</button></div>
        </form>
      </Modal>
    </div>
  );
}
