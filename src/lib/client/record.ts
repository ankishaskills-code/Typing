"use client";
import type { SessionFinish } from "@/components/typing/TypingSession";
import { submitSession } from "./offline-queue";

export interface RecordExtra {
  activity: "lesson" | "practice" | "game" | "test";
  mode?: string;
  lessonId?: number;
  exerciseIndex?: number;
  testId?: number;
  title?: string;
  durationSeconds?: number;
  game?: { name: string; score: number; level: number };
}

export interface RecordResponse {
  statisticId: number;
  stats: SessionFinish["stats"];
  attemptId?: number;
  grade?: string;
  lesson?: { passed: boolean; completed: boolean; exercisesDone: number; totalExercises: number };
  newAchievements: { code: string; name: string; description: string; icon: string }[];
  completedAssignments: number;
}

/** Send a finished session to the server (queued for later if offline). */
export async function recordSession(r: SessionFinish, extra: RecordExtra) {
  const s = r.stats;
  if (s.elapsedMs < 1000 || s.totalKeystrokes === 0) return { ok: false as const, skipped: true as const };
  return submitSession<RecordResponse>({
    ...extra,
    layout: r.prepared.layout,
    targetText: r.prepared.text,
    typedKeys: r.engine.typed,
    elapsedMs: Math.round(s.elapsedMs),
    totalKeystrokes: s.totalKeystrokes,
    correctKeystrokes: s.correctKeystrokes,
    incorrectKeystrokes: s.incorrectKeystrokes,
    backspaces: s.backspaces,
    keyStats: r.engine.keyStatsArray().slice(0, 400).map((k) => ({ ...k, latencyMs: Math.round(k.latencyMs) })),
  });
}
