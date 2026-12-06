import "server-only";
import { z } from "zod";
import type { PoolConnection } from "mysql2/promise";
import { execute, query, queryOne, transaction } from "./db";
import { badRequest, HttpError, notFound } from "./http";
import { getLayout, isLayoutCode, LAYOUT_CODES } from "@/typing/layouts";
import { computeStats, gradeFor, type FullStats } from "@/typing/metrics";
import { getSettings } from "./settings";
import { evaluateAchievements } from "./achievements";
import { localDate, localToday } from "./access";

export const sessionSchema = z
  .object({
    activity: z.enum(["lesson", "practice", "game", "test"]),
    layout: z.enum(LAYOUT_CODES as [string, ...string[]]),
    mode: z.string().max(60).optional(),
    lessonId: z.number().int().positive().optional(),
    exerciseIndex: z.number().int().min(0).max(500).optional(),
    testId: z.number().int().positive().optional(),
    title: z.string().max(150).optional(),
    durationSeconds: z.number().int().min(10).max(7200).optional(),
    targetText: z.string().min(1).max(200_000),
    typedKeys: z.string().max(200_000),
    elapsedMs: z.number().int().min(1000).max(4 * 3600 * 1000),
    totalKeystrokes: z.number().int().min(0),
    correctKeystrokes: z.number().int().min(0),
    incorrectKeystrokes: z.number().int().min(0),
    backspaces: z.number().int().min(0),
    keyStats: z
      .array(z.object({ key: z.string().min(1).max(8), hits: z.number().int().min(0).max(100000), errors: z.number().int().min(0).max(100000), latencyMs: z.number().min(0).max(1e9) }))
      .max(400)
      .default([]),
    game: z.object({ name: z.enum(["race", "word-challenge", "falling-words", "time-attack", "accuracy", "daily"]), score: z.number().int().min(0).max(10_000_000), level: z.number().int().min(1).max(1000) }).optional(),
    offlineRecordedAt: z.number().optional(),
  })
  .refine((b) => b.correctKeystrokes + b.incorrectKeystrokes === b.totalKeystrokes, { message: "Keystroke counts do not add up" });

export type SessionInput = z.infer<typeof sessionSchema>;

export interface SessionResult {
  statisticId: number;
  stats: FullStats;
  attemptId?: number;
  grade?: string;
  lesson?: { passed: boolean; completed: boolean; exercisesDone: number; totalExercises: number };
  newAchievements: { code: string; name: string; description: string; icon: string }[];
  completedAssignments: number;
}

const MAX_PLAUSIBLE_WPM = 250;

