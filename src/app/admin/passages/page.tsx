"use client";
import { useCallback, useEffect, useState } from "react";
import { Modal, confirmAction } from "@/components/ui/Modal";
import { Empty, PageHeader, Spinner } from "@/components/ui/bits";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client/api";
import { krutiDecode } from "@/typing/hindi/krutidev";

type Passage = { id: number; title: string; layout: string; language: string; difficulty: string; category: string; word_count: number; is_active: number; preview: string };
type Form = { title: string; encoding: "en" | "hi" | "krutidev"; difficulty: string; category: string; content: string; is_active: boolean };

const ENC_LABEL = { en: "English", hi: "Hindi Unicode (Mangal)", krutidev: "Hindi Kruti Dev" } as const;

function PassageForm({ initial, id, onDone, onCancel }: { initial: Form; id: number | null; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<Form>(initial);
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    if (file.size > 500_000) return toast({ kind: "error", title: "File too large", body: "Use a plain-text file under 500 KB." });
    const text = await file.text();
    const devanagari = /[ऀ-ॿ]/.test(text);
    setF((x) => ({ ...x, content: text.replace(/\r\n/g, "\n").trim(), title: x.title || file.name.replace(/\.txt$/i, ""), encoding: devanagari ? "hi" : x.encoding === "hi" ? "en" : x.encoding }));
  };
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api(id ? `/api/admin/passages/${id}` : "/api/admin/passages", { method: id ? "PUT" : "POST", json: f });
          toast({ kind: "success", title: id ? "Passage saved" : "Passage added" });
          onDone();
        } catch (err) { toast({ kind: "error", title: "Could not save", body: (err as Error).message }); }
        setBusy(false);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="p-title">Title *</label><input id="p-title" className="input" required minLength={2} maxLength={150} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div><label className="label" htmlFor="p-enc">Language / encoding</label><select id="p-enc" className="input" value={f.encoding} onChange={(e) => setF({ ...f, encoding: e.target.value as Form["encoding"] })}>{Object.entries(ENC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="label" htmlFor="p-diff">Difficulty</label><select id="p-diff" className="input" value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
        <div><label className="label" htmlFor="p-cat">Category</label><input id="p-cat" className="input" maxLength={60} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="general, business, legal…" /></div>
        <div><label className="label" htmlFor="p-file">Upload .txt (UTF-8)</label><input id="p-file" className="input" type="file" accept=".txt,text/plain" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></div>
      </div>
      <div>
        <label className="label" htmlFor="p-content">Passage text *</label>
        <textarea id="p-content" className={`input min-h-56 text-base ${f.encoding === "en" ? "font-typing" : f.encoding === "hi" ? "font-mangal" : "font-krutidev"}`} required minLength={20} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} />
        <p className="muted mt-1 text-xs">
          {f.encoding === "hi" && "Unicode Hindi passages are used by InScript, Remington (GAIL), Kruti Dev and Phonetic tests — each converts it to its own keys."}
          {f.encoding === "krutidev" && "Paste text typed in the Kruti Dev 010 font (it looks like Latin letters in other fonts). It is used only for Kruti Dev practice and tests."}
          {f.encoding === "en" && "English passages are used by QWERTY, Dvorak and Colemak tests."}
          {" "}{f.content.split(/\s+/).filter(Boolean).length} words.
        </p>
        {f.encoding === "krutidev" && f.content.length > 0 && (
          <div className="mt-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800"><div className="muted mb-1 text-xs">Unicode reading (check that the conversion looks right):</div><div className="font-mangal">{krutiDecode(f.content.slice(0, 400))}</div></div>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Active (used for random tests and practice)</label>
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save passage"}</button></div>
    </form>
  );
}

export default function AdminPassages() {
  const toast = useToast();
  const [rows, setRows] = useState<Passage[] | null>(null);
  const [lang, setLang] = useState("");
  const [edit, setEdit] = useState<{ id: number | null; form: Form } | null>(null);
  const load = useCallback(() => api<{ passages: Passage[] }>(`/api/admin/passages${lang ? `?language=${lang}` : ""}`).then((r) => setRows(r.passages)), [lang]);
  useEffect(() => { void load(); }, [load]);
  const open = async (p: Passage) => {
    const r = await api<{ passage: Passage & { content: string } }>(`/api/admin/passages/${p.id}`);
    const enc: Form["encoding"] = r.passage.language === "en" ? "en" : r.passage.layout === "hi-krutidev" ? "krutidev" : "hi";
    setEdit({ id: p.id, form: { title: r.passage.title, encoding: enc, difficulty: r.passage.difficulty, category: r.passage.category, content: r.passage.content, is_active: !!r.passage.is_active } });
  };
  const remove = async (p: Passage) => {
    if (!confirmAction(`Delete passage “${p.title}”? Tests that use it switch to random passages.`)) return;
    try { await api(`/api/admin/passages/${p.id}`, { method: "DELETE" }); void load(); } catch (e) { toast({ kind: "error", title: "Failed", body: (e as Error).message }); }
  };
  return (
    <div>
      <PageHeader
        title="Typing Passages"
        subtitle="Text used for tests, practice and paragraphs. Upload plain-text files or paste text."
        actions={<div className="flex gap-2"><select className="input w-auto" value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language"><option value="">All languages</option><option value="en">English</option><option value="hi">Hindi</option></select><button className="btn-primary" onClick={() => setEdit({ id: null, form: { title: "", encoding: "en", difficulty: "medium", category: "general", content: "", is_active: true } })}>+ Add passage</button></div>}
      />
      {!rows ? <Spinner /> : !rows.length ? <Empty title="No passages" /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Title</th><th>Encoding</th><th>Difficulty</th><th>Category</th><th className="text-right">Words</th><th>Preview</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const enc = p.language === "en" ? "en" : p.layout === "hi-krutidev" ? "krutidev" : "hi";
                return (
                  <tr key={p.id} className={p.is_active ? "" : "opacity-60"}>
                    <td className="font-semibold">{p.title}</td>
                    <td className="whitespace-nowrap text-sm">{ENC_LABEL[enc]}</td>
                    <td className="capitalize">{p.difficulty}</td>
                    <td>{p.category}</td>
                    <td className="text-right tabular-nums">{p.word_count}</td>
                    <td className={`max-w-xs truncate text-sm text-slate-500 ${enc === "hi" ? "font-mangal" : enc === "krutidev" ? "font-krutidev" : ""}`}>{p.preview}</td>
                    <td>{p.is_active ? <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">Active</span> : <span className="badge bg-slate-200 text-slate-700">Hidden</span>}</td>
                    <td className="whitespace-nowrap text-right"><button className="btn-ghost btn-sm" onClick={() => open(p)}>Edit</button><button className="btn-ghost btn-sm text-rose-600" onClick={() => remove(p)}>Delete</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit passage" : "Add passage"} wide>
        {edit && <PassageForm initial={edit.form} id={edit.id} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); void load(); }} />}
      </Modal>
    </div>
  );
}
