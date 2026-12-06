"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { isSoundEnabled, setSoundEnabled } from "@/lib/client/sound";
import { pendingCount } from "@/lib/client/offline-queue";

export interface ShellUser { id: number; name: string; username: string; role: "admin" | "teacher" | "student"; studentId: number | null; teacherId: number | null }
export interface ShellSettings {
  app_name: string; institute_name: string; institute_logo: string; institute_address: string; test_durations: number[]; allow_custom_duration: boolean;
  default_layout: string; leaderboard_enabled: boolean; sound_default: boolean; block_paste: boolean;
  certificate_min_wpm: number; certificate_min_accuracy: number; certificate_min_duration: number;
  grade_rules: { grade: string; minNetWpm: number; minAccuracy: number }[]; utc_offset: string;
}
export interface ShellStudent { daily_goal_minutes: number; target_wpm: number; target_accuracy: number; preferred_layout: string; batch: string | null; roll_no: string | null }

const AppCtx = createContext<{ user: ShellUser; settings: ShellSettings; student: ShellStudent | null; layouts: { code: string; name: string; language: string }[] } | null>(null);
export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error("useApp outside AppShell");
  return v;
}

const NAV = {
  student: [
    ["/dashboard", "Dashboard"], ["/lessons", "Lessons"], ["/tests", "Tests"], ["/practice", "Practice"], ["/games", "Games"], ["/reports", "Reports"], ["/leaderboard", "Leaderboard"],
  ],
  teacher: [["/teacher", "Dashboard"], ["/teacher/students", "Students"], ["/teacher/assignments", "Assignments"], ["/teacher/reports", "Reports"]],
  admin: [
    ["/admin", "Dashboard"], ["/admin/students", "Students"], ["/admin/teachers", "Teachers"], ["/admin/lessons", "Lessons"], ["/admin/passages", "Passages"],
    ["/admin/tests", "Tests"], ["/admin/reports", "Reports"], ["/admin/certificates", "Certificates"], ["/admin/layouts", "Layouts"], ["/admin/settings", "Settings"],
  ],
} as const;

export function AppShell(props: { user: ShellUser; settings: ShellSettings; student: ShellStudent | null; layouts: { code: string; name: string; language: string }[]; children: React.ReactNode }) {
  const { user, settings } = props;
  const pathname = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(false);
  const [sound, setSound] = useState(true);
  const [menu, setMenu] = useState(false);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    if (localStorage.getItem("tt-sound") === null) setSoundEnabled(settings.sound_default);
    setSound(isSoundEnabled());
    const t = setInterval(() => setPending(pendingCount()), 3000);
    setPending(pendingCount());
    return () => clearInterval(t);
  }, [settings.sound_default]);
  useEffect(() => setMenu(false), [pathname]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("tt-theme", next ? "dark" : "light");
  };
  const toggleSound = () => {
    setSoundEnabled(!sound);
    setSound(!sound);
  };
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };
  const [langBusy, setLangBusy] = useState(false);
  // students switch their typing language from any page; it is saved as their preferred layout
  const changeLanguage = async (code: string) => {
    setLangBusy(true);
    try {
      const r = await fetch("/api/me/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferred_layout: code }) });
      if (!r.ok) throw new Error();
      // pages that carry the language in the URL (games) must switch too, or the old one would win
      const url = new URL(window.location.href);
      if (url.searchParams.has("layout")) url.searchParams.set("layout", code);
      window.location.replace(url.toString());
    } catch {
      setLangBusy(false);
    }
  };
  const languageSelect = (testId: string) =>
    user.role === "student" && props.student ? (
      <select
                className="input h-8 w-auto max-w-[11rem] py-0 pr-7 text-xs font-semibold sm:text-sm 2xl:max-w-[15rem]"
                value={props.student.preferred_layout}
                onChange={(e) => changeLanguage(e.target.value)}
                disabled={langBusy}
                aria-label="Typing language"
                title="Typing language / keyboard"
                data-testid={testId}
              >
                {props.layouts.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
    ) : null;
  const langSelect = languageSelect("header-language");
  const nav = NAV[user.role];
  const active = (href: string) => (href === "/admin" || href === "/teacher" ? pathname === href : pathname === href || pathname.startsWith(href + "/"));
  const items = nav.map(([href, label]) => (
    <Link key={href} href={href} className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${active(href) ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>
      {label}
    </Link>
  ));

  return (
    <AppCtx.Provider value={{ user, settings, student: props.student, layouts: props.layouts }}>
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-14 max-w-[1500px] items-center gap-3 px-4">
          <Link href={nav[0][0]} className="flex shrink-0 items-center gap-2">
            {settings.institute_logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={settings.institute_logo} alt="" className="h-8 w-8 rounded-lg object-contain" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/icon.svg" alt="" className="h-8 w-8" />
            )}
            <span className="hidden font-bold tracking-tight text-slate-900 sm:inline dark:text-white">{settings.app_name}</span>
          </Link>
          <nav className="ml-2 hidden flex-1 items-center gap-1 overflow-x-auto lg:flex" aria-label="Main">{items}</nav>
          <div className="ml-auto flex items-center gap-1">
            {langSelect && <div className="hidden sm:block">{langSelect}</div>}
            {pending > 0 && <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300" title="Results saved offline will sync automatically">{pending} unsynced</span>}
            <button className="btn-ghost btn-sm" onClick={toggleSound} title={sound ? "Key sounds on" : "Key sounds off"} aria-label="Toggle key sounds">{sound ? "🔊" : "🔇"}</button>
            <button className="btn-ghost btn-sm" onClick={toggleTheme} title="Toggle dark mode" aria-label="Toggle dark mode">{dark ? "☀️" : "🌙"}</button>
            <div className="mx-1 hidden text-right sm:block">
              <Link href={user.role === "student" ? "/profile" : user.role === "teacher" ? "/teacher/profile" : "/admin/settings"} className="block text-sm leading-tight font-semibold text-slate-800 dark:text-slate-100">{user.name}</Link>
              <div className="text-[11px] leading-tight text-slate-500 capitalize">{user.role}</div>
            </div>
            <button className="btn-secondary btn-sm" onClick={logout}>Sign out</button>
            <button className="btn-ghost btn-sm lg:hidden" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}>☰</button>
          </div>
        </div>
        {menu && <nav className="flex flex-wrap gap-1 border-t border-slate-200 px-4 py-2 lg:hidden dark:border-slate-800">{user.role === "student" && <div className="w-full pb-1 sm:hidden">{languageSelect("menu-language")}</div>}{items}{user.role !== "admin" && <Link href={user.role === "student" ? "/profile" : "/teacher/profile"} className="rounded-lg px-3 py-1.5 text-sm">Profile</Link>}</nav>}
      </header>
      <main className="mx-auto max-w-[1500px] px-4 py-6">{props.children}</main>
    </AppCtx.Provider>
  );
}
