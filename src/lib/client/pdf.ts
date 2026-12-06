"use client";
/**
 * PDF generation. Pages are drawn on a high-resolution canvas (so Hindi/Devanagari text
 * is shaped correctly by the browser) and embedded into a jsPDF document.
 */
import { jsPDF } from "jspdf";

const FONT = `"Noto Sans Devanagari", "Segoe UI", Roboto, Arial, sans-serif`;
const SERIF = `Georgia, "Times New Roman", "Noto Sans Devanagari", serif`;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

function page(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, w, h);
  c.textBaseline = "alphabetic";
  return { canvas, c };
}

function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, opts: { size: number; weight?: number | string; color?: string; align?: CanvasTextAlign; font?: string; maxWidth?: number }) {
  c.font = `${opts.weight ?? 400} ${opts.size}px ${opts.font ?? FONT}`;
  c.fillStyle = opts.color ?? "#111827";
  c.textAlign = opts.align ?? "left";
  c.fillText(s, x, y, opts.maxWidth);
}

function wrap(c: CanvasRenderingContext2D, s: string, x: number, y: number, width: number, lineH: number, maxLines: number, opts: { size: number; color?: string }) {
  c.font = `400 ${opts.size}px ${FONT}`;
  c.fillStyle = opts.color ?? "#374151";
  c.textAlign = "left";
  const words = s.split(/\s+/);
  let line = "";
  let n = 0;
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (c.measureText(t).width > width && line) {
      c.fillText(line, x, y + n * lineH);
      n++;
      line = w;
      if (n >= maxLines) return n;
    } else line = t;
  }
  if (line && n < maxLines) {
    c.fillText(line, x, y + n * lineH);
    n++;
  }
  return n;
}

async function header(c: CanvasRenderingContext2D, w: number, inst: { name: string; address?: string; logo?: string }, title: string) {
  c.fillStyle = "#1d35d7";
  c.fillRect(0, 0, w, 10);
  const logo = await loadImage(inst.logo ?? "");
  let x = 80;
  if (logo) {
    const s = 110 / Math.max(logo.width, logo.height);
    c.drawImage(logo, 80, 50, logo.width * s, logo.height * s);
    x = 210;
  }
  text(c, inst.name, x, 100, { size: 40, weight: 700 });
  if (inst.address) text(c, inst.address, x, 140, { size: 22, color: "#6b7280" });
  text(c, title, w - 80, 100, { size: 30, weight: 600, color: "#1d35d7", align: "right" });
  c.fillStyle = "#e5e7eb";
  c.fillRect(80, 185, w - 160, 2);
}

function statGrid(c: CanvasRenderingContext2D, items: [string, string][], x0: number, y0: number, cols: number, cw: number, ch: number) {
  items.forEach(([label, value], i) => {
    const x = x0 + (i % cols) * cw;
    const y = y0 + Math.floor(i / cols) * ch;
    c.fillStyle = i < cols ? "#eef4ff" : "#f8fafc";
    c.beginPath();
    c.roundRect(x, y, cw - 20, ch - 20, 16);
    c.fill();
    text(c, label.toUpperCase(), x + 22, y + 40, { size: 18, weight: 600, color: "#6b7280" });
    text(c, value, x + 22, y + 92, { size: 40, weight: 700 });
  });
}

function save(canvases: HTMLCanvasElement[], filename: string, orientation: "portrait" | "landscape") {
  const pdf = new jsPDF({ orientation, unit: "mm", format: "a4", compress: true });
  const W = orientation === "portrait" ? 210 : 297;
  const H = orientation === "portrait" ? 297 : 210;
  canvases.forEach((cv, i) => {
    if (i) pdf.addPage("a4", orientation);
    pdf.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, H);
  });
  pdf.setProperties({ title: filename.replace(/\.pdf$/, ""), creator: "TypeMaster Pro" });
  pdf.save(filename);
}

const safeName = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "report";

export interface AttemptForPdf {
  id: number; student_name: string; roll_no: string | null; batch: string | null; title: string; layout_name: string; created_at: string;
  duration_seconds: number; elapsed_ms: number; gross_wpm: number; net_wpm: number; cpm: number; accuracy: number; text_accuracy: number;
  correct_chars: number; incorrect_chars: number; total_errors: number; total_keystrokes: number; correct_keystrokes: number; incorrect_keystrokes: number;
  backspaces: number; correct_words: number; incorrect_words: number; grade: string; certificate_no: string | null;
}

