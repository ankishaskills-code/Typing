/* Seeds reference data (layouts, settings, achievements, lessons, passages, tests) and the first admin.
   Idempotent: existing rows are left untouched. */
import "dotenv/config";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import { LESSONS, PASSAGES, TESTS } from "./seed-data";
import { ACHIEVEMENTS } from "../src/lib/server/achievements-data";
import { LAYOUTS, LAYOUT_CODES } from "../src/typing/layouts";
import { krutiCanonical } from "../src/typing/hindi/krutidev";
import { phoneticDecode, phoneticEncode } from "../src/typing/hindi/phonetic";
import { inscriptDecode, inscriptEncode } from "../src/typing/hindi/inscript";

function validateHindi(text: string, layout: string, where: string) {
  const t = text.normalize("NFC");
  const words = t.split(/\s+/);
  for (const w of words) {
    const clean = w.replace(/[।,.?!;:]/g, "");
    if (!clean) continue;
    let ok = true;
    if (layout === "hi-inscript") ok = inscriptDecode(inscriptEncode(clean)) === clean;
    else if (layout === "hi-phonetic") ok = phoneticDecode(phoneticEncode(clean)) === clean;
    else ok = krutiCanonical(clean) === clean.replace(/ँ/g, "ं");
    if (!ok) throw new Error(`Untypable word "${w}" for ${layout} in ${where}`);
  }
}

