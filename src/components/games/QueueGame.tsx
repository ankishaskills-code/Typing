"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameRecorder, makeWord, useGameKeys, type GameWord } from "@/lib/client/game";
import { playKey } from "@/lib/client/sound";
import { gameWords, HINDI_SENTENCES, ENGLISH_SENTENCES, shuffle } from "@/typing/content";
import { getLayout, type LayoutCode } from "@/typing/layouts";
import { Chip, GameIntro, GameKeyboard, GameOver, useSubmitGame, useWordTyper, WordView } from "./common";
import { Blast, BLAST_MS } from "./Blast";

type Mode = "word-challenge" | "time-attack" | "accuracy";

/** Word pool by level: longer words as the level rises. */
export function wordSource(layout: LayoutCode) {
  const all = gameWords(layout);
  return (level: number) => {
    const max = 3 + level;
    const min = Math.max(2, level - 1);
    const pool = all.filter((w) => {
      const n = [...w].length;
      return n <= max && n >= min;
    });
    const list = pool.length >= 8 ? pool : all;
    return list[Math.floor(Math.random() * list.length)];
  };
}

function sentenceWords(layout: LayoutCode): string[] {
  const s = getLayout(layout).language === "hi" ? HINDI_SENTENCES : ENGLISH_SENTENCES;
  return shuffle(s).join(" ").split(/\s+/).filter(Boolean);
}

const WC_SECONDS = 60;
const TA_START = 20;

