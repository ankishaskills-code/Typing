import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";

export const GET = route({ roles: "public" }, async () => {
  const rows = await query("SELECT code, name, language, input_method, description, is_enabled FROM keyboard_layouts WHERE is_enabled = 1 ORDER BY sort_order");
  return { layouts: rows };
});