async function main() {
  const db = await mysql.createConnection({
    // DB_SOCKET (e.g. /var/run/mysqld/mysqld.sock) is preferred when set: MySQL 8 accounts using
    // caching_sha2_password need a secure transport, and a local socket counts as one.
    ...(process.env.DB_SOCKET
      ? { socketPath: process.env.DB_SOCKET }
      : { host: process.env.DB_HOST ?? "127.0.0.1", port: Number(process.env.DB_PORT ?? 3306) }),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: "utf8mb4",
  });
  await db.query("SET time_zone = '+00:00'");

  // keyboard layouts (only English QWERTY, InScript and Kruti Dev are on for a new installation;
  // an existing installation keeps whatever the admin chose)
  const OFF_BY_DEFAULT = new Set(["hi-remington", "hi-phonetic", "en-dvorak", "en-colemak"]);
  for (const [i, code] of LAYOUT_CODES.entries()) {
    const l = LAYOUTS[code];
    await db.query(
      `INSERT INTO keyboard_layouts (code, name, language, input_method, description, is_enabled, sort_order) VALUES (?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), language = VALUES(language), input_method = VALUES(input_method), description = VALUES(description)`,
      [code, l.name, l.language, l.inputMethod, l.description, OFF_BY_DEFAULT.has(code) ? 0 : 1, i],
    );
  }

  for (const a of ACHIEVEMENTS) {
    await db.query(
      `INSERT INTO achievements (code, name, description, icon, criteria_type, criteria_value) VALUES (?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), icon = VALUES(icon), criteria_type = VALUES(criteria_type), criteria_value = VALUES(criteria_value)`,
      [a.code, a.name, a.description, a.icon, a.criteria_type, a.criteria_value],
    );
  }

  // first admin
  const adminUser = process.env.SEED_ADMIN_USERNAME ?? "admin";
  const adminPass = process.env.SEED_ADMIN_PASSWORD;
  const [existing] = await db.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  let adminId: number;
  if ((existing as { id: number }[]).length === 0) {
    if (!adminPass || adminPass.length < 8) throw new Error("Set SEED_ADMIN_PASSWORD (min 8 characters) to create the first admin");
    const [r] = await db.query("INSERT INTO users (name, username, email, password_hash, role) VALUES (?,?,?,?, 'admin')", [
      "Administrator", adminUser, null, await bcrypt.hash(adminPass, 12),
    ]);
    adminId = (r as mysql.ResultSetHeader).insertId;
    console.log(`Created admin account "${adminUser}"`);
  } else adminId = (existing as { id: number }[])[0].id;

  // lessons
  let order = 0;
  let newLessons = 0;
  for (const l of LESSONS) {
    order++;
    if (l.layout.startsWith("hi-")) l.exercises.forEach((e, i) => validateHindi(e, l.layout, `${l.slug} #${i + 1}`));
    const [rows] = await db.query("SELECT id FROM lessons WHERE slug = ?", [l.slug]);
    if ((rows as unknown[]).length) continue;
    const [r] = await db.query(
      `INSERT INTO lessons (slug, title, level, layout, sort_order, instructions, focus_keys, min_accuracy, min_wpm, stop_on_error, auto_indent, is_active, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [l.slug, l.title, l.level, l.layout, order, l.instructions, l.focus_keys ?? null, l.min_accuracy ?? 90, l.min_wpm ?? 0, l.stop_on_error ? 1 : 0, l.auto_indent ? 1 : 0, OFF_BY_DEFAULT.has(l.layout) ? 0 : 1, adminId],
    );
    const lessonId = (r as mysql.ResultSetHeader).insertId;
    for (const [i, content] of l.exercises.entries()) {
      await db.query("INSERT INTO lesson_contents (lesson_id, sort_order, title, content) VALUES (?,?,?,?)", [lessonId, i, `Exercise ${i + 1}`, content]);
    }
    newLessons++;
  }

  // passages
  let newPassages = 0;
  const passageIds: Record<string, number> = {};
  for (const p of PASSAGES) {
    if (p.language === "hi") for (const lay of ["hi-inscript", "hi-remington", "hi-phonetic"]) validateHindi(p.content, lay, p.title);
    const [rows] = await db.query("SELECT id FROM typing_passages WHERE title = ?", [p.title]);
    if ((rows as { id: number }[]).length) {
      passageIds[p.title] = (rows as { id: number }[])[0].id;
      continue;
    }
    const [r] = await db.query(
      "INSERT INTO typing_passages (title, layout, language, difficulty, category, content, word_count, created_by) VALUES (?,?,?,?,?,?,?,?)",
      [p.title, p.layout, p.language, p.difficulty, p.category, p.content, p.content.split(/\s+/).length, adminId],
    );
    passageIds[p.title] = (r as mysql.ResultSetHeader).insertId;
    newPassages++;
  }

  for (const t of TESTS) {
    const [rows] = await db.query("SELECT id FROM typing_tests WHERE title = ?", [t.title]);
    if ((rows as unknown[]).length) continue;
    await db.query("INSERT INTO typing_tests (title, description, layout, duration_seconds, difficulty, allow_backspace, is_active, created_by) VALUES (?,?,?,?,?,?,?,?)", [
      t.title, t.description, t.layout, t.duration_seconds, t.difficulty, t.allow_backspace ? 1 : 0, OFF_BY_DEFAULT.has(t.layout) ? 0 : 1, adminId,
    ]);
  }

  // optional demo accounts (no fabricated results: history is created only by real typing)
  if (process.env.SEED_DEMO_DATA === "true") {
    const pw = await bcrypt.hash("Demo@12345", 12);
    const [t] = await db.query("SELECT id FROM users WHERE username = 'teacher1'");
    let teacherId: number;
    if (!(t as unknown[]).length) {
      const [u] = await db.query("INSERT INTO users (name, username, email, password_hash, role) VALUES ('Priya Sharma', 'teacher1', NULL, ?, 'teacher')", [pw]);
      const [tr] = await db.query("INSERT INTO teachers (user_id, department) VALUES (?, 'Typing Department')", [(u as mysql.ResultSetHeader).insertId]);
      teacherId = (tr as mysql.ResultSetHeader).insertId;
      console.log('Created demo teacher "teacher1" / Demo@12345');
    } else {
      const [tr] = await db.query("SELECT t.id FROM teachers t JOIN users u ON u.id = t.user_id WHERE u.username = 'teacher1'");
      teacherId = (tr as { id: number }[])[0].id;
    }
    const demo = [
      ["Rahul Verma", "student1", "R-101", "Morning Batch", "en-qwerty"],
      ["Anjali Gupta", "student2", "R-102", "Morning Batch", "hi-inscript"],
      ["Mohit Yadav", "student3", "R-103", "Evening Batch", "hi-krutidev"],
    ];
    for (const [name, username, roll, batch, layout] of demo) {
      const [x] = await db.query("SELECT id FROM users WHERE username = ?", [username]);
      if ((x as unknown[]).length) continue;
      const [u] = await db.query("INSERT INTO users (name, username, email, password_hash, role) VALUES (?, ?, NULL, ?, 'student')", [name, username, pw]);
      await db.query("INSERT INTO students (user_id, teacher_id, roll_no, batch, preferred_layout) VALUES (?,?,?,?,?)", [(u as mysql.ResultSetHeader).insertId, teacherId, roll, batch, layout]);
      console.log(`Created demo student "${username}" / Demo@12345`);
    }
  }

  console.log(`Seed complete: ${newLessons} new lessons, ${newPassages} new passages.`);
  await db.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
