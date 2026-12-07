"use client";

import { useEffect, useState } from "react";

type Counts = { total: number; today: number; views: number };
const fmt = (n: number) => n.toLocaleString("en-IN");

/** Site-wide visitor counter shown at the bottom of every page. Counts once per tab session. */
export function VisitorCounter() {
  const [c, setC] = useState<Counts | null>(null);
  useEffect(() => {
    let counted = false;
    try {
      counted = sessionStorage.getItem("tt-visit") === "1";
      sessionStorage.setItem("tt-visit", "1");
    } catch {}
    fetch("/api/visit", { method: counted ? "GET" : "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && typeof d.total === "number" && setC(d))
      .catch(() => {});
  }, []);
  if (!c) return null;
  return (
    <footer className="no-print border-t border-slate-200 py-3 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400" data-testid="visitor-counter">
      <span className="inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <span>👥 Total visitors: <b className="tabular-nums text-slate-700 dark:text-slate-200" data-testid="visitors-total">{fmt(c.total)}</b></span>
        <span>📅 Today: <b className="tabular-nums text-slate-700 dark:text-slate-200" data-testid="visitors-today">{fmt(c.today)}</b></span>
        <span>👁 Page views: <b className="tabular-nums text-slate-700 dark:text-slate-200">{fmt(c.views)}</b></span>
      </span>
    </footer>
  );
}
