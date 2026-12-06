import { route } from "@/lib/server/http";
import { queryOne } from "@/lib/server/db";
import { getSettings, publicSettings } from "@/lib/server/settings";

export const GET = route({}, async ({ user }) => {
  const settings = publicSettings(await getSettings());
  const student = user.studentId
    ? await queryOne("SELECT daily_goal_minutes, target_wpm, target_accuracy, preferred_layout, batch, roll_no FROM students WHERE id = ?", [user.studentId])
    : null;
  return { user, student, settings };
});
