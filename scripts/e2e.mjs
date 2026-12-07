#!/usr/bin/env node
/**
 * End-to-end QA against a running server (default http://localhost:3000) seeded with demo data
 * (SEED_DEMO_DATA=true). Usage:  BASE_URL=http://localhost:3000 npm run test:e2e
 * Covers the QA checklist: physical keys & highlighting, simultaneous keys, finger guidance, metrics, backspace,
 * timer, saved progress, permissions, PDFs, Hindi layouts, games and responsive layout.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

// Playwright is resolved like require() so a globally installed copy works too (npm i -D playwright otherwise).
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR ?? "e2e-shots";
const STUDENT = { u: "student1", p: process.env.DEMO_PASSWORD ?? "Demo@12345" };
const TEACHER = { u: "teacher1", p: process.env.DEMO_PASSWORD ?? "Demo@12345" };
const ADMIN = { u: process.env.SEED_ADMIN_USERNAME ?? "admin", p: process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345" };
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;

fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
let passed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}${detail ? ` — ${detail}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false });

const browser = await chromium.launch();

async function login(cred, viewport = { width: 1440, height: 1000 }) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.goto(`${BASE}/login`);
  await page.fill("#id", cred.u);
  await page.fill("#pw", cred.p);
  await page.click('button:has-text("Sign in")');
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  return { ctx, page, errors };
}

const api = (page, url, init = {}) =>
  page.evaluate(async ([url, init]) => {
    const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json" }, body: init.body ? JSON.stringify(init.body) : undefined });
    let data = null;
    try { data = await r.json(); } catch {}
    return { status: r.status, data };
  }, [url, init]);

/** Type by following the on-screen guidance: press whatever key the virtual keyboard highlights. */
async function typeByGuide(page, maxKeys, delay = 110) {
  let n = 0;
  for (; n < maxKeys; n++) {
    const t = await page.$$eval("[data-target=true]", (els) => els.map((e) => e.dataset.code));
    if (!t.length) break;
    const main = t.find((c) => !c.startsWith("Shift"));
    if (!main) break;
    const shift = t.some((c) => c.startsWith("Shift"));
    await page.keyboard.press(shift ? `Shift+${main}` : main);
    await page.waitForTimeout(delay);
  }
  return n;
}

const areaText = (page) => page.$eval("[data-testid=typing-area]", (el) => el.textContent.replace(/↵/g, "\n"));
const run = (name) => !ONLY || ONLY.has(name);

