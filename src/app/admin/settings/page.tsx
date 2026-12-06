"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PasswordForm } from "@/components/PasswordForm";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { downloadCertificatePdf } from "@/lib/client/pdf";

type Grade = { grade: string; minNetWpm: number; minAccuracy: number };
type S = {
  app_name: string; institute_name: string; institute_address: string; institute_logo: string;
  certificate_title: string; certificate_signatory: string; certificate_signatory_title: string; certificate_min_wpm: number; certificate_min_accuracy: number; certificate_min_duration: number;
  test_durations: number[]; allow_custom_duration: boolean; default_layout: string; default_daily_goal: number;
  leaderboard_enabled: boolean; leaderboard_min_accuracy: number; grade_rules: Grade[]; sound_default: boolean; block_paste: boolean; utc_offset: string; allow_student_signup: boolean; signup_certificate_note: string;
};

function Section({ id, title, desc, children }: { id?: string; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card card-pad grid gap-4 lg:grid-cols-[260px_1fr]">
      <div><h2 className="font-bold">{title}</h2>{desc && <p className="muted mt-1 text-sm">{desc}</p>}</div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export default function AdminSettings() {
  const toast = useToast();
  const router = useRouter();
  const [s, setS] = useState<S | null>(null);
  const [durations, setDurations] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ settings: S }>("/api/admin/settings").then((r) => {
      setS(r.settings);
      setDurations(r.settings.test_durations.map((d) => +(d / 60).toFixed(2)).join(", "));
    });
  }, []);
  if (!s) return <Spinner />;
  const set = <K extends keyof S>(k: K, v: S[K]) => setS({ ...s, [k]: v });

  const logo = (file: File) => {
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return toast({ kind: "error", title: "Use a PNG, JPEG, WEBP or SVG image" });
    if (file.size > 280_000) return toast({ kind: "error", title: "Logo too large", body: "Please use an image under 280 KB." });
    const r = new FileReader();
    r.onload = () => set("institute_logo", String(r.result));
    r.readAsDataURL(file);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = durations.split(/[,\s]+/).filter(Boolean).map(Number);
    if (!mins.length || mins.some((m) => !(m >= 0.25 && m <= 120))) return toast({ kind: "error", title: "Test durations must be minutes between 0.25 and 120, separated by commas" });
    setBusy(true);
    try {
      const r = await api<{ settings: S }>("/api/admin/settings", { method: "PUT", json: { ...s, test_durations: mins.map((m) => Math.round(m * 60)) } });
      setS(r.settings);
      setDurations(r.settings.test_durations.map((d) => +(d / 60).toFixed(2)).join(", "));
      toast({ kind: "success", title: "Settings saved" });
      router.refresh();
    } catch (err) {
      toast({ kind: "error", title: "Could not save", body: (err as Error).message });
    }
    setBusy(false);
  };

  const sampleCert = () =>
    downloadCertificatePdf(
      { certificate_no: "TM-SAMPLE-0000", student_name: "Sample Student", net_wpm: 42.5, accuracy: 97.2, grade: "A", layout_name: "English (QWERTY)", duration_seconds: 600, test_date: new Date().toISOString(), issued_at: new Date().toISOString() },
      { name: s.institute_name, address: s.institute_address, logo: s.institute_logo },
      { title: s.certificate_title, signatory: s.certificate_signatory, signatory_title: s.certificate_signatory_title },
      `${location.origin}/verify/TM-SAMPLE-0000`,
    );

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="space-y-5">
        <PageHeader title="Settings" subtitle="Institute branding, certificates, tests, grading and behaviour." actions={<button className="btn-primary" disabled={busy} data-testid="save-settings">{busy ? "Saving…" : "Save settings"}</button>} />
        <Section title="Institute" desc="Shown in the header, on result reports and on certificates.">
          <div><label className="label" htmlFor="app">Software name</label><input id="app" className="input" required maxLength={60} value={s.app_name} onChange={(e) => set("app_name", e.target.value)} /></div>
          <div><label className="label" htmlFor="inst">Institute name</label><input id="inst" className="input" required maxLength={150} value={s.institute_name} onChange={(e) => set("institute_name", e.target.value)} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="addr">Address</label><input id="addr" className="input" maxLength={300} value={s.institute_address} onChange={(e) => set("institute_address", e.target.value)} /></div>
          <div className="flex items-center gap-4 sm:col-span-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.institute_logo ? <img src={s.institute_logo} alt="Institute logo" className="h-16 w-16 rounded-xl border border-slate-200 bg-white object-contain p-1" /> : <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400">No logo</div>}
            <div><label className="label" htmlFor="logo">Logo (PNG/JPEG/WEBP/SVG, &lt; 280 KB)</label><input id="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="input" onChange={(e) => e.target.files?.[0] && logo(e.target.files[0])} /></div>
            {s.institute_logo && <button type="button" className="btn-ghost btn-sm text-rose-600" onClick={() => set("institute_logo", "")}>Remove</button>}
          </div>
        </Section>
        <Section id="certificate" title="Certificate" desc="Template text and the minimum result needed to get a certificate.">
          <div className="sm:col-span-2"><label className="label" htmlFor="ct">Certificate title</label><input id="ct" className="input" required maxLength={120} value={s.certificate_title} onChange={(e) => set("certificate_title", e.target.value)} /></div>
          <div><label className="label" htmlFor="cs">Signatory name</label><input id="cs" className="input" maxLength={80} value={s.certificate_signatory} onChange={(e) => set("certificate_signatory", e.target.value)} /></div>
          <div><label className="label" htmlFor="cst">Signatory title</label><input id="cst" className="input" maxLength={80} value={s.certificate_signatory_title} onChange={(e) => set("certificate_signatory_title", e.target.value)} /></div>
          <div><label className="label" htmlFor="cw">Minimum net WPM</label><input id="cw" className="input" type="number" min={0} max={200} step={0.5} value={s.certificate_min_wpm} onChange={(e) => set("certificate_min_wpm", Number(e.target.value))} /></div>
          <div><label className="label" htmlFor="ca">Minimum accuracy %</label><input id="ca" className="input" type="number" min={0} max={100} step={0.5} value={s.certificate_min_accuracy} onChange={(e) => set("certificate_min_accuracy", Number(e.target.value))} /></div>
          <div><label className="label" htmlFor="cd">Minimum test length (minutes)</label><input id="cd" className="input" type="number" min={0.25} max={120} step={0.25} value={+(s.certificate_min_duration / 60).toFixed(2)} onChange={(e) => set("certificate_min_duration", Math.round(Number(e.target.value) * 60))} /></div>
          <div className="flex items-end"><button type="button" className="btn-secondary" onClick={sampleCert}>⬇ Preview sample certificate</button></div>
        </Section>
        <Section title="Tests" desc="Durations offered for quick tests, and the default keyboard.">
          <div><label className="label" htmlFor="dur">Test durations (minutes, comma separated)</label><input id="dur" className="input" value={durations} onChange={(e) => setDurations(e.target.value)} placeholder="1, 2, 3, 5, 10, 15" /></div>
          <div><label className="label" htmlFor="layout">Default layout</label><LayoutSelect value={s.default_layout} onChange={(v) => set("default_layout", v)} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.allow_custom_duration} onChange={(e) => set("allow_custom_duration", e.target.checked)} /> Allow students to enter a custom duration</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.block_paste} onChange={(e) => set("block_paste", e.target.checked)} /> Block copy &amp; paste during typing</label>
        </Section>
        <Section title="Grading" desc="A result gets the first grade whose minimum net WPM and accuracy it meets (checked from the highest WPM down).">
          <div className="sm:col-span-2">
            <table className="table">
              <thead><tr><th>Grade</th><th>Min net WPM</th><th>Min accuracy %</th><th></th></tr></thead>
              <tbody>
                {s.grade_rules.map((g, i) => (
                  <tr key={i}>
                    <td><input className="input w-20" required maxLength={3} value={g.grade} aria-label="Grade" onChange={(e) => set("grade_rules", s.grade_rules.map((x, j) => (j === i ? { ...x, grade: e.target.value } : x)))} /></td>
                    <td><input className="input w-28" type="number" min={0} max={300} value={g.minNetWpm} aria-label="Minimum WPM" onChange={(e) => set("grade_rules", s.grade_rules.map((x, j) => (j === i ? { ...x, minNetWpm: Number(e.target.value) } : x)))} /></td>
                    <td><input className="input w-28" type="number" min={0} max={100} value={g.minAccuracy} aria-label="Minimum accuracy" onChange={(e) => set("grade_rules", s.grade_rules.map((x, j) => (j === i ? { ...x, minAccuracy: Number(e.target.value) } : x)))} /></td>
                    <td><button type="button" className="btn-ghost btn-sm text-rose-600" disabled={s.grade_rules.length === 1} onClick={() => set("grade_rules", s.grade_rules.filter((_, j) => j !== i))}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className="btn-secondary btn-sm mt-2" disabled={s.grade_rules.length >= 10} onClick={() => set("grade_rules", [...s.grade_rules, { grade: "", minNetWpm: 0, minAccuracy: 0 }])}>+ Add grade</button>
            <p className="muted mt-2 text-xs">Results that meet no rule get grade F. Changes apply to new results only.</p>
          </div>
        </Section>
        <Section title="Public sign-up" desc="Anyone can create a free student account at /signup. Their certificates are not downloadable: they request one, you approve it under Certificates and hand it over.">
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={s.allow_student_signup} onChange={(e) => set("allow_student_signup", e.target.checked)} data-testid="allow-signup" /> Allow students to sign up themselves (free)</label>
          <div className="sm:col-span-2"><label className="label" htmlFor="scn">Message shown to self-registered students about certificates</label><input id="scn" className="input" maxLength={300} value={s.signup_certificate_note} onChange={(e) => set("signup_certificate_note", e.target.value)} placeholder="e.g. Collect your certificate from the institute office. Phone: …" /></div>
        </Section>
        <Section title="Students &amp; behaviour">
          <div><label className="label" htmlFor="goal">Default daily goal (minutes)</label><input id="goal" className="input" type="number" min={5} max={240} value={s.default_daily_goal} onChange={(e) => set("default_daily_goal", Number(e.target.value))} /></div>
          <div><label className="label" htmlFor="tz">Institute time zone (UTC offset)</label><input id="tz" className="input" required pattern="[+\-](0\d|1[0-4]):[0-5]\d" value={s.utc_offset} onChange={(e) => set("utc_offset", e.target.value)} placeholder="+05:30" /><p className="muted mt-1 text-xs">Used for “today”, daily goals and streaks.</p></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.leaderboard_enabled} onChange={(e) => set("leaderboard_enabled", e.target.checked)} /> Show leaderboard to students</label>
          <div><label className="label" htmlFor="lba">Leaderboard minimum accuracy %</label><input id="lba" className="input" type="number" min={0} max={100} value={s.leaderboard_min_accuracy} onChange={(e) => set("leaderboard_min_accuracy", Number(e.target.value))} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.sound_default} onChange={(e) => set("sound_default", e.target.checked)} /> Key sounds on by default</label>
        </Section>
      </form>
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]"><div /><div className="max-w-md"><PasswordForm /></div></div>
    </div>
  );
}
