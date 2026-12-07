"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthHero, type Brand } from "@/components/AuthHero";


export default function SignupPage() {
  const router = useRouter();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [layouts, setLayouts] = useState<{ code: string; name: string }[]>([{ code: "en-qwerty", name: "English (QWERTY)" }]);
  const [f, setF] = useState({ name: "", username: "", email: "", phone: "", password: "", confirm: "", preferred_layout: "en-qwerty", website: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/settings/public").then((r) => r.json()).then(setBrand).catch(() => {});
    fetch("/api/layouts").then((r) => r.json()).then((d) => d.layouts?.length && setLayouts(d.layouts)).catch(() => {});
  }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (f.password !== f.confirm) return setError("The two passwords do not match.");
    setBusy(true);
    try {
      const { confirm: _confirm, ...payload } = f;
      void _confirm;
      const res = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sign-up failed");
      router.push(data.redirect);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const closed = brand && brand.allow_student_signup === false;

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthHero brand={brand} />
      <div className="flex items-center justify-center p-6">
        {closed ? (
          <div className="card w-full max-w-sm p-8 text-center">
            <h2 className="text-2xl font-bold">Sign-up is closed</h2>
            <p className="muted mt-2 text-sm">Please contact the institute for an account.</p>
            <Link href="/login" className="btn-primary mt-6 w-full">Sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="card w-full max-w-md p-8" data-testid="signup-form">
            <h2 className="text-2xl font-bold">Create a free account</h2>
            <p className="muted mt-1 text-sm">Practise lessons, tests and games in English and Hindi — free.</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="su-name">Full name *</label>
                <input id="su-name" className="input" required minLength={2} maxLength={120} autoComplete="name" value={f.name} onChange={set("name")} autoFocus />
                <p className="muted mt-1 text-xs">Printed on your certificate exactly as written.</p>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="su-user">Username *</label>
                <input id="su-user" className="input" required pattern="[A-Za-z0-9._\-]{3,60}" title="3–60 letters, numbers, dot, dash or underscore" autoComplete="username" value={f.username} onChange={set("username")} />
              </div>
              <div>
                <label className="label" htmlFor="su-email">Email</label>
                <input id="su-email" className="input" type="email" maxLength={190} autoComplete="email" value={f.email} onChange={set("email")} />
              </div>
              <div>
                <label className="label" htmlFor="su-phone">Mobile</label>
                <input id="su-phone" className="input" type="tel" maxLength={30} autoComplete="tel" value={f.phone} onChange={set("phone")} />
              </div>
              <div>
                <label className="label" htmlFor="su-pw">Password *</label>
                <input id="su-pw" className="input" type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set("password")} />
              </div>
              <div>
                <label className="label" htmlFor="su-pw2">Confirm password *</label>
                <input id="su-pw2" className="input" type="password" required minLength={8} autoComplete="new-password" value={f.confirm} onChange={set("confirm")} />
              </div>
              <p className="muted -mt-2 text-xs sm:col-span-2">At least 8 characters, with a letter and a number.</p>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="su-layout">I want to learn</label>
                <select id="su-layout" className="input" value={f.preferred_layout} onChange={set("preferred_layout")}>
                  {layouts.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
                <p className="muted mt-1 text-xs">You can switch between English, Mangal and Kruti Dev any time after signing in.</p>
              </div>
              {/* honeypot — hidden from people, filled by bots */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} className="hidden" aria-hidden="true" />
            </div>
            {error && <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300" role="alert">{error}</div>}
            <button className="btn-primary mt-6 w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
            <p className="muted mt-4 text-center text-xs">Certificates are issued by the institute after verification.</p>
            <p className="muted mt-4 text-center text-sm">Already have an account? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Sign in</Link></p>
          </form>
        )}
      </div>
    </div>
  );
}
