# TypeMaster Pro — Typing Tutor for Institutes

A complete typing tutor with a live virtual keyboard, a structured course, timed tests with official result
reports and certificates, practice modes, games, student dashboards, and teacher and admin panels.
It offers **English (QWERTY)**, **Hindi Mangal (InScript, Unicode)** and **Hindi Kruti Dev 010**.
(Mangal Remington GAIL, Hindi Phonetic, Dvorak and Colemak are built in but switched off; an admin can turn
one back on under Admin → Layouts.)

Stack: Next.js 15 (App Router, React 19, TypeScript), Tailwind CSS 4, MySQL/MariaDB (mysql2), JWT sessions
in httpOnly cookies, bcrypt password hashing, Zod validation on every request, Recharts, jsPDF and ExcelJS.

---

## 1. Setup

Requirements: Node.js 20+ and MySQL 8+ or MariaDB 10.6+. With MySQL 8 accounts using the default `caching_sha2_password`, set `DB_SOCKET` (for example `/var/run/mysqld/mysqld.sock`) so the app connects over the local socket.

```bash
npm install
```

```bash
cp .env.example .env
```

Edit `.env`: set the database credentials and a random `JWT_SECRET` of at least 32 characters:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Create the database and a user, for example in the MySQL shell:

```sql
CREATE DATABASE typing_tutor CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'tutor'@'localhost' IDENTIFIED BY 'change_me';
GRANT ALL ON typing_tutor.* TO 'tutor'@'localhost';
```

Create the tables and seed the course, passages, tests and accounts:

```bash
npm run db:setup
```

Run in development:

```bash
npm run dev
```

Or build and run for production:

```bash
npm run build
```

```bash
npm start
```

Open http://localhost:3000.

### Accounts

| Role | Username | Password |
|---|---|---|
| Admin | `admin` (`SEED_ADMIN_USERNAME`) | `Admin@12345` (`SEED_ADMIN_PASSWORD`) |
| Teacher (demo) | `teacher1` | `Demo@12345` |
| Students (demo) | `student1`, `student2`, `student3` | `Demo@12345` |

Demo accounts are created only when `SEED_DEMO_DATA=true`. They start with **no history**: every statistic in the
software comes from real typing. **Change the admin password after the first login** (Admin → Settings) and set
`SEED_DEMO_DATA=false` for a real deployment. The seed is idempotent and never overwrites changed data.

### Checks

```bash
npm run lint
```

```bash
npm test
```

End-to-end QA in a real browser, run against a server started with demo data (needs Playwright with Chromium,
for example `npm i -D playwright && npx playwright install chromium`):

```bash
BASE_URL=http://localhost:3000 npm run test:e2e
```

The E2E suite covers the QA checklist:
- physical key detection, highlighting and release, simultaneous left and right modifiers
- target-key and finger guidance
- WPM, accuracy and error metrics, and backspace
- the countdown timer and automatic end of tests
- saved progress
- role permissions
- result, certificate and progress PDFs, and CSV/Excel export
- English, InScript and Kruti Dev lessons
- games
- responsive layouts (phone and tablet)

---

## 2. Features

**Students**
- **Dashboard**: daily goal ring and streak, practice time, lessons completed, current speed, best WPM, average accuracy, tests taken, speed/accuracy trend charts, daily history, weak/strong keys with a keyboard heat-map, achievements, teacher assignments.
- **Lessons**: 28 lessons from the home row to programming, business letters and exam speed, in English, Mangal InScript and Kruti Dev. Each has instructions, exercises, pass rules (accuracy/WPM), stop-on-error for beginners and auto-indent for code.
- **Tests**: institute tests plus quick tests (1/2/3/5/10/15 minutes or custom), a 3-2-1 countdown, pause on window blur, a full-screen option, optional no-backspace mode, and random passages.
- **Result report**: gross/net WPM, CPM, accuracy, correct/incorrect characters and words, errors, backspaces and grade. A comparison of the target text with what was typed shows mistakes. Includes PDF download, print, and a certificate with public verification at `/verify/<number>`.
- **Practice**: 12 modes — home/top/bottom rows, numbers, symbols, select specific keys (click them on the keyboard), auto-detected weak keys, common words, sentences, paragraphs, code and custom text or `.txt` upload.
- **Games**: Typing Race (bots at chosen levels), Word Challenge, Falling Words, Time Attack, Accuracy Challenge and Daily Challenge (the same text for everyone each day, with a daily board). Scores are validated and saved like any session.
- **Leaderboard** (by period, language and batch), **profile** (preferred layout, daily goal, target speed, password).
- Dark/light mode, key sounds, offline-friendly lessons and practice (results recorded offline sync later).

**Public sign-up (free)**
- Anyone can create a student account at `/signup` (name, username, password, optional email/mobile, the layout to learn) and use lessons, tests, practice and games. The login page links to it. Admins can close sign-up in Settings → Public sign-up.
- Self-registered students **cannot download certificates**. A qualifying result gets a *Request certificate* button; the request appears under Admin → Certificates → Requests, where the admin approves and prints it (or rejects it). The student then sees it as issued with the message set in Settings, and it verifies publicly, but there is still no download for them.
- Abuse protection: a hidden honeypot field and at most 30 sign-ups per network per hour.

**Teachers**
- Their own students only. Class overview: who practised today, who met the daily goal, practice-minutes chart, class-wide weak keys, students who need attention, latest tests.
- A full report on each student (the same view the student sees) with a PDF export and practice targets (daily minutes, WPM, accuracy).
- Assignments: lessons, tests (with WPM/accuracy targets) or daily practice targets for one or many students, with due dates. They complete automatically.
- Reports: filterable test results, comparison of up to 8 students over 30 days, CSV and Excel export.

