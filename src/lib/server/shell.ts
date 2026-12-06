import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type Role } from "./auth";
import { query, queryOne } from "./db";
import { getSettings, publicSettings } from "./settings";

/** Loads everything the AppShell needs; redirects when not allowed. */
export async function loadShell(roles: Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect(user.role === "admin" ? "/admin" : user.role === "teacher" ? "/teacher" : "/dashboard");
  const settings = publicSettings(await getSettings());
  const student = user.studentId
    ? await queryOne<{ daily_goal_minutes: number; target_wpm: number; target_accuracy: number; preferred_layout: string; batch: string | null; roll_no: string | null }>(
        "SELECT daily_goal_minutes, target_wpm, target_accuracy, preferred_layout, batch, roll_no FROM students WHERE id = ?",
        [user.studentId],
      )
    : null;
  const layouts = await query<{ code: string; name: string; language: string }>("SELECT code, name, language FROM keyboard_layouts WHERE is_enabled = 1 ORDER BY sort_order");
  return { user, settings, student, layouts };
}
