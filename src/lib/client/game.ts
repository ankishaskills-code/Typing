"use client";
import { useEffect, useRef } from "react";
import { getLayout, tokenFromEvent, type LayoutCode } from "@/typing/layouts";
import { submitSession } from "./offline-queue";
import type { RecordResponse } from "./record";

export type GameName = "race" | "word-challenge" | "falling-words" | "time-attack" | "accuracy" | "daily";

export interface GameWord {
  id: number;
  /** what is shown (Unicode for Hindi) */
  text: string;
  /** keystroke tokens needed to type it */
  keys: string;
}

let wid = 1;
export function makeWord(layout: LayoutCode, text: string): GameWord {
  return { id: wid++, text, keys: getLayout(layout).prepare(text).keys };
}

/**
 * Records what a word game really did, so the server can recompute it like any session:
 * the target text is the words the player finished (separated by the Space they pressed),
 * and every key press is counted as correct or incorrect.
 */
export class GameRecorder {
  readonly layout: LayoutCode;
  words: string[] = [];
  correct = 0;
  incorrect = 0;
  private trailingSpace = false;
  private keyStats = new Map<string, { hits: number; errors: number; latencyMs: number }>();
  private activeMs = 0;
  private runningSince: number | null = null;
  private last: number | null = null;

  constructor(layout: LayoutCode) {
    this.layout = layout;
  }

  private statKey(t: string) {
    return this.layout.startsWith("en-") && /^[A-Za-z]$/.test(t) ? t.toLowerCase() : t;
  }

  resume(now = performance.now()) {
    if (this.runningSince === null) this.runningSince = now;
  }
  pause(now = performance.now()) {
    if (this.runningSince !== null) {
      this.activeMs += now - this.runningSince;
      this.runningSince = null;
    }
  }
  get elapsedMs() {
    return this.activeMs + (this.runningSince !== null ? performance.now() - this.runningSince : 0);
  }

  /** A key press against the expected token. */
  key(expected: string, ok: boolean, now = performance.now()) {
    this.resume(now);
    const k = this.statKey(expected);
    const st = this.keyStats.get(k) ?? { hits: 0, errors: 0, latencyMs: 0 };
    st.hits++;
    if (ok) {
      this.correct++;
      if (this.last !== null) st.latencyMs += Math.min(3000, now - this.last);
    } else {
      this.incorrect++;
      st.errors++;
    }
    this.last = now;
    this.keyStats.set(k, st);
    this.trailingSpace = false;
  }

  /** A word finished; `withSpace` when the Space that submitted it was pressed. */
  word(text: string, withSpace: boolean) {
    this.words.push(text);
    if (withSpace) {
      this.key(" ", true);
      this.trailingSpace = true;
    }
  }

  get wpm() {
    const chars = this.words.reduce((s, w) => s + getLayout(this.layout).prepare(w).keys.length + 1, 0);
    const min = this.elapsedMs / 60000;
    return min > 0.05 ? chars / 5 / min : 0;
  }
  get accuracy() {
    const t = this.correct + this.incorrect;
    return t ? (this.correct / t) * 100 : 100;
  }

  async submit(game: GameName, score: number, level: number) {
    this.pause();
    if (!this.words.length) return { ok: false as const, skipped: true as const };
    // the Space after the very last word is not part of the recorded text
    let correct = this.correct;
    if (this.trailingSpace) {
      correct--;
      const sp = this.keyStats.get(" ");
      if (sp) sp.hits--;
    }
    const targetText = this.words.join(" ");
    const typedKeys = getLayout(this.layout).prepare(targetText).keys;
    const elapsedMs = Math.max(1000, Math.round(this.elapsedMs));
    return submitSession<RecordResponse>({
      activity: "game",
      mode: game,
      layout: this.layout,
      targetText,
      typedKeys,
      elapsedMs,
      totalKeystrokes: correct + this.incorrect,
      correctKeystrokes: correct,
      incorrectKeystrokes: this.incorrect,
      backspaces: 0,
      keyStats: [...this.keyStats.entries()].filter(([, v]) => v.hits > 0).slice(0, 400).map(([key, v]) => ({ key, hits: v.hits, errors: v.errors, latencyMs: Math.round(v.latencyMs) })),
      game: { name: game, score: Math.max(0, Math.round(score)), level: Math.max(1, Math.round(level)) },
    });
  }
}

/** Window-level key listener for games: maps physical keys to layout tokens and blocks browser shortcuts while active. */
/** Keys that type something (not navigation of a focused control: arrows, Tab, Enter, Escape, F-keys). */
export function typingKey(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey) return false;
  return !/^(Arrow|Tab$|Enter$|NumpadEnter$|Escape$|F\d|Home$|End$|Page)/.test(e.code);
}

export function useGameKeys(active: boolean, layout: LayoutCode, onToken: (token: string, e: KeyboardEvent) => void, onBackspace?: () => void) {
  const cb = useRef(onToken);
  cb.current = onToken;
  const bs = useRef(onBackspace);
  bs.current = onBackspace;
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      // a language <select> keeps focus after it is changed: typing must reach the game, not
      // pick another option by its first letter, so the select gives up focus here
      if (t?.tagName === "SELECT") {
        if (!typingKey(e)) return;
        t.blur();
      }
      if (e.code === "Space" || e.code === "Quote" || e.code === "Slash" || e.code === "Backspace" || e.code === "Tab") e.preventDefault();
      if (e.repeat && e.code !== "Backspace") return;
      if (e.code === "Backspace") {
        bs.current?.();
        return;
      }
      const tok = tokenFromEvent(layout, e);
      if (tok === null) return;
      e.preventDefault();
      cb.current(tok, e);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [active, layout]);
}
