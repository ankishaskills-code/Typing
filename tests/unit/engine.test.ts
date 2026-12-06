import { describe, it, expect } from "vitest";
import { TypingEngine } from "@/typing/engine";
import { LAYOUTS, keyForToken, tokenFromEvent } from "@/typing/layouts";

const prep = (t: string) => LAYOUTS["en-qwerty"].prepare(t);

describe("TypingEngine", () => {
  it("tracks correct, incorrect, backspace and finishes", () => {
    const e = new TypingEngine(prep("ab c"));
    expect(e.input("a", 0).kind).toBe("correct");
    expect(e.input("x", 100).kind).toBe("incorrect");
    expect(e.segmentState(1)).toBe("error");
    expect(e.backspace(200)).toBe(true);
    expect(e.input("b", 300).kind).toBe("correct");
    expect(e.segmentState(1)).toBe("corrected");
    e.input(" ", 400);
    e.input("c", 500);
    expect(e.finished).toBe(true);
    const s = e.stats(10_000);
    expect(s.totalKeystrokes).toBe(5);
    expect(s.correctKeystrokes).toBe(4);
    expect(s.incorrectKeystrokes).toBe(1);
    expect(s.backspaces).toBe(1);
    expect(s.incorrectChars).toBe(0);
    expect(s.elapsedMs).toBe(500); // timer stops at finish
    expect(e.keyStats.get("b")).toMatchObject({ hits: 2, errors: 1 });
  });
  it("stopOnError does not advance", () => {
    const e = new TypingEngine(prep("ab"), { stopOnError: true });
    e.input("x", 0);
    expect(e.position).toBe(0);
    e.input("a", 1);
    expect(e.position).toBe(1);
  });
  it("pause excludes time", () => {
    const e = new TypingEngine(prep("abc"));
    e.input("a", 0);
    e.pause(1000);
    expect(e.input("b", 1500).kind).toBe("ignored");
    e.resume(5000);
    e.input("b", 6000);
    expect(e.elapsed(6000)).toBe(2000);
  });
  it("backspace can be disabled", () => {
    const e = new TypingEngine(prep("ab"), { allowBackspace: false });
    e.input("x", 0);
    expect(e.backspace(1)).toBe(false);
  });
  it("auto-indent skips leading spaces after Enter", () => {
    const e = new TypingEngine(prep("if x:\n    y"), { autoIndent: true });
    for (const c of "if x:\n") e.input(c, 0);
    expect(e.expected).toBe("y");
  });
  it("maps tokens to physical keys and shift", () => {
    expect(keyForToken("en-qwerty", "A")).toEqual({ code: "KeyA", shift: true });
    expect(keyForToken("en-dvorak", "o")).toEqual({ code: "KeyS", shift: false });
    expect(keyForToken("hi-inscript", "k")).toEqual({ code: "KeyK", shift: false });
  });
  it("derives Hindi tokens from physical key code regardless of OS layout", () => {
    const ev = { key: "क", code: "KeyK", shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
    expect(tokenFromEvent("hi-inscript", ev)).toBe("k");
    expect(tokenFromEvent("hi-inscript", { ...ev, shiftKey: true })).toBe("K");
    expect(tokenFromEvent("en-qwerty", { ...ev, key: "Shift", code: "ShiftLeft" })).toBeNull();
    expect(tokenFromEvent("en-qwerty", { ...ev, key: "a", code: "KeyA", ctrlKey: true })).toBeNull();
  });
});
