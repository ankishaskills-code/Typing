import "server-only";
import { z } from "zod";
import { layoutSchema, optionalEmail, optionalText, passwordSchema, usernameSchema } from "./validation";

export const studentBody = z.object({
  name: z.string().trim().min(2).max(120),
  username: usernameSchema,
  email: optionalEmail,
  password: passwordSchema,
  teacher_id: z.number().int().positive().nullable().optional(),
  roll_no: optionalText(40),
  batch: optionalText(80),
  phone: optionalText(30),
  daily_goal_minutes: z.number().int().min(5).max(240).default(15),
  target_wpm: z.number().int().min(5).max(200).default(30),
  target_accuracy: z.number().int().min(50).max(100).default(95),
  preferred_layout: layoutSchema.default("en-qwerty"),
});

export const lessonBody = z.object({
  title: z.string().trim().min(2).max(150),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  layout: layoutSchema,
  instructions: z.string().trim().min(1).max(20000),
  focus_keys: z.string().trim().max(255).optional().nullable(),
  min_accuracy: z.number().int().min(0).max(100).default(90),
  min_wpm: z.number().int().min(0).max(200).default(0),
  stop_on_error: z.boolean().default(false),
  auto_indent: z.boolean().default(false),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().min(0).max(10000).default(100),
  exercises: z.array(z.string().trim().min(1).max(20000)).min(1).max(50),
});

/** encoding: "en" English, "hi" Unicode Hindi (all Hindi layouts), "krutidev" text already in Kruti Dev (ASCII) encoding */
export const passageBody = z
  .object({
    title: z.string().trim().min(2).max(150),
    encoding: z.enum(["en", "hi", "krutidev"]),
    difficulty: z.enum(["easy", "medium", "hard"]),
    category: z.string().trim().min(1).max(60).default("general"),
    content: z.string().trim().min(20, "Passage must be at least 20 characters").max(100000),
    is_active: z.boolean().default(true),
  })
  .refine((b) => b.encoding !== "hi" || /[ऀ-ॿ]/.test(b.content), { message: "Unicode Hindi passage must contain Devanagari text", path: ["content"] })
  .refine((b) => b.encoding !== "krutidev" || !/[ऀ-ॿ]/.test(b.content), { message: "Kruti Dev passages must be pasted in Kruti Dev encoding (not Unicode)", path: ["content"] });

export function passageColumns(b: z.infer<typeof passageBody>) {
  const layout = b.encoding === "en" ? "en-qwerty" : b.encoding === "hi" ? "hi-inscript" : "hi-krutidev";
  const language = b.encoding === "en" ? "en" : "hi";
  return { layout, language, word_count: b.content.split(/\s+/).filter(Boolean).length };
}

export const testBody = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(500).optional().nullable(),
  layout: layoutSchema,
  duration_seconds: z.number().int().min(15).max(7200),
  passage_id: z.number().int().positive().nullable().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).nullable().optional(),
  allow_backspace: z.boolean().default(true),
  is_active: z.boolean().default(true),
});

export const attemptFilters = z.object({
  studentId: z.coerce.number().int().positive().optional(),
  testId: z.coerce.number().int().positive().optional(),
  batch: z.string().max(80).optional(),
  language: z.enum(["en", "hi"]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