export async function downloadResultPdf(a: AttemptForPdf, inst: { name: string; address?: string; logo?: string }) {
  await document.fonts?.ready;
  const W = 1240, H = 1754;
  const { canvas, c } = page(W, H);
  await header(c, W, inst, "Typing Test Result");
  const info: [string, string][] = [
    ["Student Name", a.student_name], ["Roll No / Batch", [a.roll_no, a.batch].filter(Boolean).join(" / ") || "—"],
    ["Test", a.title], ["Keyboard Layout", a.layout_name],
    ["Test Date", new Date(a.created_at).toLocaleString()], ["Test Duration", `${Math.round(a.duration_seconds / 60 * 10) / 10} min (typed ${Math.round(a.elapsed_ms / 1000)} s)`],
  ];
  info.forEach(([l, v], i) => {
    const x = 80 + (i % 2) * 540;
    const y = 250 + Math.floor(i / 2) * 75;
    text(c, l, x, y, { size: 20, color: "#6b7280" });
    text(c, v, x, y + 34, { size: 28, weight: 600, maxWidth: 500 });
  });
  statGrid(c, [["Gross WPM", a.gross_wpm.toFixed(1)], ["Net WPM", a.net_wpm.toFixed(1)], ["CPM", a.cpm.toFixed(0)], ["Accuracy", `${a.accuracy.toFixed(1)}%`]], 80, 500, 4, 270, 150);
  // grade
  c.fillStyle = "#1d35d7";
  c.beginPath();
  c.roundRect(80, 680, W - 160, 130, 20);
  c.fill();
  text(c, "FINAL GRADE", 120, 740, { size: 22, weight: 600, color: "#c7d2fe" });
  text(c, a.grade, 120, 790, { size: 54, weight: 800, color: "#fff" });
  text(c, a.certificate_no ? `Certificate No. ${a.certificate_no}` : "", W - 120, 765, { size: 24, color: "#fff", align: "right" });
  // details table
  const rows: [string, string][] = [
    ["Correct Characters", String(a.correct_chars)], ["Incorrect Characters (uncorrected)", String(a.incorrect_chars)],
    ["Total Errors (all wrong keystrokes)", String(a.total_errors)], ["Total Keystrokes", String(a.total_keystrokes)],
    ["Correct / Incorrect Keystrokes", `${a.correct_keystrokes} / ${a.incorrect_keystrokes}`], ["Backspaces", String(a.backspaces)],
    ["Correct / Incorrect Words", `${a.correct_words} / ${a.incorrect_words}`], ["Final Text Accuracy", `${a.text_accuracy.toFixed(1)}%`],
  ];
  text(c, "Detailed statistics", 80, 880, { size: 28, weight: 700 });
  rows.forEach(([l, v], i) => {
    const y = 930 + i * 58;
    if (i % 2 === 0) {
      c.fillStyle = "#f8fafc";
      c.fillRect(80, y - 38, W - 160, 58);
    }
    text(c, l, 100, y, { size: 24, color: "#374151" });
    text(c, v, W - 100, y, { size: 24, weight: 700, align: "right" });
  });
  wrap(c, "WPM = (characters typed ÷ 5) ÷ minutes. Net WPM subtracts uncorrected errors per minute. Accuracy = correct keystrokes ÷ all keystrokes (including those later corrected). For Hindi layouts each keystroke counts as one character.", 80, 1450, W - 160, 32, 4, { size: 20, color: "#6b7280" });
  text(c, `Result ID #${a.id} · generated ${new Date().toLocaleString()}`, 80, H - 70, { size: 18, color: "#9ca3af" });
  text(c, "Signature", W - 80, H - 120, { size: 20, color: "#6b7280", align: "right" });
  c.fillStyle = "#d1d5db";
  c.fillRect(W - 380, H - 160, 300, 2);
  save([canvas], `result-${safeName(a.student_name)}-${a.id}.pdf`, "portrait");
}

export interface CertificateData {
  certificate_no: string; student_name: string; net_wpm: number; gross_wpm?: number; accuracy: number; grade: string; layout_name: string;
  duration_seconds: number; test_date: string; issued_at: string;
}

