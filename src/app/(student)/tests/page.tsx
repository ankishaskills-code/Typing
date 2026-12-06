"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppShell";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { Empty, PageHeader, Spinner } from "@/components/ui/bits";
import { api } from "@/lib/client/api";

type Test = { id: number; title: string; description: string | null; layout: string; layout_name: string; duration_seconds: number; difficulty: string | null; allow_backspace: number; best_wpm: number | null; attempts: number; assigned: number };

export default function TestsPage() {
  const { settings, student } = useApp();
  const router = useRouter();
  const [tests, setTests] = useState<Test[] | null>(null);
  const [layout, setLayout] = useState(student?.preferred_layout ?? settings.default_layout ?? "en-qwerty");
  const [dur, setDur] = useState<number>(settings.test_durations[0] ?? 60);
  const [custom, setCustom] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [backspace, setBackspace] = useState(true);
  useEffect(() => { api<{ tests: Test[] }>("/api/tests").then((r) => setTests(r.tests)); }, []);

  const start = () => {
    const secs = custom ? Math.round(Number(custom) * 60) : dur;
    if (!secs || secs < 30 || secs > 7200) return;
    const q = new URLSearchParams({ layout, duration: String(secs), backspace: backspace ? "1" : "0" });
    if (difficulty) q.set("difficulty", difficulty);
    router.push(`/tests/custom?${q}`);
  };
  const customMins = Number(custom);
  const customInvalid = custom !== "" && (!(customMins >= 0.5) || customMins > 120);

  return (
    <div>
      <PageHeader title="Typing Tests" subtitle="Timed tests with an official result report, grade and certificate." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          <h2 className="mb-3 text-lg font-bold">Institute tests</h2>
          {!tests ? <Spinner /> : !tests.length ? <Empty title="No tests published yet" body="Use the quick test on the right." /> : (
            <div className="grid gap-3 sm:grid-cols-2">
              {tests.map((t) => (
                <Link key={t.id} href={`/tests/${t.id}`} className={`card group p-4 transition hover:border-brand-400 hover:shadow-md ${t.assigned ? "border-amber-300 dark:border-amber-700" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold group-hover:text-brand-600">{t.title}</div>
                    {t.assigned > 0 && <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">Assigned</span>}
                  </div>
                  {t.description && <p className="muted mt-1 line-clamp-2 text-xs">{t.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                    <span className="badge bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-300">⏱ {t.duration_seconds >= 60 ? `${+(t.duration_seconds / 60).toFixed(1)} min` : `${t.duration_seconds} s`}</span>
                    <span className="badge bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{t.layout_name}</span>
                    {t.difficulty && <span className="badge bg-slate-100 capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">{t.difficulty}</span>}
                    {!t.allow_backspace && <span className="badge bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300">No backspace</span>}
                  </div>
                  <div className="muted mt-2 text-xs">{t.attempts ? `${t.attempts} attempt${t.attempts > 1 ? "s" : ""} · best ${Number(t.best_wpm).toFixed(1)} WPM` : "Not attempted yet"}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
        <aside className="card card-pad h-fit space-y-4">
          <h2 className="text-lg font-bold">Quick test</h2>
          <div>
            <label className="label" htmlFor="layout">Keyboard / font</label>
            <LayoutSelect value={layout} onChange={setLayout} />
          </div>
          <div>
            <div className="label">Duration</div>
            <div className="grid grid-cols-3 gap-2">
              {settings.test_durations.map((d) => (
                <button key={d} type="button" onClick={() => { setDur(d); setCustom(""); }} className={`rounded-lg px-2 py-2 text-sm font-semibold ring-1 ${!custom && dur === d ? "bg-brand-600 text-white ring-brand-600" : "ring-slate-200 hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800"}`} data-testid={`dur-${d}`}>
                  {d >= 60 ? `${+(d / 60).toFixed(1)} min` : `${d} s`}
                </button>
              ))}
            </div>
            {settings.allow_custom_duration && (
              <div className="mt-2">
                <label className="label" htmlFor="custom">Custom (minutes)</label>
                <input id="custom" className="input" type="number" min={0.5} max={120} step={0.5} placeholder="e.g. 7" value={custom} onChange={(e) => setCustom(e.target.value)} aria-invalid={customInvalid} />
                {customInvalid && <p className="mt-1 text-xs text-rose-600">Enter between 0.5 and 120 minutes.</p>}
              </div>
            )}
          </div>
          <div>
            <label className="label" htmlFor="diff">Passage difficulty</label>
            <select id="diff" className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="">Any</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={backspace} onChange={(e) => setBackspace(e.target.checked)} /> Allow backspace</label>
          <button className="btn-primary w-full" onClick={start} disabled={customInvalid} data-testid="start-quick-test">Start test →</button>
        </aside>
      </div>
    </div>
  );
}
