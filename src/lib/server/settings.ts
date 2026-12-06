import "server-only";
import { query, execute } from "./db";
import { DEFAULT_GRADE_RULES, type GradeRule } from "@/typing/metrics";

export interface AppSettings {
  app_name: string;
  institute_name: string;
  institute_address: string;
  institute_logo: string; // data URL (png/jpeg/svg), may be empty
  certificate_title: string;
  certificate_signatory: string;
  certificate_signatory_title: string;
  certificate_min_wpm: number;
  certificate_min_accuracy: number;
  certificate_min_duration: number; // seconds
  test_durations: number[]; // seconds
  allow_custom_duration: boolean;
  default_layout: string;
  default_daily_goal: number;
  leaderboard_enabled: boolean;
  leaderboard_min_accuracy: number;
  grade_rules: GradeRule[];
  sound_default: boolean;
  block_paste: boolean;
  utc_offset: string; // institute time zone for daily goals/streaks, e.g. +05:30
  allow_student_signup: boolean; // anyone can create a free student account at /signup
  signup_certificate_note: string; // shown to self-registered students instead of a certificate download
}

export const DEFAULT_SETTINGS: AppSettings = {
  app_name: "TypeMaster Pro",
  institute_name: "TypeMaster Computer Institute",
  institute_address: "",
  institute_logo: "",
  certificate_title: "Certificate of Typing Proficiency",
  certificate_signatory: "Director",
  certificate_signatory_title: "Authorised Signatory",
  certificate_min_wpm: 25,
  certificate_min_accuracy: 90,
  certificate_min_duration: 60,
  test_durations: [60, 120, 180, 300, 600, 900],
  allow_custom_duration: true,
  default_layout: "en-qwerty",
  default_daily_goal: 15,
  leaderboard_enabled: true,
  leaderboard_min_accuracy: 85,
  grade_rules: DEFAULT_GRADE_RULES,
  sound_default: true,
  block_paste: true,
  utc_offset: "+05:30",
  allow_student_signup: true,
  signup_certificate_note: "Certificates are issued by the institute. Contact the institute to collect yours.",
};

let cache: { at: number; value: AppSettings } | null = null;

export async function getSettings(): Promise<AppSettings> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const rows = await query<{ setting_key: string; setting_value: string }>("SELECT setting_key, setting_value FROM application_settings");
  const value: AppSettings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!(r.setting_key in DEFAULT_SETTINGS)) continue;
    try {
      (value as unknown as Record<string, unknown>)[r.setting_key] = JSON.parse(r.setting_value);
    } catch {}
  }
  cache = { at: Date.now(), value };
  return value;
}

export async function saveSettings(patch: Partial<AppSettings>) {
  for (const [k, v] of Object.entries(patch)) {
    if (!(k in DEFAULT_SETTINGS) || v === undefined) continue;
    await execute(
      "INSERT INTO application_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [k, JSON.stringify(v)],
    );
  }
  cache = null;
}

/** Settings safe to expose to any signed-in (or anonymous) client. */
export function publicSettings(s: AppSettings) {
  return {
    app_name: s.app_name,
    institute_name: s.institute_name,
    institute_logo: s.institute_logo,
    institute_address: s.institute_address,
    test_durations: s.test_durations,
    allow_custom_duration: s.allow_custom_duration,
    default_layout: s.default_layout,
    leaderboard_enabled: s.leaderboard_enabled,
    sound_default: s.sound_default,
    block_paste: s.block_paste,
    certificate_min_wpm: s.certificate_min_wpm,
    certificate_min_accuracy: s.certificate_min_accuracy,
    certificate_min_duration: s.certificate_min_duration,
    grade_rules: s.grade_rules,
    utc_offset: s.utc_offset,
    allow_student_signup: s.allow_student_signup,
  };
}
