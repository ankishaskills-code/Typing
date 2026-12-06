"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [brand, setBrand] = useState<{ app_name: string; institute_name: string; institute_logo: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings/public").then((r) => r.json()).then(setBrand).catch(() => {});
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier, password }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sign in failed");
      const next = params.get("next");
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : data.redirect);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-700 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand?.institute_logo || "/icon.svg"} alt="" className="h-10 w-10 rounded-xl bg-white/10 object-contain" />
          <span className="text-xl font-bold">{brand?.app_name ?? "TypeMaster Pro"}</span>
        </div>
        <div>
          <h1 className="text-4xl leading-tight font-bold">Type faster.<br />Type better.<br /><span className="font-mangal">हिंदी भी।</span></h1>
          <p className="mt-4 max-w-md text-brand-100">Structured lessons, live finger guidance and exam-pattern tests in English, Hindi Mangal (InScript &amp; Remington GAIL) and Kruti Dev.</p>
          <div className="mt-8 grid max-w-md grid-cols-3 gap-3 text-center text-sm">
            {[["33+", "Lessons"], ["6", "Games"], ["7", "Layouts"]].map(([n, l]) => (
              <div key={l} className="rounded-xl bg-white/10 p-3"><div className="text-2xl font-bold">{n}</div>{l}</div>
            ))}
          </div>
        </div>
        <div className="text-sm text-brand-200">{brand?.institute_name}</div>
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="card w-full max-w-sm p-8">
          <h2 className="text-2xl font-bold">Sign in</h2>
          <p className="muted mt-1 text-sm">Use the account given by your institute.</p>
          <div className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="id">Username or email</label>
              <input id="id" className="input" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoFocus />
            </div>
            <div>
              <label className="label" htmlFor="pw">Password</label>
              <input id="pw" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300" role="alert">{error}</div>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
