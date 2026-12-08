"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { rowsFor, VirtualKeyboard } from "@/components/typing/VirtualKeyboard";
import { useToast } from "@/components/ui/Toast";
import { useKeyboardState } from "@/hooks/useKeyboardState";
import { GameRecorder, type GameName, type GameWord } from "@/lib/client/game";
import { playKey } from "@/lib/client/sound";
import { useResultToasts } from "@/lib/client/useResultToasts";
import { getLayout, keyForToken, tokenLabel, type LayoutCode } from "@/typing/layouts";
import { recommendedShift } from "@/typing/keyboard";

export const GAME_INFO: Record<GameName, { name: string; icon: string; blurb: string; how: string }> = {
  race: { name: "Typing Race", icon: "🏎️", blurb: "Race three rivals to the finish line.", how: "Type the passage. Your car moves with every correct character; the rivals drive at a steady speed. Finish first!" },
  "word-challenge": { name: "Word Challenge", icon: "🎯", blurb: "As many words as you can in 60 seconds.", how: "Type each word and press Space. Longer words and streaks without mistakes earn more points." },
  "falling-words": { name: "Falling Words", icon: "🌧️", blurb: "Clear the words before they land.", how: "Start typing any falling word to lock onto it, finish it and press Space. A word that lands costs a life. It gets faster every level." },
  "time-attack": { name: "Time Attack", icon: "⏳", blurb: "Every word buys you more time.", how: "You start with 20 seconds. Each finished word adds time; each wrong key takes half a second away." },
  accuracy: { name: "Accuracy Challenge", icon: "🎯", blurb: "Three mistakes and you are out.", how: "Type the sentences word by word. You have three hearts; each wrong key costs one. Go as far as you can." },
  daily: { name: "Daily Challenge", icon: "📅", blurb: "Same text for everyone, once a day.", how: "Today's passage is the same for every student. Your best score today goes on the daily board." },
};

/** Target-key highlighted keyboard for games. */
export function GameKeyboard({ layout, nextToken, flash }: { layout: LayoutCode; nextToken: string | null; flash: { code: string; kind: "ok" | "error"; id: number } | null }) {
  const kb = useKeyboardState(true);
  const k = nextToken !== null ? keyForToken(layout, nextToken) : null;
  const targets = k ? [k.code, ...(k.shift ? [recommendedShift(k.code)] : [])] : [];
  // fit the keyboard into the height left below the game so it stays on screen on laptops
  const box = useRef<HTMLDivElement>(null);
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    const measure = () => {
      if (!box.current) return;
      const top = box.current.getBoundingClientRect().top + window.scrollY;
      const h = Math.max(28 * rowsFor("compact"), Math.round(window.innerHeight - top - 12));
      setMaxHeight((cur) => (cur !== undefined && Math.abs(cur - h) < 8 ? cur : h));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return (
    <div ref={box}>
      <VirtualKeyboard layout={layout} pressed={kb.pressed} targets={targets} flash={flash} variant="compact" capsLock={kb.capsLock} numLock={kb.numLock} maxHeight={maxHeight} />
    </div>
  );
}

/** Shows a word with the part already typed. */
export function WordView({ word, pos, layout, big }: { word: GameWord; pos: number; layout: LayoutCode; big?: boolean }) {
  const def = getLayout(layout);
  const cls = big ? "text-4xl md:text-5xl" : "text-xl";
  if (def.language === "en") {
    return (
      <span className={`font-typing font-semibold ${cls}`}>
        <span className="text-emerald-600 dark:text-emerald-400">{word.text.slice(0, pos)}</span>
        <span className="underline decoration-brand-500 decoration-4 underline-offset-8">{word.text.slice(pos, pos + 1)}</span>
        <span>{word.text.slice(pos + 1)}</span>
      </span>
    );
  }
  const pct = word.keys.length ? (pos / word.keys.length) * 100 : 0;
  return (
    <span className="inline-flex flex-col items-center">
      <span className={`font-mangal font-semibold ${cls}`}>{word.text}</span>
      <span className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} /></span>
      {big && pos < word.keys.length && <span className="muted mt-1 text-xs">next key: <b className="font-mangal">{tokenLabel(layout, word.keys[pos])}</b></span>}
    </span>
  );
}

/**
 * Typing state for the word currently being typed. A wrong key never advances (it is counted as an error);
 * when the word is complete, Space submits it.
 */
