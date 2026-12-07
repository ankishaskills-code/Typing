"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameRecorder, makeWord, useGameKeys, type GameWord } from "@/lib/client/game";
import { playKey } from "@/lib/client/sound";
import { getLayout, type LayoutCode } from "@/typing/layouts";
import { Chip, GameIntro, GameKeyboard, GameOver, useSubmitGame, useWordTyper, WordView } from "./common";
import { wordSource } from "./QueueGame";
import { Blast, BLAST_MS } from "./Blast";

type Faller = GameWord & { x: number; y: number };

export function FallingWords({ layout }: { layout: LayoutCode }) {
  const [phase, setPhase] = useState<"intro" | "play" | "over">("intro");
  const rec = useRef(new GameRecorder(layout));
  const submit = useSubmitGame();
  const next = useMemo(() => wordSource(layout), [layout]);
  const words = useRef<Faller[]>([]);
  const [, setFrame] = useState(0);
  const [locked, setLocked] = useState<number | null>(null);
  const lockedRef = useRef<number | null>(null);
  lockedRef.current = locked;
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [saved, setSaved] = useState<boolean | null>(null);
  const cleared = useRef(0);
  const spawnIn = useRef(0);
  const livesRef = useRef(3);
  const scoreRef = useRef(0);
  scoreRef.current = score;
  const levelRef = useRef(1);
  levelRef.current = level;
  const hi = getLayout(layout).language === "hi";

  const end = useCallback(async () => {
    setPhase("over");
    playKey("complete");
    setSaved(null);
    setSaved(await submit(rec.current, "falling-words", scoreRef.current, levelRef.current));
  }, [submit]);

  const [blasts, setBlasts] = useState<{ id: number; x: number; y: number; text: string; points: number }[]>([]);
  const typer = useWordTyper(rec, {
    onWordDone: (w) => {
      const at = words.current.find((f) => f.id === w.id);
      words.current = words.current.filter((f) => f.id !== w.id);
      setLocked(null);
      cleared.current++;
      const lv = 1 + Math.floor(cleared.current / 10);
      setLevel(lv);
      const points = Math.round(w.keys.length * 10 * (1 + (lv - 1) * 0.25));
      setScore((s) => s + points);
      // the finished word explodes where it was
      if (at) {
        setBlasts((b) => [...b, { id: w.id, x: at.x, y: at.y, text: w.text, points }]);
        setTimeout(() => setBlasts((b) => b.filter((x) => x.id !== w.id)), BLAST_MS + 250);
      }
    },
  });

  const typerRef = useRef(typer);
  typerRef.current = typer;

  const start = useCallback(() => {
    rec.current = new GameRecorder(layout);
    rec.current.resume();
    words.current = [];
    cleared.current = 0;
    spawnIn.current = 0;
    livesRef.current = 3;
    setLives(3);
    setScore(0);
    setLevel(1);
    setLocked(null);
    setBlasts([]);
    typerRef.current.reset();
    setSaved(null);
    setPhase("play");
  }, [layout]);

  // animation loop
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(100, now - last) / 1000;
      last = now;
      const lv = levelRef.current;
      const speed = 7 + lv * 2.2; // % of the board height per second
      spawnIn.current -= dt;
      if (spawnIn.current <= 0 && words.current.length < 4 + lv) {
        const w = makeWord(layout, next(Math.min(lv, 6)));
        words.current.push({ ...w, x: 6 + Math.random() * 74, y: -4 });
        spawnIn.current = Math.max(0.9, 2.6 - lv * 0.18);
      }
      let lost = 0;
      words.current = words.current.filter((f) => {
        f.y += speed * dt * (f.id === lockedRef.current ? 0.85 : 1);
        if (f.y >= 100) {
          lost++;
          if (f.id === lockedRef.current) {
            setLocked(null);
            typerRef.current.reset();
          }
          return false;
        }
        return true;
      });
      if (lost) {
        playKey("error");
        livesRef.current -= lost;
        setLives(Math.max(0, livesRef.current));
        if (livesRef.current <= 0) {
          void end();
          return;
        }
      }
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const vis = () => {
      if (document.hidden) rec.current.pause();
      else {
        last = performance.now();
        rec.current.resume();
      }
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [phase, layout, next, end]);

  useGameKeys(phase === "play", layout, (tok, e) => {
    let target = words.current.find((f) => f.id === lockedRef.current);
    if (!target) {
      if (tok === " ") return;
      // lock onto the lowest word that starts with this key
      const cands = words.current.filter((f) => f.keys[0] === tok).sort((a, b) => b.y - a.y);
      target = cands[0];
      if (!target) {
        rec.current.key(tok, false);
        playKey("error");
        typer.setFlash({ code: e.code, kind: "error", id: Date.now() });
        return;
      }
      lockedRef.current = target.id;
      setLocked(target.id);
      typer.reset();
    }
    typer.type(target, tok, e);
  });

  if (phase === "intro") return <GameIntro game="falling-words" onStart={start} />;
  if (phase === "over") return <GameOver game="falling-words" score={score} level={level} rec={rec.current} saved={saved} onAgain={start} />;

  const lockedWord = words.current.find((f) => f.id === locked);
  const nextTok = lockedWord ? (typer.pos < lockedWord.keys.length ? lockedWord.keys[typer.pos] : " ") : null;
  return (
    <div className="mx-auto max-w-5xl space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Chip label="Score" value={score.toLocaleString()} />
        <Chip label="Lives" value={<span aria-label={`${lives} lives`}>{"❤️".repeat(lives)}{"🤍".repeat(Math.max(0, 3 - lives))}</span>} />
        <Chip label="Level" value={level} />
        <Chip label="Cleared" value={rec.current.words.length} />
      </div>
      <div className="relative h-[46vh] min-h-72 overflow-hidden [@media(max-height:820px)]:h-[38vh] [@media(max-height:820px)]:min-h-56 rounded-2xl border border-slate-200 bg-gradient-to-b from-sky-50 to-indigo-100 dark:border-slate-800 dark:from-slate-900 dark:to-indigo-950" data-testid="game-board">
        {words.current.map((f) => (
          <div
            key={f.id}
            className={`absolute -translate-x-1/2 rounded-lg px-2.5 py-1 shadow-sm ${f.id === locked ? "z-10 bg-brand-600 text-white ring-4 ring-brand-300" : "bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100"} ${hi ? "font-mangal" : "font-typing"}`}
            style={{ left: `${f.x}%`, top: `${f.y}%` }}
          >
            {f.id === locked ? <WordView word={f} pos={typer.pos} layout={layout} /> : <span className="text-xl font-semibold">{f.text}</span>}
          </div>
        ))}
        {blasts.map((b) => (
          <Blast key={b.id} text={b.text} points={b.points} fontClass={hi ? "font-mangal" : "font-typing"} className="z-20 -translate-x-1/2" style={{ left: `${b.x}%`, top: `${b.y}%` }} />
        ))}
        <div className="absolute inset-x-0 bottom-0 h-2 bg-rose-400/70" />
        {lockedWord && typer.pos >= lockedWord.keys.length && <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-1 text-sm font-semibold text-white">Press Space ␣</div>}
      </div>
      <GameKeyboard layout={layout} nextToken={nextTok} flash={typer.flash} />
    </div>
  );
}