export async function downloadCertificatePdf(d: CertificateData, inst: { name: string; address?: string; logo?: string }, tpl: { title: string; signatory: string; signatory_title: string }, verifyUrl: string) {
  await document.fonts?.ready;
  const W = 1754, H = 1240;
  const { canvas, c } = page(W, H);
  // border
  c.fillStyle = "#fbfaf6";
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "#1d35d7";
  c.lineWidth = 14;
  c.strokeRect(40, 40, W - 80, H - 80);
  c.strokeStyle = "#c9a227";
  c.lineWidth = 3;
  c.strokeRect(72, 72, W - 144, H - 144);
  const logo = await loadImage(inst.logo ?? "");
  if (logo) {
    const s = 140 / Math.max(logo.width, logo.height);
    c.drawImage(logo, W / 2 - (logo.width * s) / 2, 110, logo.width * s, logo.height * s);
  }
  const top = logo ? 300 : 210;
  text(c, inst.name, W / 2, top, { size: 46, weight: 700, align: "center", color: "#1e2d89" });
  if (inst.address) text(c, inst.address, W / 2, top + 44, { size: 24, align: "center", color: "#6b7280" });
  text(c, tpl.title, W / 2, top + 140, { size: 64, weight: 700, align: "center", font: SERIF, color: "#111827" });
  text(c, "This is to certify that", W / 2, top + 230, { size: 30, align: "center", color: "#4b5563", font: SERIF });
  text(c, d.student_name, W / 2, top + 320, { size: 72, weight: 700, align: "center", color: "#1d35d7", font: SERIF });
  c.fillStyle = "#c9a227";
  c.fillRect(W / 2 - 380, top + 345, 760, 3);
  const mins = Math.round((d.duration_seconds / 60) * 10) / 10;
  text(c, `has successfully completed a ${mins}-minute ${d.layout_name} typing test`, W / 2, top + 420, { size: 32, align: "center", color: "#374151", font: SERIF });
  text(c, `with a net speed of ${d.net_wpm.toFixed(1)} WPM at ${d.accuracy.toFixed(1)}% accuracy, achieving grade ${d.grade}.`, W / 2, top + 470, { size: 32, align: "center", color: "#374151", font: SERIF });
  const y = H - 220;
  text(c, `Test date: ${new Date(d.test_date).toLocaleDateString()}`, 160, y, { size: 24, color: "#374151" });
  text(c, `Certificate No: ${d.certificate_no}`, 160, y + 40, { size: 24, weight: 600, color: "#111827" });
  text(c, `Verify at: ${verifyUrl}`, 160, y + 80, { size: 20, color: "#6b7280" });
  c.fillStyle = "#374151";
  c.fillRect(W - 560, y + 10, 400, 2);
  text(c, tpl.signatory, W - 360, y + 50, { size: 26, weight: 600, align: "center" });
  text(c, tpl.signatory_title, W - 360, y + 85, { size: 20, align: "center", color: "#6b7280" });
  save([canvas], `certificate-${d.certificate_no}.pdf`, "landscape");
}

