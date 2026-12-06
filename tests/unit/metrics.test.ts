import { describe, it, expect } from "vitest";
import { computeStats, finalTextStats, gradeFor } from "@/typing/metrics";

describe("metrics", () => {
  it("uses the standard WPM formula (chars/5 per minute)", () => {
    const target = "a".repeat(250);
    const s = computeStats(target, target, { totalKeystrokes: 250, correctKeystrokes: 250, incorrectKeystrokes: 0, backspaces: 0 }, 60000);
    expect(s.grossWpm).toBe(50);
    expect(s.netWpm).toBe(50);
    expect(s.cpm).toBe(250);
    expect(s.accuracy).toBe(100);
  });
  it("net WPM subtracts uncorrected errors per minute; accuracy is raw keystrokes", () => {
    const target = "the cat sat";
    const typed = "thx cat sat"; // 1 uncorrected error
    const s = computeStats(target, typed, { totalKeystrokes: 13, correctKeystrokes: 10, incorrectKeystrokes: 3, backspaces: 2 }, 30000);
    expect(s.typedChars).toBe(11);
    expect(s.incorrectChars).toBe(1);
    expect(s.grossWpm).toBeCloseTo(11 / 5 / 0.5, 2);
    expect(s.netWpm).toBeCloseTo(4.4 - 2, 2);
    expect(s.accuracy).toBeCloseTo(76.92, 2);
    expect(s.textAccuracy).toBeCloseTo(90.91, 2);
    expect(s.correctWords).toBe(2);
    expect(s.incorrectWords).toBe(1);
    expect(s.totalErrors).toBe(3);
  });
  it("only counts words the student has passed", () => {
    expect(finalTextStats("one two three", "one tw")).toMatchObject({ correctWords: 1, incorrectWords: 0 });
    expect(finalTextStats("one two three", "one two ")).toMatchObject({ correctWords: 2 });
    expect(finalTextStats("one two", "one two")).toMatchObject({ correctWords: 2 });
  });
  it("grades", () => {
    expect(gradeFor(55, 98)).toBe("A+");
    expect(gradeFor(55, 90)).toBe("C");
    expect(gradeFor(5, 99)).toBe("F");
  });
});