**Admins**
- Everything teachers can do, for all students.
- Student and teacher accounts: create, edit, reset passwords, activate/deactivate, delete.
- Lesson editor (it checks every exercise can be typed on the chosen layout); passages with `.txt` upload in English, Unicode Hindi or Kruti Dev encoding; tests with fixed or random passages.
- Certificates (list, revoke and restore), keyboard layouts (enable/disable).
- Settings: institute name, address and logo; certificate template and eligibility rules; test durations; grading rules; leaderboard; time zone; paste blocking; default sounds.

---

## 3. How results are measured

Each keystroke counts as one character. For Hindi layouts the keystrokes needed for the text are counted, so
the numbers match what examination software reports.

| Measure | Definition |
|---|---|
| Gross WPM | (characters typed ÷ 5) ÷ minutes |
| Net WPM | Gross WPM − (uncorrected errors ÷ minutes), never below 0 |
| CPM | correct characters ÷ minutes |
| Accuracy | correct keystrokes ÷ all character keystrokes, including mistakes later corrected with Backspace |
| Final text accuracy | correct characters ÷ characters in the final typed text |
| Errors | every wrong keystroke; *uncorrected* = wrong characters left in the final text |
| Grade | first rule in Settings → Grading whose minimum net WPM and accuracy are both met (default A+ ≥ 50 WPM & 97 %, A ≥ 40 & 95 %, B ≥ 30 & 92 %, C ≥ 20 & 88 %, D ≥ 10 & 80 %, else F) |

**Raw keystroke statistics are stored separately from final-text statistics.** The browser sends the target text,
the typed keystrokes and the raw counts. The server **recomputes every number** and rejects implausible
results (over 250 gross WPM, inconsistent counts, or time over the test length). Client numbers are never trusted.

---

## 4. Keyboard and Hindi typing

- The keyboard reads **physical keys** (`KeyboardEvent.code`). Left and right Shift/Ctrl/Alt, function keys, navigation keys and the numpad are shown separately. Several keys can light up at once, and each one releases on keyup. Auto-repeat is ignored (except Backspace). Pressed state is cleared when the window loses focus.
- Keys are coloured by finger. The next key and the finger to use are highlighted, with the correct Shift key for capitals (the opposite hand). Using the same-hand Shift or the wrong finger shows a warning.
- Browser shortcuts that would interrupt typing (Ctrl+S/P/F, F5, Tab, Backspace navigation and so on) are blocked during sessions. Paste can be blocked.

| Layout | How it works | Text shown in |
|---|---|---|
| English QWERTY / Dvorak / Colemak | Uses the characters your OS keyboard produces (set the OS layout to Dvorak/Colemak for those) | standard font |
| Hindi Mangal — InScript | Government standard Unicode InScript mapping. **No Hindi keyboard needs to be installed**: physical keys are mapped by the app. | Mangal / Unicode (Noto Sans Devanagari fallback) |
| Hindi Mangal — Remington (GAIL) | Remington typewriter key positions (as in the "Remington GAIL" Windows layout) producing Unicode text | Mangal / Unicode |
| Hindi Kruti Dev 010 | Remington positions typed as Kruti Dev characters. If the **Kruti Dev 010 font** is installed on the computer, text is shown in it; otherwise the same text is shown in Unicode with identical keystrokes | Kruti Dev 010 (or Unicode fallback) |
| Hindi Phonetic | Roman letters by sound (ITRANS style: `ka` = क, `aa` = आ, `Rr` = ड़, `M` = ं …). Unlike InScript, this is **not** an exam layout | Mangal / Unicode |

InScript and Phonetic are different input methods and are listed separately. Remington (GAIL) and Kruti Dev
share key positions but produce different text (Unicode vs. legacy Kruti Dev encoding). Hindi passages are
stored once in Unicode; each layout converts them to its own keys. Passages already in Kruti Dev encoding can
also be uploaded.

---

## 5. Architecture

```
src/
  app/                 Next.js routes
    (student)/         dashboard, lessons, tests, practice, games, reports, leaderboard, profile
    teacher/  admin/   staff panels      results/[id] shared result view      verify/[no] public certificate check
    api/               route handlers (JSON); every handler goes through lib/server/http.ts `route()`
  components/          AppShell, typing (VirtualKeyboard, TypingSession, HandGuide…), games, staff, charts
  typing/              framework-free core: keyboard geometry & fingers, layouts, Hindi encoders, engine, metrics
  lib/server/          db pool, auth (JWT + bcrypt), validation, settings, session recording, stats, access rules
  lib/client/          API client, offline queue, sounds, fonts, PDF generation
db/migrations/         SQL schema (tracked in schema_migrations)
scripts/               migrate, seed (+ curriculum data), e2e
tests/unit/            metrics, engine and Hindi conversion tests
```

**Security**
- Passwords are hashed with bcrypt (cost 12) and are never returned by any API.
- The session is an HS256 JWT in an httpOnly, SameSite=Lax cookie. Account status is re-checked on every request.
- Logins are rate-limited per username and IP. State-changing requests are checked for same origin.
- Role checks happen in middleware (pages) and in every API handler. Teachers are limited to their own students.
- All input is validated with Zod and all SQL is parameterised. Spreadsheet exports are protected against formula injection. Security headers are set in `next.config.mjs`.

**Database tables**
- users, students, teachers, keyboard_layouts
- lessons, lesson_contents, typing_passages, typing_tests
- test_attempts, typing_statistics, student_progress, key_performance
- achievements, student_achievements, certificates, assignments, game_scores
- application_settings, login_attempts

Times are stored in UTC. "Today", streaks and daily goals use the institute time zone from Settings.

**Offline**: a service worker caches the app shell, lessons and passages. Practice and lessons work offline,
and their results are queued in the browser and synced when the connection returns.