export function QueueGame({ mode, layout }: { mode: Mode; layout: LayoutCode }) {
  const [phase, setPhase] = useState<"intro" | "play" | "over">("intro");
  const rec = useRef(new GameRecorder(layout));
  const submit = useSubmitGame();
  const next = useMemo(() => wordSource(layout), [layout]);
  const [queue, setQueue] = useState<GameWord[]>([]);
  const sentence = useRef<string[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [level, setLevel] = useState(1);
  const [hearts, setHearts] = useState(3);
  const [timeLeft, setTimeLeft] = useState(mode === "time-attack" ? TA_START : WC_SECONDS);
  const [started, setStarted] = useState(false);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [bonus, setBonus] = useState<{ text: string; id: number } | null>(null);
  const [blasts, setBlasts] = useState<{ id: number; text: string; points: number }[]>([]);
  const deadline = useRef(0);
  const doneCount = useRef(0);

  const nextWord = useCallback(
    (lv: number): GameWord => {
      if (mode === "accuracy") {
        if (!sentence.current.length) sentence.current = sentenceWords(layout);
        return makeWord(layout, sentence.current.shift()!);
      }
      return makeWord(layout, next(lv));
    },
    [mode, layout, next],
  );

  const start = useCallback(() => {
    rec.current = new GameRecorder(layout);
    sentence.current = [];
    doneCount.current = 0;
    setQueue(Array.from({ length: 6 }, () => nextWord(1)));
    setScore(0);
    setStreak(0);
    setLevel(1);
    setHearts(3);
    setTimeLeft(mode === "time-attack" ? TA_START : WC_SECONDS);
    setStarted(false);
    setSaved(null);
    setBlasts([]);
    setPhase("play");
  }, [layout, mode, nextWord]);

  const end = useCallback(
    async (finalScore: number, lv: number) => {
      setPhase("over");
      setSaved(null);
      playKey("complete");
      setSaved(await submit(rec.current, mode, finalScore, lv));
    },
    [submit, mode],
  );

  const scoreRef = useRef(0);
  scoreRef.current = score;
  const levelRef = useRef(1);
  levelRef.current = level;

  // clock
  useEffect(() => {
    if (phase !== "play" || !started || mode === "accuracy") return;
    const id = setInterval(() => {
      const left = (deadline.current - performance.now()) / 1000;
      if (left <= 0) {
        clearInterval(id);
        setTimeLeft(0);
        void end(scoreRef.current, levelRef.current);
      } else setTimeLeft(left);
    }, 100);
    return () => clearInterval(id);
  }, [phase, started, end, mode]);

  const typer = useWordTyper(rec, {
    onWordDone: (w) => {
      doneCount.current++;
      const n = doneCount.current;
      const lv = mode === "accuracy" ? 1 + Math.floor(n / 12) : 1 + Math.floor(n / (mode === "time-attack" ? 8 : 10));
      const newStreak = streak + 1;
      setStreak(newStreak);
      const pts = Math.round(w.keys.length * 10 * (1 + Math.min(newStreak, 20) / 10) * (mode === "accuracy" ? 1 + (lv - 1) * 0.2 : 1));
      setScore((s) => s + pts);
      // the finished word explodes in place while the next one appears
      setBlasts((b) => [...b.slice(-2), { id: w.id, text: w.text, points: pts }]);
      setTimeout(() => setBlasts((b) => b.filter((x) => x.id !== w.id)), BLAST_MS + 250);
      if (mode === "time-attack") {
        const add = Math.max(0.6, 0.5 + w.keys.length * 0.18 - (lv - 1) * 0.08);
        deadline.current += add * 1000;
        setBonus({ text: `+${add.toFixed(1)}s`, id: Date.now() });
      } // other modes: the points float up from the word's blast
      setLevel(lv);
      setQueue((q) => [...q.slice(1), nextWord(lv)]);
    },
    onError: () => {
      setStreak(0);
      if (mode === "time-attack") deadline.current -= 500;
      if (mode === "accuracy") {
        setHearts((h) => {
          const left = h - 1;
          if (left <= 0) void end(scoreRef.current, levelRef.current);
          return left;
        });
      }
    },
  });

  useGameKeys(phase === "play", layout, (tok, e) => {
    const w = queue[0];
    if (!w) return;
    if (!started) {
      if (tok === " ") return; // Space before typing anything does nothing
      setStarted(true);
      rec.current.resume();
      deadline.current = performance.now() + (mode === "time-attack" ? TA_START : WC_SECONDS) * 1000;
    }
    typer.type(w, tok, e);
  });

  if (phase === "intro") return <GameIntro game={mode} onStart={start} />;
  if (phase === "over") {
    return (
      <GameOver
        game={mode}
        score={score}
        level={level}
        rec={rec.current}
        saved={saved}
        onAgain={start}
        extra={mode === "accuracy" ? <p className="mt-2 text-sm">You typed {rec.current.words.length} words before running out of hearts.</p> : undefined}
      />
    );
  }

  const cur = queue[0];
  const nextTok = cur ? (typer.pos < cur.keys.length ? cur.keys[typer.pos] : " ") : null;
  const isHi = getLayout(layout).language === "hi";
  return (
    <div className="mx-auto max-w-5xl space-y-4 [@media(max-height:820px)]:space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Chip label="Score" value={score.toLocaleString()} />
        {mode !== "accuracy" && <Chip label="Time" value={`${Math.ceil(timeLeft)}s`} tone={timeLeft < 6 && started ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200" : undefined} />}
        {mode === "accuracy" && <Chip label="Hearts" value={<span aria-label={`${hearts} hearts`}>{"❤️".repeat(Math.max(0, hearts))}{"🤍".repeat(Math.max(0, 3 - hearts))}</span>} />}
        <Chip label="Level" value={level} />
        <Chip label="Streak" value={streak} />
        <Chip label="Words" value={rec.current.words.length} />
      </div>
      <div className="card relative flex min-h-56 flex-col items-center justify-center gap-6 p-8 [@media(max-height:820px)]:min-h-44 [@media(max-height:820px)]:gap-3 [@media(max-height:820px)]:p-5" data-testid="game-board">
        {bonus && <span key={bonus.id} className="absolute top-6 right-8 animate-[pop_0.6s_ease-out] text-lg font-bold text-emerald-600">{bonus.text}</span>}
        {!started && <div className="muted text-sm">Start typing the word below — the clock starts with your first key.</div>}
        <div className="relative flex items-center justify-center">
          {cur && <WordView key={cur.id} word={cur} pos={typer.pos} layout={layout} big />}
          {blasts.map((b) => (
            <Blast key={b.id} text={b.text} points={mode === "time-attack" ? undefined : b.points} big fontClass={isHi ? "font-mangal" : "font-typing"} className="top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2" />
          ))}
        </div>
        {cur && typer.pos >= cur.keys.length && <div className="text-sm font-semibold text-brand-600">Press Space ␣</div>}
        <div className={`flex flex-wrap justify-center gap-3 text-lg text-slate-400 dark:text-slate-500 ${isHi ? "font-mangal" : "font-typing"}`}>
          {queue.slice(1, 6).map((w) => <span key={w.id}>{w.text}</span>)}
        </div>
      </div>
      <GameKeyboard layout={layout} nextToken={nextTok} flash={typer.flash} />
    </div>
  );
}