try {
  /* ------------------------------------------------------------- permissions */
  if (run("perm")) {
    console.log("Permissions");
    const anon = await browser.newPage();
    await anon.goto(`${BASE}/dashboard`);
    check("anonymous user is sent to login", anon.url().includes("/login"));
    const r = await anon.request.get(`${BASE}/api/admin/students`);
    check("anonymous API call is rejected (401)", r.status() === 401, String(r.status()));
    await anon.close();

    const s = await login(STUDENT);
    check("student lands on dashboard", s.page.url().endsWith("/dashboard"));
    await s.page.goto(`${BASE}/admin`);
    check("student cannot open admin panel", !s.page.url().includes("/admin"), s.page.url());
    check("student API to admin is forbidden (403)", (await api(s.page, "/api/admin/students")).status === 403);
    check("student cannot read another student's dashboard", (await api(s.page, "/api/dashboard?studentId=2")).data?.profile?.student_id === 1);
    const me = await api(s.page, "/api/auth/me");
    check("password hash never exposed", !JSON.stringify(me.data).includes("password"));
    await s.ctx.close();

    const a = await login(ADMIN);
    const stamp = Date.now().toString(36);
    const t2 = await api(a.page, "/api/admin/teachers", { method: "POST", body: { name: "QA Teacher", username: `qa_t_${stamp}`, password: "QaTeach123", email: "" } });
    const s2 = await api(a.page, "/api/admin/students", { method: "POST", body: { name: "QA Student", username: `qa_s_${stamp}`, password: "QaStud1234", teacher_id: t2.data?.id } });
    check("admin creates teacher and student", t2.status === 200 && s2.status === 200);
    const dup = await api(a.page, "/api/admin/students", { method: "POST", body: { name: "Dup", username: `qa_s_${stamp}`, password: "QaStud1234" } });
    check("duplicate username rejected (409)", dup.status === 409, String(dup.status));
    const bad = await api(a.page, "/api/admin/students", { method: "POST", body: { name: "X", username: "a", password: "1" } });
    check("invalid input rejected (400)", bad.status === 400, String(bad.status));
    await a.ctx.close();

    const t = await login(TEACHER);
    check("teacher lands on teacher dashboard", t.page.url().endsWith("/teacher"));
    check("teacher cannot view another teacher's student", (await api(t.page, `/api/dashboard?studentId=${s2.data?.id}`)).status === 403);
    check("teacher cannot use admin APIs", (await api(t.page, "/api/admin/settings")).status === 403);
    await t.page.goto(`${BASE}/admin/settings`);
    check("teacher redirected away from admin pages", !t.page.url().includes("/admin"));
    await t.ctx.close();

    const a2 = await login(ADMIN);
    await api(a2.page, `/api/admin/students/${s2.data?.id}`, { method: "DELETE" });
    await api(a2.page, `/api/admin/teachers/${t2.data?.id}`, { method: "DELETE" });
    await a2.ctx.close();
  }

  /* ------------------------------------------------- keyboard + metrics (practice) */
  if (run("keys")) {
    console.log("Keyboard, highlighting and metrics");
    const { ctx, page, errors } = await login(STUDENT);
    await page.goto(`${BASE}/practice`);
    await page.click("[data-testid=start-practice]");
    await page.waitForSelector("[data-testid=typing-area]");
    await page.keyboard.down("ShiftLeft");
    await page.keyboard.down("ControlRight");
    await page.keyboard.down("AltLeft");
    const held = await page.$$eval("[data-pressed=true]", (els) => els.map((e) => e.dataset.code).sort());
    check("simultaneous keys highlighted separately (L-Shift, R-Ctrl, L-Alt)", JSON.stringify(held) === JSON.stringify(["AltLeft", "ControlRight", "ShiftLeft"]), held.join(","));
    await page.keyboard.up("ControlRight");
    await page.keyboard.up("AltLeft");
    await page.keyboard.up("ShiftLeft");
    const after = await page.$$eval("[data-pressed=true]", (els) => els.length);
    check("keys released on keyup", after === 0);
    await page.keyboard.down("ShiftRight");
    await page.keyboard.down("AltRight");
    const right = await page.$$eval("[data-pressed=true]", (els) => els.map((e) => e.dataset.code).sort());
    check("right-hand modifiers detected by physical code", JSON.stringify(right) === JSON.stringify(["AltRight", "ShiftRight"]), right.join(","));
    await page.keyboard.up("AltRight");
    await page.keyboard.up("ShiftRight");
    const target = await page.$$eval("[data-target=true]", (els) => els.map((e) => e.dataset.code));
    check("next key is highlighted on the keyboard", target.length >= 1, target.join(","));
    check("finger guide visible", (await page.$$("svg[aria-label*='finger' i], svg[role=img]")).length > 0);

    const text = await areaText(page);
    const first = text[0];
    // wrong key, then backspace, then the text with one uncorrected error at position 20
    await page.keyboard.type(first === "x" ? "z" : "x");
    await page.keyboard.press("Backspace");
    await page.keyboard.type(text.slice(0, 20), { delay: 90 });
    await page.keyboard.type(text[20] === "q" ? "w" : "q");
    await page.keyboard.type(text.slice(21), { delay: 85 });
    await page.waitForSelector("[data-testid=result-panel]", { timeout: 60000 });
    const res = await page.$$eval("[data-result]", (els) => Object.fromEntries(els.map((e) => [e.dataset.result, e.textContent])));
    const acc = parseFloat(res.accuracy);
    const expectAcc = ((text.length - 1) / (text.length + 1)) * 100; // 2 wrong keystrokes out of text.length + 1 character keystrokes
    check("accuracy counts corrected and uncorrected errors", Math.abs(acc - expectAcc) < 0.06, `${acc}% vs expected ${expectAcc.toFixed(2)}%`);
    const gross = parseFloat(res["gross-wpm"]);
    const net = parseFloat(res["net-wpm"]);
    check("net WPM below gross WPM with an uncorrected error", net < gross, `${net} < ${gross}`);
    await page.waitForTimeout(1500);
    const dash = await api(page, "/api/dashboard");
    check("practice session saved to database", dash.data?.recentSessions?.[0]?.activity === "practice");
    await shot(page, "practice-result");
    check("no browser errors on practice page", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  /* --------------------------------------------------------- lesson progress */
  if (run("lesson")) {
    console.log("Lessons (English + Hindi InScript + Kruti Dev)");
    const { ctx, page, errors } = await login(STUDENT);
    for (const [title, maxKeys] of [["Lesson 2:", 400], ["Mangal InScript: Home Row", 400], ["Kruti Dev: Home Row", 400]]) {
      await page.goto(`${BASE}/lessons`);
      const lessons = (await api(page, "/api/lessons")).data.lessons;
      const l = lessons.find((x) => x.title.startsWith(title));
      await page.goto(`${BASE}/lessons/${l.id}`);
      await page.click("[data-testid=start-lesson]");
      await page.waitForSelector("[data-testid=typing-area]");
      const n = await typeByGuide(page, maxKeys, 95);
      await page.waitForSelector("[data-testid=result-panel]", { timeout: 20000 }).catch(() => {});
      const passedTxt = await page.textContent("body");
      check(`${title} exercise typed by following key guidance (${n} keys) and passed`, /passed/i.test(passedTxt));
      await page.waitForTimeout(800);
      const after = (await api(page, `/api/lessons/${l.id}`)).data.lesson;
      check(`${title} progress saved`, (after.exercises_done ?? 0) >= 1, `exercises_done=${after.exercises_done}`);
      await shot(page, `lesson-${l.layout}`);
    }
    check("no browser errors in lessons", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  /* ------------------------------------------------- timed test, report, PDF, certificate */
  if (run("test")) {
    console.log("Timed test, result report, PDF and certificate (≈65 s)");
    const { ctx, page, errors } = await login(STUDENT);
    await page.goto(`${BASE}/tests/1`);
    await page.click("[data-testid=begin-test]");
    await page.waitForSelector("[data-testid=typing-area]", { timeout: 10000 });
    const text = await areaText(page);
    const t0 = Date.now();
    const typing = page.keyboard.type(text.slice(0, 760), { delay: 95 }).catch(() => {});
    await page.waitForTimeout(20000);
    const left = await page.$eval('[data-stat="Time Left"]', (e) => e.textContent).catch(() => null);
    check("countdown timer running", !!left && left !== "1:00", String(left));
    await page.waitForURL("**/reports/**", { timeout: 75000 });
    const secs = (Date.now() - t0) / 1000;
    await typing;
    check("test ends automatically when time is up", secs >= 59 && secs < 70, `${secs.toFixed(1)} s`);
    await page.waitForSelector("[data-result=grade]");
    const grade = await page.textContent("[data-result=grade]");
    const net = parseFloat(await page.textContent("[data-result=net-wpm]"));
    check("result report shows grade and WPM", !!grade && net > 0, `grade ${grade}, ${net} WPM`);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.click("[data-testid=download-pdf]")]);
    const file = path.join(SHOTS, dl.suggestedFilename());
    await dl.saveAs(file);
    const head = fs.readFileSync(file).subarray(0, 5).toString();
    check("result PDF downloads", head === "%PDF-" && fs.statSync(file).size > 20000, `${dl.suggestedFilename()} ${fs.statSync(file).size} bytes`);
    if (await page.$("[data-testid=certificate]")) {
      const [cd] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.click("[data-testid=certificate]")]);
      const cf = path.join(SHOTS, cd.suggestedFilename());
      await cd.saveAs(cf);
      check("certificate PDF issued and downloaded", fs.readFileSync(cf).subarray(0, 5).toString() === "%PDF-", cd.suggestedFilename());
      const no = cd.suggestedFilename().replace(/^certificate-|\.pdf$/g, "");
      const v = await browser.newPage();
      await v.goto(`${BASE}/verify/${no}`);
      await v.waitForSelector("[data-testid=verify-status]");
      check("public certificate verification works", /Valid/.test(await v.textContent("[data-testid=verify-status]")));
      await v.close();
    } else check("certificate offered for a qualifying result", net < 25, `net ${net} below the 25 WPM rule`);
    await shot(page, "test-report");
    check("no browser errors in test flow", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  /* ------------------------------------------- public sign-up and certificate requests */
  if (run("signup")) {
    console.log("Public sign-up and admin-issued certificates (≈65 s)");
    const stamp = Date.now().toString(36);
    // a fresh "network" per run so the per-IP sign-up limit never trips on repeated local runs
    const ip = `10.${(Date.now() >> 16) & 255}.${(Date.now() >> 8) & 255}.${Date.now() & 255}`;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true, extraHTTPHeaders: { "x-forwarded-for": ip } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
    await page.goto(`${BASE}/login`);
    await page.click("[data-testid=signup-link]");
    await page.waitForURL("**/signup");
    check("login page links to free sign-up", page.url().endsWith("/signup"));
    const name = `Self Learner ${stamp}`;
    await page.fill("#su-name", name);
    await page.fill("#su-user", `self_${stamp}`);
    await page.fill("#su-phone", "9876500000");
    await page.fill("#su-pw", "SelfLearn123");
    await page.fill("#su-pw2", "SelfLearn123");
    await page.click('button:has-text("Create account")');
    await page.waitForURL("**/dashboard", { timeout: 30000 });
    check("sign-up creates the account and opens the dashboard", page.url().endsWith("/dashboard"));
    await page.goto(`${BASE}/signup`);
    check("signed-in user is sent away from /signup", page.url().endsWith("/dashboard"), page.url());
    await Promise.all([page.waitForEvent("load"), page.selectOption("[data-testid=header-language]", "hi-krutidev")]);
    await page.goto(`${BASE}/practice`);
    check("language can be changed after sign-up from the header (saved)", (await page.inputValue("[data-testid=header-language]")) === "hi-krutidev" && (await page.inputValue("#layout")) === "hi-krutidev");
    await Promise.all([page.waitForEvent("load"), page.selectOption("[data-testid=header-language]", "en-qwerty")]);
    const dup = await api(page, "/api/auth/signup", { method: "POST", body: { name: "Dup", username: `self_${stamp}`, password: "SelfLearn123" } });
    check("duplicate username is rejected", dup.status === 409, String(dup.status));
    const bot = await api(page, "/api/auth/signup", { method: "POST", body: { name: "Bot", username: `bot_${stamp}`, password: "SelfLearn123", website: "http://spam" } });
    check("honeypot blocks bots", bot.status === 400, String(bot.status));

    await page.goto(`${BASE}/tests/1`);
    await page.click("[data-testid=begin-test]");
    await page.waitForSelector("[data-testid=typing-area]", { timeout: 10000 });
    const text = await areaText(page);
    const typing = page.keyboard.type(text.slice(0, 760), { delay: 95 }).catch(() => {});
    await page.waitForURL("**/reports/**", { timeout: 75000 });
    await typing;
    await page.waitForSelector("[data-result=grade]");
    const attemptId = Number(page.url().match(/reports\/(\d+)/)[1]);
    const net = parseFloat(await page.textContent("[data-result=net-wpm]"));
    const btn = await page.$("[data-testid=certificate]");
    if (net >= 25 && btn) {
      check("self-registered student is offered a request, not a download", /Request certificate/.test(await btn.textContent()));
      let downloaded = false;
      page.once("download", () => (downloaded = true));
      await btn.click();
      await page.waitForSelector("[data-testid=certificate-status]");
      await page.waitForTimeout(1500);
      check("request does not download a certificate", !downloaded && !(await page.$("[data-testid=certificate]")));
      check("report shows the request is waiting for the institute", /requested/i.test(await page.textContent("[data-testid=certificate-status]")));
      const again = await api(page, "/api/certificates", { method: "POST", body: { attemptId } });
      check("certificate API never gives the student a certificate number", again.data?.status === "pending" && !again.data?.certificateNo, JSON.stringify(again.data));

      const a = await login(ADMIN);
      await a.page.goto(`${BASE}/admin/certificates`);
      await a.page.click("[data-testid=cert-filter-pending]");
      const row = a.page.locator("[data-testid=cert-row]", { hasText: name });
      check("admin sees the request", (await row.count()) === 1);
      const [cd] = await Promise.all([a.page.waitForEvent("download", { timeout: 30000 }), row.locator("[data-testid=cert-approve]").click()]);
      const cf = path.join(SHOTS, cd.suggestedFilename());
      await cd.saveAs(cf);
      check("admin approves and gets the certificate PDF to print", fs.readFileSync(cf).subarray(0, 5).toString() === "%PDF-", cd.suggestedFilename());
      const no = cd.suggestedFilename().replace(/^certificate-|\.pdf$/g, "");
      await shot(a.page, "admin-cert-requests");
      await a.ctx.close();

      await page.reload();
      await page.waitForSelector("[data-testid=certificate-status]");
      check("student sees the certificate as issued, still without a download", /issued/i.test(await page.textContent("[data-testid=certificate-status]")) && !(await page.$("[data-testid=certificate]")));
      const v = await browser.newPage();
      await v.goto(`${BASE}/verify/${no}`);
      await v.waitForSelector("[data-testid=verify-status]");
      check("approved certificate verifies publicly", /Valid/.test(await v.textContent("[data-testid=verify-status]")));
      await v.close();
    } else check("qualifying result for the certificate flow", false, `net ${net} WPM`);
    await shot(page, "signup-report");
    check("no browser errors in sign-up flow", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();

    // the admin can close sign-up
    const a = await login(ADMIN);
    await api(a.page, "/api/admin/settings", { method: "PUT", body: { allow_student_signup: false } });
    const anon = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip } });
    const closed = await anon.request.post(`${BASE}/api/auth/signup`, { data: { name: "Late", username: `late_${stamp}`, password: "SelfLearn123" } });
    check("sign-up can be closed by the admin", closed.status() === 403, String(closed.status()));
    await anon.close();
    await api(a.page, "/api/admin/settings", { method: "PUT", body: { allow_student_signup: true } });
    await a.ctx.close();
  }

  /* ------------------------------------------------------------------- games */
  if (run("games")) {
    console.log("Games");
    {
      // switching language while a game is open must change the on-screen keyboard
      const sw = await login(STUDENT);
      const kLabel = () => sw.page.$eval("[data-code=KeyK]", (e) => e.textContent);
      await sw.page.goto(`${BASE}/games/word-challenge?layout=en-qwerty`);
      await sw.page.click("[data-testid=game-start]");
      await sw.page.waitForSelector("[data-code=KeyK]");
      const en = await kLabel();
      await sw.page.selectOption("#game-layout", "hi-inscript");
      await sw.page.waitForURL("**layout=hi-inscript");
      await sw.page.click("[data-testid=game-start]");
      await sw.page.waitForSelector("[data-code=KeyK]");
      check("game page language switch changes the keyboard (English → InScript)", /क/.test(await kLabel()) && !/क/.test(en), `${en} → ${await kLabel()}`);
      await Promise.all([sw.page.waitForEvent("load"), sw.page.selectOption("[data-testid=header-language]", "hi-krutidev")]);
      check("header language switch on a game page updates the game", sw.page.url().includes("layout=hi-krutidev"), sw.page.url());
      await sw.page.click("[data-testid=game-start]");
      await sw.page.waitForSelector("[data-code=KeyK]");
      check("Kruti Dev keyboard shown after header switch", /ज्ञ/.test(await kLabel()), await kLabel());
      await sw.page.goto(`${BASE}/games`);
      check("games list follows the chosen language", (await sw.page.inputValue("#layout")) === "hi-krutidev");
      await Promise.all([sw.page.waitForEvent("load"), sw.page.selectOption("[data-testid=header-language]", "en-qwerty")]);
      await sw.ctx.close();
    }
    const { ctx, page, errors } = await login(STUDENT);
    await page.goto(`${BASE}/games/accuracy?layout=en-qwerty`);
    await page.click("[data-testid=game-start]");
    await page.waitForSelector("[data-testid=game-board]");
    const n = await typeByGuide(page, 25, 100);
    await page.keyboard.press("Space"); // may submit the word
    for (let i = 0; i < 4; i++) { await page.keyboard.press("Digit5"); await page.waitForTimeout(120); }
    await page.waitForSelector("[data-testid=game-over]", { timeout: 10000 });
    await page.waitForFunction(() => /saved/i.test(document.querySelector("[data-testid=game-over]")?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
    const over = await page.textContent("[data-testid=game-over]");
    check(`accuracy challenge ends after 3 mistakes and saves (${n} keys typed)`, /Score saved/.test(over), over.slice(0, 80));
    await page.goto(`${BASE}/games/falling-words?layout=en-qwerty`);
    await page.click("[data-testid=game-start]");
    await page.waitForTimeout(3500);
    const words = await page.$$eval("[data-testid=game-board] > div.absolute.rounded-lg", (els) => els.length);
    check("falling words spawn and move", words >= 1, `${words} words on the board`);
    {
      const before = await page.$$eval("[data-testid=game-board] > div.absolute.rounded-lg", (els) => els.length);
      const w = await page.$eval("[data-testid=game-board] > div.absolute.rounded-lg", (e) => e.textContent.trim());
      await page.keyboard.type(w, { delay: 50 });
      await page.keyboard.press("Space");
      await page.waitForTimeout(120);
      const blasts = await page.$$eval("[data-testid=word-blast]", (els) => els.length);
      check("a typed falling word blasts and disappears", blasts === 1, `"${w}" (${before} words before)`);
      await page.waitForTimeout(1100);
      check("the blast clears itself", (await page.$$eval("[data-testid=word-blast]", (els) => els.length)) === 0);
    }
    {
      // change the game's language dropdown, start with Enter and type: keys must reach the game
      await page.goto(`${BASE}/games/falling-words?layout=hi-inscript`);
      await page.selectOption("#game-layout", "en-qwerty");
      await page.waitForURL("**layout=en-qwerty");
      await page.focus("#game-layout");
      await page.keyboard.press("Enter");
      await page.waitForSelector("[data-testid=game-board]");
      await page.waitForTimeout(3000);
      const w = await page.$eval("[data-testid=game-board] > div.absolute.rounded-lg", (e) => e.textContent.trim());
      await page.keyboard.type(w, { delay: 50 });
      await page.keyboard.press("Space");
      await page.waitForTimeout(120);
      check("falling words take keys after changing the language dropdown", (await page.$$eval("[data-testid=word-blast]", (els) => els.length)) === 1, `"${w}"`);
    }
    await shot(page, "falling-words");
    const summary = await api(page, "/api/games/summary");
    check("game score stored", summary.data.mine.some((m) => m.game === "accuracy"));
    check("no browser errors in games", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  /* --------------------------------------------------------- staff screens */
  if (run("visitors")) {
    // anonymous browser: footer counter appears, a new browser counts once, reloads add only views
    // (a normal browser name: headless browsers are treated as bots and not counted)
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" });
    const page = await ctx.newPage();
    const read = async () => {
      await page.waitForSelector("[data-testid=visitor-counter]");
      return Number((await page.textContent("[data-testid=visitors-total]")).replace(/\D/g, ""));
    };
    const before = (await (await page.request.get(`${BASE}/api/visit`)).json()).total;
    await page.goto(`${BASE}/login`);
    const first = await read();
    check("visitor counter shown at the bottom of the login page", first >= 1, `total ${first}`);
    check("a new browser is counted as one visitor", first === before + 1, `${before} → ${first}`);
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(`${BASE}/signup`);
    check("the same browser is not counted twice", (await read()) === first);
    await ctx.close();
  }
  if (run("staff")) {
    console.log("Teacher and admin screens");
    const t = await login(TEACHER);
    for (const p of ["/teacher", "/teacher/students", "/teacher/students/1", "/teacher/assignments", "/teacher/reports"]) {
      await t.page.goto(`${BASE}${p}`);
      await t.page.waitForLoadState("networkidle");
      check(`teacher page ${p} renders`, !(await t.page.textContent("body")).includes("Application error"));
    }
    const asg = await api(t.page, "/api/teacher/assignments", { method: "POST", body: { studentIds: [1], type: "practice_target", target_minutes: 1 } });
    check("teacher assigns a practice target", asg.status === 200);
    const xlsx = await t.page.request.get(`${BASE}/api/reports/export?type=attempts&format=xlsx`);
    check("Excel export", xlsx.status() === 200 && (await xlsx.body()).subarray(0, 2).toString() === "PK");
    const csv = await t.page.request.get(`${BASE}/api/reports/export?type=students&format=csv`);
    check("CSV export", csv.status() === 200 && (await csv.text()).includes("Best Net WPM"));
    await t.page.goto(`${BASE}/teacher/students/1`);
    await t.page.waitForSelector("[data-testid=student-pdf]");
    const [dl] = await Promise.all([t.page.waitForEvent("download", { timeout: 30000 }), t.page.click("[data-testid=student-pdf]")]);
    check("student progress PDF", dl.suggestedFilename().endsWith(".pdf"));
    await shot(t.page, "teacher-student");
    check("no browser errors on teacher pages", t.errors.length === 0, t.errors.slice(0, 2).join(" | "));
    await t.ctx.close();

    const a = await login(ADMIN);
    for (const p of ["/admin", "/admin/students", "/admin/teachers", "/admin/lessons", "/admin/lessons/1", "/admin/passages", "/admin/tests", "/admin/reports", "/admin/certificates", "/admin/layouts", "/admin/settings"]) {
      await a.page.goto(`${BASE}${p}`);
      await a.page.waitForLoadState("networkidle");
      check(`admin page ${p} renders`, !(await a.page.textContent("body")).includes("Application error"));
    }
    await shot(a.page, "admin-settings");
    check("no browser errors on admin pages", a.errors.length === 0, a.errors.slice(0, 2).join(" | "));
    await a.ctx.close();
  }

  /* ---------------------------------------------------------------- responsive */
  if (run("responsive")) {
    console.log("Responsive layout");
    {
      // short laptop screens: the whole on-screen keyboard must be visible without scrolling
      const { ctx, page } = await login(STUDENT, { width: 1483, height: 710 });
      for (const url of ["/games/race?layout=hi-inscript", "/games/word-challenge?layout=hi-inscript", "/games/falling-words?layout=en-qwerty", "/practice"]) {
        await page.goto(`${BASE}${url}`);
        const st = await page.$("[data-testid=game-start], [data-testid=start-practice]");
        if (st) await st.click();
        await page.waitForSelector("[style*='--u']");
        await page.waitForTimeout(600);
        const bottom = await page.$eval("[style*='--u']", (e) => Math.round(e.getBoundingClientRect().bottom));
        check(`laptop 1483×710 ${url}: keyboard fully on screen`, bottom <= 710, `bottom ${bottom}px`);
      }
      await ctx.close();
    }
    for (const [name, vp] of [["phone", { width: 390, height: 844 }], ["tablet", { width: 820, height: 1180 }]]) {
      const { ctx, page } = await login(STUDENT, vp);
      for (const p of ["/dashboard", "/practice", "/lessons", "/tests"]) {
        await page.goto(`${BASE}${p}`);
        await page.waitForLoadState("networkidle");
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${name} ${p}: no horizontal overflow`, overflow <= 1, `${overflow}px`);
      }
      await page.goto(`${BASE}/practice`);
      await page.click("[data-testid=start-practice]");
      await page.waitForSelector("[data-testid=typing-area]");
      await shot(page, `responsive-${name}`);
      await ctx.close();
    }
  }
} catch (e) {
  failed++;
  console.error("E2E crashed:", e);
} finally {
  await browser.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
