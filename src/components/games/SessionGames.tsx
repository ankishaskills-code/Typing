"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { TypingSession, type SessionFinish } from "@/components/typing/TypingSession";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { recordSession } from "@/lib/client/record";
import { useResultToasts } from "@/lib/client/useResultToasts";
import { playKey } from "@/lib/client/sound";
import { ENGLISH_SENTENCES, HINDI_SENTENCES, rng, shuffle } from "@/typing/content";
import type { TypingEngine } from "@/typing/engine";
import { getLayout, type LayoutCode } from "@/typing/layouts";
import { Chip, GameIntro } from "./common";
import { useInlineGameControls } from "./GameBar";

function useSaveGame() {
  const toast = useToast();
  const showToasts = useResultToasts();
  return useCallback(
    async (r: SessionFinish, name: "race" | "daily", score: number, level: number) => {
      try {
        const res = await recordSession(r, { activity: "game", mode: name, game: { name, score: Math.round(score), level } });
        showToasts(res);
        return res.ok;
      } catch (e) {
        toast({ kind: "error", title: "Score not saved", body: (e as Error).message });
        return false;
      }
    },
    [toast, showToasts],
  );
}

const sentences = (layout: LayoutCode) => (getLayout(layout).language === "hi" ? HINDI_SENTENCES : ENGLISH_SENTENCES);

/* ------------------------------------------------------------------ Typing Race */

const LEVELS = [
  { name: "Easy", wpm: [15, 20, 25] },
  { name: "Medium", wpm: [28, 35, 42] },
  { name: "Hard", wpm: [45, 55, 65] },
  { name: "Expert", wpm: [65, 75, 90] },
];
const BOTS = [{ name: "Riya", car: "🚙" }, { name: "Arjun", car: "🚕" }, { name: "Kabir", car: "🚓" }];

