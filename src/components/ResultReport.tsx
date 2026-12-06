"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { GradeBadge, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { krutiDevAvailable } from "@/lib/client/fonts";
import { downloadCertificateFor } from "@/lib/client/certificate";
import { downloadResultPdf, type AttemptForPdf } from "@/lib/client/pdf";
import { getLayout, prepareKrutiFallback, tokenLabel, type LayoutCode } from "@/typing/layouts";

type Attempt = AttemptForPdf & { layout: string; student_id: number; target_text: string; typed_text: string; test_id: number | null; certificate_status: "issued" | "pending" | null };
type Data = {
  attempt: Attempt;
  selfRegistered: boolean;
  signupCertificateNote: string;
  institute: { name: string; address: string; logo: string; app_name: string };
  certificate: { title: string; signatory: string; signatory_title: string; min_wpm: number; min_accuracy: number; min_duration: number };
};

const FONT = { english: "font-typing", mangal: "font-mangal", krutidev: "font-krutidev" } as const;

/** Target text with each typed unit coloured by whether it was right in the final submission. */
function Comparison({ a }: { a: Attempt }) {
  const [kruti, setKruti] = useState<boolean | null>(null);
  useEffect(() => setKruti(krutiDevAvailable()), []);
  const layout = a.layout as LayoutCode;
  const prepared = useMemo(() => {
    const p = getLayout(layout).prepare(a.target_text);
    return p.font === "krutidev" && kruti === false ? prepareKrutiFallback(p) : p;
  }, [layout, a.target_text, kruti]);
  const typed = a.typed_text;
  let wrong = 0;
  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < prepared.segments.length; i++) {
    const s = prepared.segments[i];
    if (s.start >= typed.length) {
      nodes.push(<span key="rest" className="text-slate-400 dark:text-slate-600">{prepared.segments.slice(i, i + 120).map((x) => x.text).join("")}{prepared.segments.length > i + 120 ? " …" : ""}</span>);
      break;
    }
    const got = typed.slice(s.start, Math.min(s.end, typed.length));
    const ok = got === prepared.keys.slice(s.start, s.end);
    if (!ok) wrong++;
    const show = s.text === "\n" ? "↵\n" : s.text;
    nodes.push(
      ok ? <span key={i} className="text-emerald-700 dark:text-emerald-400">{show}</span>
        : <span key={i} className="rounded-sm bg-rose-100 text-rose-700 underline decoration-rose-500 decoration-wavy dark:bg-rose-950 dark:text-rose-300" title={`Typed: ${[...got].map((k) => tokenLabel(layout, k)).join(" ")}`}>{s.text === " " ? "␣" : show}</span>,
    );
  }
  return (
    <div className="card card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Your typing compared with the passage</h2>
        <div className="flex gap-3 text-xs">
          <span className="text-emerald-700 dark:text-emerald-400">■ correct</span>
          <span className="text-rose-600">■ wrong ({wrong}) — hover to see what was typed</span>
          <span className="text-slate-400">■ not reached</span>
        </div>
      </div>
      <div className={`max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-lg leading-relaxed dark:bg-slate-950 ${FONT[prepared.font]}`}>{nodes}</div>
    </div>
  );
}