export async function recordSession(studentId: number, input: SessionInput): Promise<SessionResult> {
  if (!isLayoutCode(input.layout)) throw badRequest("Unknown layout");
  const settings = await getSettings();
  // Recompute everything from the raw data: the client's own numbers are never trusted.
  const prepared = getLayout(input.layout).prepare(input.targetText);
  if (input.typedKeys.length > prepared.keys.length) throw badRequest("Typed text is longer than the passage");
  const stats = computeStats(prepared.keys, input.typedKeys, input, input.elapsedMs);
  if (stats.grossWpm > MAX_PLAUSIBLE_WPM) throw new HttpError(422, "Result rejected: speed is not humanly plausible");
  if (input.totalKeystrokes < stats.correctChars * 0.5) throw new HttpError(422, "Result rejected: keystroke data is inconsistent");

  return transaction(async (conn) => {
    let lessonInfo: SessionResult["lesson"];
    let lesson: { id: number; min_accuracy: number; min_wpm: number; total: number } | null = null;
    if (input.activity === "lesson") {
      if (!input.lessonId) throw badRequest("lessonId is required");
      lesson = await queryOne(
        `SELECT l.id, l.min_accuracy, l.min_wpm, (SELECT COUNT(*) FROM lesson_contents c WHERE c.lesson_id = l.id) AS total
           FROM lessons l WHERE l.id = ? AND l.is_active = 1`,
        [input.lessonId],
        conn,
      );
      if (!lesson) throw notFound("Lesson not found");
    }
    const createdAt = input.offlineRecordedAt && input.offlineRecordedAt < Date.now() && input.offlineRecordedAt > Date.now() - 30 * 86400000 ? new Date(input.offlineRecordedAt) : new Date();

    const ins = await execute(
      `INSERT INTO typing_statistics (student_id, activity, mode, layout, lesson_id, duration_ms, total_keystrokes, correct_keystrokes,
          incorrect_keystrokes, backspaces, typed_chars, correct_chars, gross_wpm, net_wpm, cpm, accuracy, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [studentId, input.activity, input.mode ?? input.game?.name ?? null, input.layout, lesson?.id ?? null, stats.elapsedMs, stats.totalKeystrokes,
        stats.correctKeystrokes, stats.incorrectKeystrokes, stats.backspaces, stats.typedChars, stats.correctChars, stats.grossWpm, stats.netWpm,
        stats.cpm, stats.accuracy, createdAt],
      conn,
    );
    const statisticId = ins.insertId;

    // per-key performance
    for (const k of input.keyStats) {
      if (k.hits === 0) continue;
      await execute(
        `INSERT INTO key_performance (student_id, layout, key_char, hits, errors, total_latency_ms) VALUES (?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE hits = hits + VALUES(hits), errors = errors + VALUES(errors), total_latency_ms = total_latency_ms + VALUES(total_latency_ms)`,
        [studentId, input.layout, k.key, k.hits, Math.min(k.errors, k.hits), Math.round(k.latencyMs)],
        conn,
      );
    }

    const result: SessionResult = { statisticId, stats, newAchievements: [], completedAssignments: 0 };

    if (lesson) {
      const passed = stats.accuracy >= lesson.min_accuracy && stats.netWpm >= lesson.min_wpm;
      const idx = input.exerciseIndex ?? 0;
      await execute(
        `INSERT INTO student_progress (student_id, lesson_id, status, exercises_done, best_wpm, best_accuracy, attempts)
         VALUES (?, ?, 'in_progress', ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE attempts = attempts + 1, best_wpm = GREATEST(best_wpm, VALUES(best_wpm)),
           best_accuracy = GREATEST(best_accuracy, VALUES(best_accuracy)), exercises_done = GREATEST(exercises_done, VALUES(exercises_done))`,
        [studentId, lesson.id, passed ? idx + 1 : 0, stats.netWpm, stats.accuracy],
        conn,
      );
      const prog = await queryOne<{ exercises_done: number; status: string }>("SELECT exercises_done, status FROM student_progress WHERE student_id = ? AND lesson_id = ?", [studentId, lesson.id], conn);
      let completed = prog?.status === "completed";
      if (!completed && prog && prog.exercises_done >= lesson.total) {
        await execute("UPDATE student_progress SET status = 'completed', completed_at = UTC_TIMESTAMP() WHERE student_id = ? AND lesson_id = ?", [studentId, lesson.id], conn);
        completed = true;
      }
      lessonInfo = { passed, completed, exercisesDone: prog?.exercises_done ?? 0, totalExercises: lesson.total };
      result.lesson = lessonInfo;
    }

    if (input.activity === "test") {
      let title = input.title ?? "Typing Test";
      let duration = input.durationSeconds ?? Math.round(stats.elapsedMs / 1000);
      if (input.testId) {
        const t = await queryOne<{ title: string; duration_seconds: number }>("SELECT title, duration_seconds FROM typing_tests WHERE id = ?", [input.testId], conn);
        if (!t) throw notFound("Test not found");
        title = t.title;
        duration = t.duration_seconds;
      }
      if (stats.elapsedMs > duration * 1000 + 5000) throw badRequest("Elapsed time exceeds the test duration");
      const grade = gradeFor(stats.netWpm, stats.accuracy, settings.grade_rules);
      const a = await execute(
        `INSERT INTO test_attempts (student_id, test_id, statistic_id, layout, title, duration_seconds, elapsed_ms, total_keystrokes, correct_keystrokes,
            incorrect_keystrokes, backspaces, typed_chars, correct_chars, incorrect_chars, correct_words, incorrect_words, total_errors,
            gross_wpm, net_wpm, cpm, accuracy, text_accuracy, grade, target_text, typed_text, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [studentId, input.testId ?? null, statisticId, input.layout, title, duration, stats.elapsedMs, stats.totalKeystrokes, stats.correctKeystrokes,
          stats.incorrectKeystrokes, stats.backspaces, stats.typedChars, stats.correctChars, stats.incorrectChars, stats.correctWords,
          stats.incorrectWords, stats.totalErrors, stats.grossWpm, stats.netWpm, stats.cpm, stats.accuracy, stats.textAccuracy, grade,
          prepared.text.slice(0, Math.max(input.typedKeys.length * 4, 2000)), input.typedKeys, createdAt],
        conn,
      );
      result.attemptId = a.insertId;
      result.grade = grade;
    }

    if (input.activity === "game" && input.game) {
      await execute(
        `INSERT INTO game_scores (student_id, game, score, level, wpm, accuracy, play_date) VALUES (?,?,?,?,?,?, ${localToday(settings.utc_offset)})`,
        [studentId, input.game.name, input.game.score, input.game.level, stats.netWpm, stats.accuracy],
        conn,
      );
    }

    result.completedAssignments = await updateAssignments(studentId, settings.utc_offset, conn);
    result.newAchievements = await evaluateAchievements(studentId, settings.utc_offset, conn);
    return result;
  });
}

/** Mark pending assignments as completed when their condition is now met. */
export async function updateAssignments(studentId: number, offset: string, conn?: PoolConnection): Promise<number> {
  const pending = await query<{ id: number; type: string; lesson_id: number | null; test_id: number | null; target_wpm: number | null; target_accuracy: number | null; target_minutes: number | null; created_at: Date }>(
    "SELECT id, type, lesson_id, test_id, target_wpm, target_accuracy, target_minutes, created_at FROM assignments WHERE student_id = ? AND status = 'pending'",
    [studentId],
    conn,
  );
  let n = 0;
  for (const a of pending) {
    let done = false;
    if (a.type === "lesson" && a.lesson_id) {
      done = !!(await queryOne("SELECT 1 FROM student_progress WHERE student_id = ? AND lesson_id = ? AND status = 'completed'", [studentId, a.lesson_id], conn));
    } else if (a.type === "test" && a.test_id) {
      const best = await queryOne<{ ok: number }>(
        `SELECT COUNT(*) AS ok FROM test_attempts WHERE student_id = ? AND test_id = ? AND created_at >= ?
           AND net_wpm >= ? AND accuracy >= ?`,
        [studentId, a.test_id, a.created_at, a.target_wpm ?? 0, a.target_accuracy ?? 0],
        conn,
      );
      done = (best?.ok ?? 0) > 0;
    } else if (a.type === "practice_target") {
      const today = await queryOne<{ minutes: number; best: number }>(
        `SELECT COALESCE(SUM(duration_ms), 0) / 60000 AS minutes,
                COALESCE(MAX(CASE WHEN accuracy >= ? THEN net_wpm END), 0) AS best
           FROM typing_statistics WHERE student_id = ? AND ${localDate("created_at", offset)} = ${localToday(offset)}`,
        [a.target_accuracy ?? 0, studentId],
        conn,
      );
      done = (today?.minutes ?? 0) >= (a.target_minutes ?? 0) && (today?.best ?? 0) >= (a.target_wpm ?? 0);
    }
    if (done) {
      await execute("UPDATE assignments SET status = 'completed', completed_at = UTC_TIMESTAMP() WHERE id = ?", [a.id], conn);
      n++;
    }
  }
  return n;
}
