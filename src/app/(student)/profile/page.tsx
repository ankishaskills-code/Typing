"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/AppShell";
import { PasswordForm } from "@/components/PasswordForm";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { PageHeader } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";

export default function ProfilePage() {
  const { user, student } = useApp();
  const toast = useToast();
  const router = useRouter();
  const [goal, setGoal] = useState(student?.daily_goal_minutes ?? 15);
  const [target, setTarget] = useState(student?.target_wpm ?? 30);
  const [layout, setLayout] = useState(student?.preferred_layout ?? "en-qwerty");
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My Profile" subtitle={`${user.name} · @${user.username}${student?.roll_no ? ` · Roll ${student.roll_no}` : ""}${student?.batch ? ` · ${student.batch}` : ""}`} />
      <div className="grid gap-6 md:grid-cols-2">
        <form
          className="card card-pad space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await api("/api/me/preferences", { method: "PATCH", json: { daily_goal_minutes: goal, target_wpm: target, preferred_layout: layout } });
              toast({ kind: "success", title: "Preferences saved" });
              router.refresh();
            } catch (err) {
              toast({ kind: "error", title: "Could not save", body: (err as Error).message });
            }
            setBusy(false);
          }}
        >
          <h2 className="font-bold">Practice preferences</h2>
          <div><label className="label" htmlFor="layout">Preferred keyboard / font</label><LayoutSelect value={layout} onChange={setLayout} /></div>
          <div><label className="label" htmlFor="goal">Daily practice goal (minutes)</label><input id="goal" className="input" type="number" min={5} max={240} value={goal} onChange={(e) => setGoal(Number(e.target.value))} /></div>
          <div><label className="label" htmlFor="target">Target speed (WPM)</label><input id="target" className="input" type="number" min={5} max={200} value={target} onChange={(e) => setTarget(Number(e.target.value))} /></div>
          <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save preferences"}</button>
        </form>
        <PasswordForm />
      </div>
    </div>
  );
}