export function TypingRace({ layout }: { layout: LayoutCode }) {
  const [phase, setPhase] = useState<"intro" | "play" | "over">("intro");
  const [level, setLevel] = useState(1);
  const [text, setText] = useState("");
  const [run, setRun] = useState(0);
  const [me, setMe] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<{ r: SessionFinish; place: number; score: number } | null>(null);
  const [saved, setSaved] = useState<boolean | null>(null);
  const engine = useRef<TypingEngine | null>(null);
  const save = useSaveGame();
  const keysLen = useRef(1);
  const controls = useInlineGameControls(phase === "play");

  const start = useCallback(() => {
    setText(shuffle(sentences(layout)).slice(0, 3).join(" "));
    setMe(0);
    setElapsed(0);
    engine.current = null;
    setResult(null);
    setSaved(null);
    setRun((x) => x + 1);
    setPhase("play");
  }, [layout]);

  useEffect(() => {
    if (phase !== "play") return;
    const id = setInterval(() => {
      const e = engine.current;
      if (!e) return;
      setElapsed(e.elapsed(performance.now()));
      setMe(e.position / Math.max(1, e.target.keys.length));
      keysLen.current = e.target.keys.length;
    }, 80);
    return () => clearInterval(id);
  }, [phase]);

  const onProgress = useCallback((e: TypingEngine) => {
    engine.current = e;
  }, []);

  const bots = LEVELS[level - 1].wpm.map((w, i) => ({ ...BOTS[i], wpm: w, progress: Math.min(1, ((w * 5) / 60000) * elapsed / keysLen.current) }));

  const onFinish = useCallback(
    async (r: SessionFinish) => {
      const total = r.prepared.keys.length;
      const myMs = r.stats.elapsedMs;
      const finished = r.engine.position >= total;
      const faster = LEVELS[level - 1].wpm.filter((w) => !finished || (total / ((w * 5) / 60000)) < myMs).length;
      const place = 1 + faster;
      const score = r.stats.netWpm * 10 * (r.stats.accuracy / 100) + [300, 150, 60, 0][place - 1] + (level - 1) * 50;
      setResult({ r, place, score });
      setPhase("over");
      playKey("complete");
      setSaved(await save(r, "race", score, level));
    },
    [level, save],
  );

  if (phase === "intro") {
    return (
      <GameIntro
        game="race"
        onStart={start}
        extra={
          <div className="mt-5 flex justify-center gap-2">
            {LEVELS.map((l, i) => (
              <button key={l.name} onClick={() => setLevel(i + 1)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 ${level === i + 1 ? "bg-brand-600 text-white ring-brand-600" : "ring-slate-200 dark:ring-slate-700"}`}>
                {l.name}<span className="block text-[10px] font-normal opacity-80">{l.wpm[0]}–{l.wpm[2]} WPM</span>
              </button>
            ))}
          </div>
        }
      />
    );
  }

  if (phase === "over" && result) {
    const { r, place, score } = result;
    return (
      <div className="card mx-auto max-w-xl p-8 text-center" data-testid="game-over">
        <div className="text-6xl">{["🥇", "🥈", "🥉", "🏁"][place - 1]}</div>
        <h1 className="mt-2 text-2xl font-bold">{place === 1 ? "You won the race!" : `You finished ${["", "2nd", "3rd", "4th"][place - 1]}`}</h1>
        <div className="mt-1 text-5xl font-black text-brand-600" data-testid="game-score">{Math.round(score).toLocaleString()}</div>
        <div className="muted text-sm">points · {LEVELS[level - 1].name}</div>
        <div className="mt-6 grid grid-cols-3 gap-3">
          <Chip label="Net WPM" value={r.stats.netWpm.toFixed(0)} />
          <Chip label="Accuracy" value={`${r.stats.accuracy.toFixed(0)}%`} />
          <Chip label="Time" value={`${(r.stats.elapsedMs / 1000).toFixed(1)}s`} />
        </div>
        <p className="muted mt-4 text-xs">{saved === null ? "Saving…" : saved ? "Score saved." : "Score not saved online."}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button className="btn-primary" onClick={start} data-testid="game-again">Race again</button>
          <button className="btn-secondary" onClick={() => setPhase("intro")}>Change level</button>
          <Link href="/games" className="btn-secondary">🎮 All games</Link>
        </div>
      </div>
    );
  }

  const lanes = [{ name: "You", car: "🏎️", progress: me, me: true }, ...bots.map((b) => ({ ...b, me: false }))];
  return (
    <TypingSession
      key={run}
      text={text}
      layout={layout}
      onFinish={onFinish}
      onProgress={onProgress}
      keyboardVariant="compact"
      headerControls={controls}
      hideKeyStrip
      title={
        <div className="space-y-1 rounded-2xl bg-slate-800 p-1.5" data-testid="race-track">
          {lanes.map((l) => (
            <div key={l.name} className="relative h-6 rounded-md bg-slate-700">
              <div className="absolute inset-y-0 right-3 w-1.5 bg-[repeating-linear-gradient(0deg,#fff_0_6px,#111_6px_12px)]" />
              <span className="absolute top-1/2 left-2 -translate-y-1/2 text-xs font-semibold text-slate-300">{l.name}{"wpm" in l ? ` · ${l.wpm}` : ""}</span>
              <span className={`absolute top-1/2 -translate-y-1/2 text-lg transition-[left] duration-100 ${l.me ? "drop-shadow-[0_0_6px_#facc15]" : ""}`} style={{ left: `calc(${Math.min(1, l.progress)} * (100% - 150px) + 100px)` }}>{l.car}</span>
            </div>
          ))}
        </div>
      }
    />
  );
}

/* --------------------------------------------------------------- Daily Challenge */

type Summary = { daily: { name: string; score: number; wpm: number; student_id: number }[]; today: string; myDailyBest: number | null };

export function DailyChallenge({ layout }: { layout: LayoutCode }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [phase, setPhase] = useState<"intro" | "play" | "over">("intro");
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<{ r: SessionFinish; score: number } | null>(null);
  const [saved, setSaved] = useState<boolean | null>(null);
  const save = useSaveGame();
  const controls = useInlineGameControls(phase === "play");
  const load = useCallback(() => api<Summary>("/api/games/summary").then(setSummary), []);
  useEffect(() => { void load(); }, [load]);

  // same passage for everyone today (seeded by the institute's local date)
  const text = useMemo(() => {
    if (!summary?.today) return "";
    const seed = Number(summary.today.replace(/-/g, "")) + (getLayout(layout).language === "hi" ? 7 : 0);
    return shuffle(sentences(layout), rng(seed)).slice(0, 4).join(" ");
  }, [summary?.today, layout]);

  const onFinish = useCallback(
    async (r: SessionFinish) => {
      const score = r.stats.netWpm * 10 * Math.pow(r.stats.accuracy / 100, 2) * (r.engine.position >= r.prepared.keys.length ? 1 : 0.5);
      setResult({ r, score });
      setPhase("over");
      playKey("complete");
      setSaved(null);
      setSaved(await save(r, "daily", score, 1));
      void load();
    },
    [save, load],
  );

  const board = summary && (
    <div className="mt-6 text-left">
      <h2 className="mb-2 text-sm font-bold">Today&apos;s top scores ({summary.today})</h2>
      {!summary.daily.length ? <p className="muted text-sm">Nobody has played today yet — be the first!</p> : (
        <ol className="space-y-1 text-sm">
          {summary.daily.map((d, i) => (
            <li key={d.student_id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-800">
              <span>{["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} {d.name}</span>
              <span className="font-semibold tabular-nums">{d.score} <span className="muted text-xs font-normal">({Number(d.wpm).toFixed(0)} WPM)</span></span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );

  if (!summary) return <div className="card card-pad">Loading today&apos;s challenge…</div>;
  if (phase === "intro") {
    return <GameIntro game="daily" onStart={() => { setRun((x) => x + 1); setPhase("play"); }} extra={<>{summary.myDailyBest !== null && <p className="mt-3 text-sm">Your best today: <b>{summary.myDailyBest}</b></p>}{board}</>} />;
  }
  if (phase === "over" && result) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center" data-testid="game-over">
        <div className="text-5xl">📅</div>
        <div className="mt-2 text-5xl font-black text-brand-600" data-testid="game-score">{Math.round(result.score)}</div>
        <div className="muted text-sm">score = net WPM × 10 × accuracy²{result.r.engine.position < result.r.prepared.keys.length ? " × ½ (not finished)" : ""}</div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Chip label="Net WPM" value={result.r.stats.netWpm.toFixed(1)} />
          <Chip label="Accuracy" value={`${result.r.stats.accuracy.toFixed(1)}%`} />
        </div>
        <p className="muted mt-4 text-xs">{saved === null ? "Saving…" : saved ? "Score saved." : "Score not saved online."}</p>
        {board}
        <div className="mt-6 flex justify-center gap-3">
          <button className="btn-primary" onClick={() => { setRun((x) => x + 1); setPhase("play"); }}>Try again</button>
          <Link href="/games" className="btn-secondary">🎮 All games</Link>
        </div>
      </div>
    );
  }
  return <TypingSession key={run} text={text} layout={layout} onFinish={onFinish} headerControls={controls} title={<h1 className="text-lg font-bold">📅 Daily Challenge · {summary.today}</h1>} />;
}