export async function downloadStudentReportPdf(
  data: {
    profile: { name: string; username: string; roll_no: string | null; batch: string | null; teacher_name: string | null; target_wpm: number };
    summary: { practiceMinutes: number; sessions: number; lessonsCompleted: number; lessonsTotal: number; currentWpm: number; bestWpm: number; avgAccuracy: number; testsAttempted: number; streak: number; dailyGoal: number };
    history: { date: string; minutes: number; wpm: number | null }[];
    keys: { weak: { label: string; errorRate: number }[]; strong: { label: string; errorRate: number }[] };
    recentAttempts: { title: string; net_wpm: number; accuracy: number; grade: string; created_at: string }[];
    achievements: { name: string; earned_at: string | null }[];
  },
  inst: { name: string; address?: string; logo?: string },
) {
  await document.fonts?.ready;
  const W = 1240, H = 1754;
  const { canvas, c } = page(W, H);
  await header(c, W, inst, "Student Progress Report");
  const p = data.profile;
  text(c, p.name, 80, 260, { size: 40, weight: 700 });
  text(c, [`@${p.username}`, p.roll_no && `Roll ${p.roll_no}`, p.batch, p.teacher_name && `Teacher: ${p.teacher_name}`].filter(Boolean).join("  ·  "), 80, 300, { size: 22, color: "#6b7280" });
  const s = data.summary;
  statGrid(c, [
    ["Current WPM", s.currentWpm.toFixed(1)], ["Best test WPM", s.bestWpm.toFixed(1)], ["Avg accuracy", `${s.avgAccuracy.toFixed(1)}%`], ["Tests", String(s.testsAttempted)],
    ["Practice", `${Math.floor(s.practiceMinutes / 60)}h ${s.practiceMinutes % 60}m`], ["Lessons", `${s.lessonsCompleted}/${s.lessonsTotal}`], ["Streak", `${s.streak} days`], ["Target", `${p.target_wpm} WPM`],
  ], 80, 340, 4, 270, 150);
  // WPM chart (last 30 days) drawn as a simple line
  const cx = 80, cy = 700, cw = W - 160, chH = 260;
  text(c, "Net WPM per practice day (last 30 days)", cx, cy - 20, { size: 24, weight: 700 });
  c.strokeStyle = "#e5e7eb";
  c.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    c.beginPath();
    c.moveTo(cx, cy + (chH * i) / 4);
    c.lineTo(cx + cw, cy + (chH * i) / 4);
    c.stroke();
  }
  const pts = data.history.map((h, i) => ({ i, v: h.wpm })).filter((x) => x.v !== null) as { i: number; v: number }[];
  const max = Math.max(10, ...pts.map((x) => x.v)) * 1.1;
  text(c, String(Math.round(max)), cx - 8, cy + 8, { size: 16, color: "#9ca3af", align: "right" });
  text(c, "0", cx - 8, cy + chH, { size: 16, color: "#9ca3af", align: "right" });
  if (pts.length) {
    c.strokeStyle = "#257de0";
    c.lineWidth = 4;
    c.beginPath();
    pts.forEach((pt, k) => {
      const x = cx + (pt.i / Math.max(1, data.history.length - 1)) * cw;
      const y = cy + chH - (pt.v / max) * chH;
      if (k) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.stroke();
    c.fillStyle = "#257de0";
    pts.forEach((pt) => {
      const x = cx + (pt.i / Math.max(1, data.history.length - 1)) * cw;
      const y = cy + chH - (pt.v / max) * chH;
      c.beginPath();
      c.arc(x, y, 6, 0, Math.PI * 2);
      c.fill();
    });
  } else text(c, "No practice in this period", cx + cw / 2, cy + chH / 2, { size: 22, color: "#9ca3af", align: "center" });
  // keys
  const ky = 1060;
  text(c, "Weakest keys", 80, ky, { size: 24, weight: 700 });
  text(c, data.keys.weak.slice(0, 8).map((k) => `${k.label} (${k.errorRate}%)`).join(",  ") || "Not enough data", 80, ky + 40, { size: 22, color: "#be123c", maxWidth: W - 160 });
  text(c, "Strongest keys", 80, ky + 100, { size: 24, weight: 700 });
  text(c, data.keys.strong.slice(0, 8).map((k) => `${k.label} (${k.errorRate}%)`).join(",  ") || "Not enough data", 80, ky + 140, { size: 22, color: "#047857", maxWidth: W - 160 });
  // recent tests
  const ty = 1290;
  text(c, "Recent tests", 80, ty, { size: 24, weight: 700 });
  data.recentAttempts.slice(0, 6).forEach((a, i) => {
    const y = ty + 45 + i * 44;
    text(c, new Date(a.created_at).toLocaleDateString(), 80, y, { size: 20, color: "#6b7280" });
    text(c, a.title, 260, y, { size: 20, maxWidth: 520 });
    text(c, `${a.net_wpm.toFixed(1)} WPM`, 860, y, { size: 20, weight: 600, align: "right" });
    text(c, `${a.accuracy.toFixed(1)}%`, 1010, y, { size: 20, align: "right" });
    text(c, a.grade, W - 80, y, { size: 20, weight: 700, align: "right" });
  });
  if (!data.recentAttempts.length) text(c, "No tests attempted yet", 80, ty + 45, { size: 20, color: "#9ca3af" });
  const earned = data.achievements.filter((a) => a.earned_at).map((a) => a.name);
  wrap(c, `Achievements (${earned.length}): ${earned.join(", ") || "none yet"}`, 80, 1620, W - 160, 30, 2, { size: 20 });
  text(c, `Generated ${new Date().toLocaleString()}`, 80, H - 50, { size: 18, color: "#9ca3af" });
  save([canvas], `progress-report-${safeName(p.name)}.pdf`, "portrait");
}