export function useWordTyper(rec: React.RefObject<GameRecorder>, opts: { onWordDone: (w: GameWord) => void; onError?: () => void }) {
  const [pos, setPos] = useState(0);
  const [flash, setFlash] = useState<{ code: string; kind: "ok" | "error"; id: number } | null>(null);
  const posRef = useRef(0);
  const o = useRef(opts);
  o.current = opts;
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 200);
    return () => clearTimeout(t);
  }, [flash]);
  const reset = useCallback(() => {
    posRef.current = 0;
    setPos(0);
  }, []);
  /** returns true if the key was correct */
  const type = useCallback(
    (word: GameWord, token: string, e: KeyboardEvent): boolean => {
      const r = rec.current!;
      const p = posRef.current;
      if (p >= word.keys.length) {
        if (token === " " || token === "\n") {
          r.word(word.text, token === " ");
          if (token === "\n") r.key("\n", true);
          playKey("blast");
          posRef.current = 0;
          setPos(0);
          o.current.onWordDone(word);
          return true;
        }
        r.key(" ", false);
        playKey("error");
        setFlash({ code: e.code, kind: "error", id: Date.now() });
        o.current.onError?.();
        return false;
      }
      const expected = word.keys[p];
      if (token === expected) {
        r.key(expected, true);
        playKey("correct");
        posRef.current = p + 1;
        setPos(p + 1);
        return true;
      }
      r.key(expected, false);
      playKey("error");
      setFlash({ code: e.code, kind: "error", id: Date.now() });
      o.current.onError?.();
      return false;
    },
    [rec],
  );
  return { pos, posRef, type, reset, flash, setFlash };
}

export function useSubmitGame() {
  const toast = useToast();
  const showToasts = useResultToasts();
  return useCallback(
    async (rec: GameRecorder, game: GameName, score: number, level: number) => {
      try {
        const res = await rec.submit(game, score, level);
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

export function Chip({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className={`rounded-xl px-4 py-2 text-center ${tone ?? "bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"}`}>
      <div className="muted text-[11px] font-semibold uppercase tracking-wide">{label}</div>
      <div className="text-xl font-bold tabular-nums" data-game-stat={label.toLowerCase()}>{value}</div>
    </div>
  );
}

export function GameIntro({ game, onStart, extra }: { game: GameName; onStart: () => void; extra?: React.ReactNode }) {
  const g = GAME_INFO[game];
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        // starting from a focused language dropdown: hand the keys to the game
        if (document.activeElement instanceof HTMLSelectElement) document.activeElement.blur();
        onStart();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onStart]);
  return (
    <div className="card mx-auto max-w-xl p-8 text-center">
      <div className="text-6xl">{g.icon}</div>
      <h1 className="mt-3 text-2xl font-bold">{g.name}</h1>
      <p className="muted mx-auto mt-3 max-w-md text-sm">{g.how}</p>
      {extra}
      <button className="btn-primary mt-6 px-8 py-3 text-base" onClick={onStart} data-testid="game-start">Start (Enter)</button>
      <div className="mt-4"><Link href="/games" className="btn-secondary gap-1.5 px-6 py-2.5 text-base">🎮 ← All games</Link></div>
    </div>
  );
}

export function GameOver({ game, score, level, rec, extra, onAgain, saved }: { game: GameName; score: number; level: number; rec: GameRecorder; extra?: React.ReactNode; onAgain: () => void; saved: boolean | null }) {
  return (
    <div className="card mx-auto max-w-xl p-8 text-center" data-testid="game-over">
      <div className="text-5xl">🏁</div>
      <h1 className="mt-2 text-2xl font-bold">Game over</h1>
      <div className="mt-1 text-5xl font-black text-brand-600" data-testid="game-score">{Math.round(score).toLocaleString()}</div>
      <div className="muted text-sm">points · level {level}</div>
      {extra}
      <div className="mt-6 grid grid-cols-3 gap-3">
        <Chip label="Words" value={rec.words.length} />
        <Chip label="WPM" value={rec.wpm.toFixed(0)} />
        <Chip label="Accuracy" value={`${rec.accuracy.toFixed(0)}%`} />
      </div>
      <p className="muted mt-4 text-xs">{saved === null ? "Saving score…" : saved ? "Score saved to your progress." : rec.words.length ? "Score could not be saved online (it is queued if you are offline)." : "No words finished — nothing to save."}</p>
      <div className="mt-6 flex justify-center gap-3">
        <button className="btn-primary" onClick={onAgain} data-testid="game-again">Play again</button>
        <Link href="/games" className="btn-secondary">🎮 All games</Link>
      </div>
    </div>
  );
}