export function ResultReport({ id, staff }: { id: string; staff?: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => { api<Data>(`/api/attempts/${id}`).then(setData).catch((e) => setError(e.message)); }, [id]);
  if (error) return <div className="card card-pad text-rose-600">{error}</div>;
  if (!data) return <Spinner />;
  const a = data.attempt;
  const c = data.certificate;
  const eligible = a.net_wpm >= c.min_wpm && a.accuracy >= c.min_accuracy && a.duration_seconds >= c.min_duration;
  const inst = { name: data.institute.name, address: data.institute.address, logo: data.institute.logo };

  const pdf = async () => {
    setBusy("pdf");
    try { await downloadResultPdf(a, inst); } catch (e) { toast({ kind: "error", title: "PDF failed", body: (e as Error).message }); }
    setBusy("");
  };
  // self-registered students cannot download certificates: they request one and the admin issues it
  const requestOnly = data.selfRegistered && !staff;
  const certificate = async () => {
    setBusy("cert");
    try {
      if (requestOnly) {
        const r = await api<{ status: "issued" | "pending" }>("/api/certificates", { method: "POST", json: { attemptId: a.id } });
        setData({ ...data, attempt: { ...a, certificate_status: r.status } });
        toast({ kind: "success", title: "Certificate requested", body: "The institute will verify your result and issue the certificate." });
      } else {
        const no = await downloadCertificateFor(a.id, data);
        setData({ ...data, attempt: { ...a, certificate_no: no, certificate_status: "issued" } });
      }
    } catch (e) {
      toast({ kind: "error", title: "Certificate not available", body: (e as Error).message });
    }
    setBusy("");
  };
  const pending = a.certificate_status === "pending";
  const certButton = requestOnly
    ? !a.certificate_status && eligible ? "🏅 Request certificate" : null
    : a.certificate_no ? "🏅 Download certificate" : pending ? "🏅 Approve & download certificate" : eligible ? "🏅 Get certificate" : null;

  const tiles: [string, string, string?][] = [
    ["Net WPM", a.net_wpm.toFixed(1), "Gross minus uncorrected errors per minute"],
    ["Gross WPM", a.gross_wpm.toFixed(1), "(characters typed ÷ 5) ÷ minutes"],
    ["CPM", a.cpm.toFixed(0), "Correct characters per minute"],
    ["Accuracy", `${a.accuracy.toFixed(1)}%`, "Correct keystrokes ÷ all keystrokes"],
  ];
  const details: [string, string | number][] = [
    ["Correct characters", a.correct_chars], ["Incorrect characters (uncorrected)", a.incorrect_chars], ["Total errors (wrong keystrokes)", a.total_errors],
    ["Total keystrokes", a.total_keystrokes], ["Correct / incorrect keystrokes", `${a.correct_keystrokes} / ${a.incorrect_keystrokes}`], ["Backspaces", a.backspaces],
    ["Correct words", a.correct_words], ["Incorrect words", a.incorrect_words], ["Final text accuracy", `${a.text_accuracy.toFixed(1)}%`],
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        {staff ? <button className="btn-ghost btn-sm" onClick={() => history.back()}>← Back</button> : <Link href="/reports" className="btn-ghost btn-sm">← All results</Link>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => window.print()}>🖨 Print</button>
          <button className="btn-secondary" onClick={pdf} disabled={busy === "pdf"} data-testid="download-pdf">{busy === "pdf" ? "Preparing…" : "⬇ Download PDF"}</button>
          {certButton && <button className="btn-primary" onClick={certificate} disabled={busy === "cert"} data-testid="certificate">{busy === "cert" ? "Preparing…" : certButton}</button>}
        </div>
      </div>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-gradient-to-r from-brand-600 to-brand-800 p-6 text-white dark:border-slate-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {inst.logo && <img src={inst.logo} alt="" className="h-14 w-14 rounded-xl bg-white object-contain p-1" />}
          <div className="flex-1">
            <div className="text-sm text-brand-100">{inst.name}</div>
            <h1 className="text-2xl font-bold">Typing Test Result</h1>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-wide text-brand-100">Grade</div>
            <div className="text-4xl font-black" data-result="grade">{a.grade}</div>
          </div>
        </div>
        <div className="grid gap-x-8 gap-y-3 p-6 text-sm sm:grid-cols-3">
          <div><div className="muted text-xs">Student</div><div className="font-semibold">{a.student_name}</div></div>
          <div><div className="muted text-xs">Roll no / batch</div><div className="font-semibold">{[a.roll_no, a.batch].filter(Boolean).join(" / ") || "—"}</div></div>
          <div><div className="muted text-xs">Date</div><div className="font-semibold">{new Date(a.created_at).toLocaleString()}</div></div>
          <div><div className="muted text-xs">Test</div><div className="font-semibold">{a.title}</div></div>
          <div><div className="muted text-xs">Layout / font</div><div className="font-semibold">{a.layout_name}</div></div>
          <div><div className="muted text-xs">Duration</div><div className="font-semibold">{+(a.duration_seconds / 60).toFixed(1)} min (typed {Math.round(a.elapsed_ms / 1000)} s)</div></div>
        </div>
        <div className="grid grid-cols-2 gap-3 px-6 pb-6 md:grid-cols-4">
          {tiles.map(([l, v, hint]) => (
            <div key={l} className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60" title={hint}>
              <div className="muted text-xs font-semibold uppercase">{l}</div>
              <div className="mt-1 text-3xl font-bold tabular-nums" data-result={l.toLowerCase().replace(/\s/g, "-")}>{v}</div>
              <div className="muted mt-1 text-[11px]">{hint}</div>
            </div>
          ))}
        </div>
        <table className="table border-t border-slate-200 dark:border-slate-800">
          <tbody>{details.map(([l, v]) => <tr key={l}><td>{l}</td><td className="text-right font-semibold tabular-nums">{v}</td></tr>)}</tbody>
        </table>
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 p-4 text-sm dark:border-slate-800">
          <GradeBadge grade={a.grade} />
          {a.certificate_no ? (
            <span data-testid="certificate-status">Certificate <Link className="font-semibold text-brand-600 hover:underline" href={`/verify/${a.certificate_no}`}>{a.certificate_no}</Link> issued.{requestOnly && <> {data.signupCertificateNote}</>}</span>
          ) : pending ? (
            <span className="text-amber-700 dark:text-amber-400" data-testid="certificate-status">{requestOnly ? `Certificate requested — waiting for the institute to issue it. ${data.signupCertificateNote}` : "The student has requested a certificate for this result."}</span>
          ) : eligible ? (
            <span className="text-emerald-700 dark:text-emerald-400">This result qualifies for a certificate.</span>
          ) : (
            <span className="muted">Certificate requires {c.min_wpm} net WPM, {c.min_accuracy}% accuracy and a test of at least {+(c.min_duration / 60).toFixed(1)} min.</span>
          )}
        </div>
      </div>
      <Comparison a={a} />
    </div>
  );
}
