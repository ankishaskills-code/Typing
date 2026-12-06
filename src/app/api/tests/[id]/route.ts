import { route, idParam, notFound } from "@/lib/server/http";
import { queryOne } from "@/lib/server/db";
import { randomPassageText } from "@/lib/server/passages";

export const GET = route<{ id: string }>({}, async ({ params }) => {
  const id = idParam(params.id);
  const test = await queryOne<{ id: number; title: string; description: string; layout: string; duration_seconds: number; passage_id: number | null; difficulty: string | null; allow_backspace: number }>(
    "SELECT id, title, description, layout, duration_seconds, passage_id, difficulty, allow_backspace FROM typing_tests WHERE id = ? AND is_active = 1",
    [id],
  );
  if (!test) throw notFound("Test not found");
  // enough text that even a very fast typist (~120 WPM) never runs out
  const minChars = Math.min(60000, Math.max(800, test.duration_seconds * 12));
  const passage = await randomPassageText(test.layout, minChars, test.difficulty, test.passage_id);
  return { test, text: passage.text };
});
