import { z } from "zod";
import { route } from "@/lib/server/http";
import { getSettings, saveSettings } from "@/lib/server/settings";
import { layoutSchema } from "@/lib/server/validation";

export const GET = route({ roles: ["admin"] }, async () => ({ settings: await getSettings() }));

const logo = z
  .string()
  .max(400_000, "Logo is too large (max ~300 KB)")
  .refine((v) => v === "" || /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v), "Logo must be a PNG, JPEG, WEBP or SVG image");

const body = z
  .object({
    app_name: z.string().trim().min(1).max(60),
    institute_name: z.string().trim().min(1).max(150),
    institute_address: z.string().trim().max(300),
    institute_logo: logo,
    certificate_title: z.string().trim().min(1).max(120),
    certificate_signatory: z.string().trim().max(80),
    certificate_signatory_title: z.string().trim().max(80),
    certificate_min_wpm: z.number().min(0).max(200),
    certificate_min_accuracy: z.number().min(0).max(100),
    certificate_min_duration: z.number().int().min(15).max(7200),
    test_durations: z.array(z.number().int().min(15).max(7200)).min(1).max(12),
    allow_custom_duration: z.boolean(),
    default_layout: layoutSchema,
    default_daily_goal: z.number().int().min(5).max(240),
    leaderboard_enabled: z.boolean(),
    leaderboard_min_accuracy: z.number().min(0).max(100),
    grade_rules: z.array(z.object({ grade: z.string().trim().min(1).max(3), minNetWpm: z.number().min(0).max(300), minAccuracy: z.number().min(0).max(100) })).min(1).max(10),
    sound_default: z.boolean(),
    block_paste: z.boolean(),
    utc_offset: z.string().regex(/^[+-](0\d|1[0-4]):[0-5]\d$/, "Use a UTC offset like +05:30"),
    allow_student_signup: z.boolean(),
    signup_certificate_note: z.string().trim().max(300),
  })
  .partial();

export const PUT = route({ roles: ["admin"], body }, async ({ body }) => {
  if (body.grade_rules) body.grade_rules = [...body.grade_rules].sort((a, b) => b.minNetWpm - a.minNetWpm);
  if (body.test_durations) body.test_durations = [...new Set(body.test_durations)].sort((a, b) => a - b);
  await saveSettings(body);
  return { settings: await getSettings() };
});
