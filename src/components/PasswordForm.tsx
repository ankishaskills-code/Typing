"use client";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";

export function PasswordForm() {
  const toast = useToast();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const mismatch = confirm !== "" && confirm !== next;
  return (
    <form
      className="card card-pad space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (mismatch) return;
        setBusy(true);
        try {
          await api("/api/auth/password", { method: "POST", json: { current: cur, next } });
          toast({ kind: "success", title: "Password changed" });
          setCur(""); setNext(""); setConfirm("");
        } catch (err) {
          toast({ kind: "error", title: "Could not change password", body: (err as Error).message });
        }
        setBusy(false);
      }}
    >
      <h2 className="font-bold">Change password</h2>
      <div><label className="label" htmlFor="cur">Current password</label><input id="cur" className="input" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></div>
      <div><label className="label" htmlFor="new">New password</label><input id="new" className="input" type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required /><p className="muted mt-1 text-xs">At least 8 characters with a letter and a number.</p></div>
      <div><label className="label" htmlFor="conf">Confirm new password</label><input id="conf" className="input" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required aria-invalid={mismatch} />{mismatch && <p className="mt-1 text-xs text-rose-600">Passwords do not match.</p>}</div>
      <button className="btn-primary" disabled={busy || mismatch}>{busy ? "Saving…" : "Change password"}</button>
    </form>
  );
}
