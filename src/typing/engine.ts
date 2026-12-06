/**
 * Framework-independent typing session engine.
 * Feed it keystroke tokens and Backspace; it tracks the final text, raw keystroke
 * statistics, per-key performance and timing (with pause/resume).
 */
import { computeStats, type FullStats } from "./metrics";
import type { PreparedText } from "./layouts";

export interface EngineOptions {
  stopOnError?: boolean; // wrong key does not advance (beginner lessons)
  allowBackspace?: boolean;
  autoIndent?: boolean; // skip leading spaces after a newline (programming text)
}

export interface KeyStat {
  hits: number;
  errors: number;
  latencyMs: number; // summed latency of correct presses
}

export type InputResult =
  | { kind: "correct"; expected: string }
  | { kind: "incorrect"; expected: string; typed: string }
  | { kind: "ignored" }
  | { kind: "complete" };

export class TypingEngine {
  readonly target: PreparedText;
  readonly opts: Required<EngineOptions>;
  typed = "";
  totalKeystrokes = 0;
  correctKeystrokes = 0;
  incorrectKeystrokes = 0;
  backspaces = 0;
  /** positions where a wrong key was ever pressed (shown as "corrected" once fixed) */
  everWrong = new Set<number>();
  keyStats = new Map<string, KeyStat>();
  private startedAt: number | null = null;
  private accumulated = 0;
  private paused = false;
  private lastInputAt: number | null = null;
  finished = false;

  constructor(target: PreparedText, opts: EngineOptions = {}) {
    this.target = target;
    this.opts = { stopOnError: false, allowBackspace: true, autoIndent: false, ...opts };
  }

  get started() {
    return this.startedAt !== null || this.accumulated > 0;
  }
  get isPaused() {
    return this.paused;
  }
  get position() {
    return this.typed.length;
  }
  get expected(): string | null {
    return this.position < this.target.keys.length ? this.target.keys[this.position] : null;
  }

  elapsed(now: number): number {
    if (this.startedAt === null || this.paused) return this.accumulated;
    return this.accumulated + (now - this.startedAt);
  }

  start(now: number) {
    if (this.startedAt === null && !this.paused && !this.finished) this.startedAt = now;
  }

  pause(now: number) {
    if (this.paused || this.startedAt === null) return;
    this.accumulated += now - this.startedAt;
    this.startedAt = null;
    this.paused = true;
  }

  resume(now: number) {
    if (!this.paused) return;
    this.paused = false;
    this.startedAt = now;
    this.lastInputAt = null;
  }

  finish(now: number) {
    if (this.finished) return;
    if (this.startedAt !== null) this.accumulated += now - this.startedAt;
    this.startedAt = null;
    this.finished = true;
  }

  private statKey(token: string): string {
    // merge letter case so "a" and "A" are one physical key in English
    return this.target.layout.startsWith("en-") && /^[A-Za-z]$/.test(token) ? token.toLowerCase() : token;
  }

  input(token: string, now: number): InputResult {
    if (this.finished || this.paused) return { kind: "ignored" };
    const expected = this.expected;
    if (expected === null) return { kind: "complete" };
    this.start(now);
    this.totalKeystrokes++;
    const sk = this.statKey(expected);
    const st = this.keyStats.get(sk) ?? { hits: 0, errors: 0, latencyMs: 0 };
    st.hits++;
    const latency = this.lastInputAt === null ? 0 : Math.min(3000, now - this.lastInputAt);
    this.lastInputAt = now;
    let result: InputResult;
    if (token === expected) {
      this.correctKeystrokes++;
      st.latencyMs += latency;
      this.typed += token;
      result = { kind: "correct", expected };
      if (token === "\n" && this.opts.autoIndent) {
        while (this.expected === " ") this.typed += " ";
      }
    } else {
      this.incorrectKeystrokes++;
      st.errors++;
      this.everWrong.add(this.position);
      if (!this.opts.stopOnError) this.typed += token;
      result = { kind: "incorrect", expected, typed: token };
    }
    this.keyStats.set(sk, st);
    if (this.position >= this.target.keys.length) this.finish(now);
    return result;
  }

  backspace(now: number, wholeWord = false): boolean {
    if (this.finished || this.paused || !this.opts.allowBackspace || this.typed.length === 0) return false;
    this.start(now);
    this.backspaces++;
    if (wholeWord) {
      let p = this.typed.length;
      while (p > 0 && this.typed[p - 1] === " ") p--;
      while (p > 0 && this.typed[p - 1] !== " " && this.typed[p - 1] !== "\n") p--;
      this.typed = this.typed.slice(0, p);
    } else {
      this.typed = this.typed.slice(0, -1);
      // also remove auto-inserted indentation
      if (this.opts.autoIndent) {
        while (this.typed.length && this.typed.endsWith(" ") && /\n *$/.test(this.typed)) this.typed = this.typed.slice(0, -1);
      }
    }
    return true;
  }

  stats(now: number): FullStats {
    return computeStats(
      this.target.keys,
      this.typed,
      {
        totalKeystrokes: this.totalKeystrokes,
        correctKeystrokes: this.correctKeystrokes,
        incorrectKeystrokes: this.incorrectKeystrokes,
        backspaces: this.backspaces,
      },
      this.elapsed(now),
    );
  }

  keyStatsArray(): { key: string; hits: number; errors: number; latencyMs: number }[] {
    return [...this.keyStats.entries()].map(([key, s]) => ({ key, ...s }));
  }

  /** Status of each segment for rendering. */
  segmentState(index: number): "done" | "error" | "current" | "pending" | "corrected" {
    const seg = this.target.segments[index];
    const pos = this.position;
    if (seg.end === seg.start) return pos >= seg.start ? "done" : "pending"; // nothing to type (auto-skipped)
    if (pos >= seg.end) {
      for (let i = seg.start; i < seg.end; i++) if (this.typed[i] !== this.target.keys[i]) return "error";
      for (let i = seg.start; i < seg.end; i++) if (this.everWrong.has(i)) return "corrected";
      return "done";
    }
    if (pos >= seg.start) return "current";
    return "pending";
  }
}
