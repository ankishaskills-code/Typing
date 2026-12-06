import Link from "next/link";

export function StatCard({ label, value, sub, icon, tone = "brand" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: string; tone?: "brand" | "green" | "amber" | "rose" | "violet" | "slate" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300",
    green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    rose: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
    violet: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  };
  return (
    <div className="card card-pad flex items-start gap-3">
      {icon && <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${tones[tone]}`}>{icon}</div>}
      <div className="min-w-0">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
        <div className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{value}</div>
        {sub && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub}</div>}
      </div>
    </div>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
      {label}
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-700">
      <div className="text-base font-semibold">{title}</div>
      {body && <p className="muted mt-1 max-w-md text-sm">{body}</p>}
      {action && <Link href={action.href} className="btn-primary mt-4">{action.label}</Link>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="muted mt-1 text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function GradeBadge({ grade }: { grade: string }) {
  const c = grade.startsWith("A") ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300"
    : grade === "B" ? "bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300"
    : grade === "C" ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
    : grade === "D" ? "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300"
    : "bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300";
  return <span className={`badge ${c}`}>{grade}</span>;
}

export function Progress({ value, max = 100, tone = "bg-brand-600" }: { value: number; max?: number; tone?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${tone} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export const fmtDate = (d: string | Date | null | undefined, withTime = false) => {
  if (!d) return "—";
  const x = new Date(d);
  return withTime
    ? x.toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : x.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
};
export const fmtNum = (n: number | string | null | undefined, digits = 1) => (n === null || n === undefined || n === "" ? "—" : Number(n).toFixed(digits).replace(/\.0+$/, ""));
