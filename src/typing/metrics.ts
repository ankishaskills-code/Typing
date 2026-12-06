/**
 * Typing metrics. Shared by the browser (live display) and the server (authoritative
 * recomputation before anything is saved).
 *
 * Definitions
 *  - Gross WPM   = (characters typed in the final text / 5) / minutes           (standard formula)
 *  - Net WPM     = Gross WPM − (uncorrected errors / minutes), never below 0
 *  - CPM         = correct characters in the final text / minutes
 *  - Accuracy    = correct keystrokes / all character keystrokes × 100          (raw: every press counts,
 *                  including ones later corrected with Backspace)
 *  - Text accuracy = correct characters / characters in final text × 100        (after corrections)
 * For Hindi layouts a "character" is one keystroke, as in Hindi typing examinations.
 */

export interface RawCounts {
  totalKeystrokes: number;
  correctKeystrokes: number;
  incorrectKeystrokes: number;
  backspaces: number;
}

export interface FinalStats {
  typedChars: number;
  correctChars: number;
  incorrectChars: number;
  correctWords: number;
  incorrectWords: number;
}

export interface FullStats extends RawCounts, FinalStats {
  elapsedMs: number;
  grossWpm: number;
  netWpm: number;
  cpm: number;
  accuracy: number;
  textAccuracy: number;
  totalErrors: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Compare the final typed keystrokes against the target keystrokes. */
export function finalTextStats(targetKeys: string, typedKeys: string): FinalStats {
  const typed = typedKeys.slice(0, targetKeys.length);
  let correctChars = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === targetKeys[i]) correctChars++;
  // words: a word counts once the student has typed past it (or finished the text)
  let correctWords = 0;
  let incorrectWords = 0;
  let wordStart = 0;
  for (let i = 0; i <= targetKeys.length; i++) {
    const boundary = i === targetKeys.length || targetKeys[i] === " " || targetKeys[i] === "\n";
    if (!boundary) continue;
    if (i > wordStart) {
      const finished = typed.length > i || (i === targetKeys.length && typed.length === i);
      if (finished) {
        if (typed.slice(wordStart, i) === targetKeys.slice(wordStart, i)) correctWords++;
        else incorrectWords++;
      }
    }
    wordStart = i + 1;
  }
  return {
    typedChars: typed.length,
    correctChars,
    incorrectChars: typed.length - correctChars,
    correctWords,
    incorrectWords,
  };
}

export function computeStats(targetKeys: string, typedKeys: string, raw: RawCounts, elapsedMs: number): FullStats {
  const f = finalTextStats(targetKeys, typedKeys);
  const minutes = Math.max(elapsedMs, 1000) / 60000;
  const grossWpm = f.typedChars / 5 / minutes;
  const netWpm = Math.max(0, grossWpm - f.incorrectChars / minutes);
  const cpm = f.correctChars / minutes;
  const accuracy = raw.totalKeystrokes ? (raw.correctKeystrokes / raw.totalKeystrokes) * 100 : 100;
  const textAccuracy = f.typedChars ? (f.correctChars / f.typedChars) * 100 : 100;
  return {
    ...raw,
    ...f,
    elapsedMs,
    grossWpm: round2(grossWpm),
    netWpm: round2(netWpm),
    cpm: round2(cpm),
    accuracy: round2(accuracy),
    textAccuracy: round2(textAccuracy),
    totalErrors: raw.incorrectKeystrokes,
  };
}

export interface GradeRule {
  grade: string;
  minNetWpm: number;
  minAccuracy: number;
}

export const DEFAULT_GRADE_RULES: GradeRule[] = [
  { grade: "A+", minNetWpm: 50, minAccuracy: 97 },
  { grade: "A", minNetWpm: 40, minAccuracy: 95 },
  { grade: "B", minNetWpm: 30, minAccuracy: 92 },
  { grade: "C", minNetWpm: 20, minAccuracy: 88 },
  { grade: "D", minNetWpm: 10, minAccuracy: 80 },
];

export function gradeFor(netWpm: number, accuracy: number, rules: GradeRule[] = DEFAULT_GRADE_RULES): string {
  for (const r of rules) if (netWpm >= r.minNetWpm && accuracy >= r.minAccuracy) return r.grade;
  return "F";
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
