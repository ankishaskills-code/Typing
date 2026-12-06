import { z } from "zod";
import ExcelJS from "exceljs";
import { route } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { listStudents, studentScope } from "@/lib/server/students";

const q = z.object({
  type: z.enum(["attempts", "students"]),
  format: z.enum(["csv", "xlsx"]).default("csv"),
  batch: z.string().max(80).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

type Row = Record<string, string | number | null>;

/** Neutralise spreadsheet formula injection. */
const safe = (v: unknown): string | number | null => {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return v;
  if (v instanceof Date) return v.toISOString().replace("T", " ").slice(0, 19);
  const s = String(v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
};

function toCsv(cols: [string, string][], rows: Row[]): string {
  const esc = (v: string | number | null) => {
    if (v === null) return "";
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [cols.map((c) => esc(c[1])).join(","), ...rows.map((r) => cols.map((c) => esc(r[c[0]])).join(","))].join("\r\n");
}

export const GET = route({ roles: ["admin", "teacher"], query: q }, async ({ user, query: f }) => {
  let cols: [string, string][];
  let rows: Row[];
  if (f.type === "students") {
    cols = [["name", "Name"], ["username", "Username"], ["roll_no", "Roll No"], ["batch", "Batch"], ["teacher_name", "Teacher"], ["tests", "Tests"],
      ["best_wpm", "Best Net WPM"], ["current_wpm", "Current WPM"], ["avg_accuracy", "Avg Accuracy %"], ["practice_minutes", "Practice Minutes"],
      ["lessons_completed", "Lessons Completed"], ["last_active", "Last Active (UTC)"], ["is_active", "Active"]];
    rows = (await listStudents(user, { batch: f.batch })) as Row[];
  } else {
    const scope = studentScope(user);
    const where = [scope.sql];
    const params: (string | number)[] = [...scope.params];
    if (f.batch) { where.push("s.batch = ?"); params.push(f.batch); }
    if (f.from) { where.push("a.created_at >= ?"); params.push(f.from + " 00:00:00"); }
    if (f.to) { where.push("a.created_at < DATE_ADD(?, INTERVAL 1 DAY)"); params.push(f.to); }
    cols = [["id", "Attempt ID"], ["created_at", "Date (UTC)"], ["student_name", "Student"], ["roll_no", "Roll No"], ["batch", "Batch"], ["title", "Test"],
      ["layout", "Layout"], ["duration_seconds", "Duration (s)"], ["gross_wpm", "Gross WPM"], ["net_wpm", "Net WPM"], ["cpm", "CPM"], ["accuracy", "Accuracy %"],
      ["correct_chars", "Correct Chars"], ["incorrect_chars", "Incorrect Chars"], ["total_errors", "Total Errors"], ["correct_words", "Correct Words"],
      ["incorrect_words", "Incorrect Words"], ["grade", "Grade"]];
    rows = await query<Row>(
      `SELECT a.id, a.created_at, u.name AS student_name, s.roll_no, s.batch, a.title, a.layout, a.duration_seconds, a.gross_wpm, a.net_wpm, a.cpm, a.accuracy,
              a.correct_chars, a.incorrect_chars, a.total_errors, a.correct_words, a.incorrect_words, a.grade
         FROM test_attempts a JOIN students s ON s.id = a.student_id JOIN users u ON u.id = s.user_id
        WHERE ${where.join(" AND ")} ORDER BY a.created_at DESC LIMIT 50000`,
      params,
    );
  }
  const clean = rows.map((r) => Object.fromEntries(cols.map(([k]) => [k, safe(r[k])])) as Row);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `${f.type}-${stamp}.${f.format}`;
  if (f.format === "csv") {
    return new Response(toCsv(cols, clean), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"` },
    });
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(f.type === "students" ? "Students" : "Test Results");
  ws.columns = cols.map(([key, header]) => ({ key, header, width: Math.max(12, header.length + 4) }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  clean.forEach((r) => ws.addRow(r));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${filename}"` },
  });
});
