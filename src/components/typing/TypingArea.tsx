"use client";
import { useEffect, useMemo, useRef } from "react";
import type { TypingEngine } from "@/typing/engine";
import { keyForToken, LAYOUTS, type PreparedText } from "@/typing/layouts";

const FONT_CLASS = { english: "font-typing", mangal: "font-mangal", krutidev: "font-krutidev" } as const;
const WINDOW_BACK = 300;
const WINDOW_SIZE = 1600;

/** Map every key index to the segment that contains it. */
export function keyToSegment(p: PreparedText): Int32Array {
  const map = new Int32Array(p.keys.length + 1).fill(-1);
  p.segments.forEach((s, i) => {
    for (let k = s.start; k < s.end; k++) map[k] = i;
  });
  map[p.keys.length] = p.segments.length;
  return map;
}

export function TypingArea({ engine, version, large }: { engine: TypingEngine; version: number; large?: boolean }) {
  const p = engine.target;
  const k2s = useMemo(() => keyToSegment(p), [p]);
  const box = useRef<HTMLDivElement>(null);
  const cur = useRef<HTMLSpanElement>(null);
  const pos = engine.position;
  const curSeg = k2s[Math.min(pos, p.keys.length)];
  // render a window of segments around the cursor; the window start moves in big steps to avoid reflow jitter
  const start = Math.max(0, Math.floor((curSeg - WINDOW_BACK / 2) / WINDOW_BACK) * WINDOW_BACK);
  const end = Math.min(p.segments.length, start + WINDOW_SIZE);

  useEffect(() => {
    const el = cur.current;
    const b = box.current;
    if (!el || !b) return;
    const top = el.offsetTop - b.offsetTop;
    if (top < b.scrollTop + 8 || top > b.scrollTop + b.clientHeight * 0.55) b.scrollTo({ top: Math.max(0, top - b.clientHeight * 0.3), behavior: "smooth" });
  }, [version, curSeg]);

  const nodes: React.ReactNode[] = [];
  for (let i = start; i < end; i++) {
    const s = p.segments[i];
    const st = engine.segmentState(i);
    const isCur = i === curSeg;
    let text: React.ReactNode = s.text;
    if (s.text === "\n") text = <><span className="opacity-40">↵</span><br /></>;
    else if (s.text === " " && st === "error") text = "·";
    // char-level segments show a caret before the current char
    nodes.push(
      <span key={i} ref={isCur ? cur : undefined} className={`seg-${isCur ? "current" : st}`}>
        {isCur && p.charLevel && <span className="caret" />}
        {text}
      </span>,
    );
  }
  if (curSeg >= p.segments.length) nodes.push(<span key="end" ref={cur} className="caret" />);

  return (
    <div
      ref={box}
      className={`${FONT_CLASS[p.font]} relative overflow-y-auto rounded-2xl border border-slate-200 bg-white px-5 py-4 leading-[1.9] break-words whitespace-pre-wrap shadow-inner dark:border-slate-800 dark:bg-slate-900 ${large ? "max-h-64 text-2xl" : "max-h-52 text-xl"}`}
      data-testid="typing-area"
      aria-label="Text to type"
    >
      {start > 0 && <span className="seg-done opacity-50">… </span>}
      {nodes}
    </div>
  );
}

/** For word-wise layouts (Remington, phonetic) show the exact keystrokes of the current word. */
export function KeyStrip({ engine }: { engine: TypingEngine }) {
  const p = engine.target;
  const def = LAYOUTS[p.layout];
  const k2s = useMemo(() => keyToSegment(p), [p]);
  if (p.charLevel || def.language !== "hi") return null;
  const pos = engine.position;
  const segIdx = k2s[Math.min(pos, p.keys.length)];
  const seg = p.segments[segIdx];
  if (!seg || seg.end === seg.start) return null;
  const typedPart = engine.typed.slice(seg.start, Math.min(pos, seg.end));
  const decoded = def.decode(typedPart);
  const showGlyph = def.inputMethod !== "phonetic";
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-100 px-4 py-2 dark:bg-slate-800/70" data-testid="key-strip">
      <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Keys for “<span className="font-mangal normal-case">{seg.text}</span>”</span>
      <div className="flex flex-wrap gap-1">
        {[...p.keys.slice(seg.start, seg.end)].map((ch, i) => {
          const at = seg.start + i;
          const done = at < pos;
          const wrong = done && engine.typed[at] !== ch;
          const k = keyForToken(p.layout, ch);
          const glyph = k ? def.labels[k.code]?.[k.shift ? 1 : 0] : ch;
          return (
            <kbd
              key={i}
              className={`flex min-w-8 flex-col items-center rounded-md border px-1.5 py-0.5 text-sm ${
                at === pos ? "border-brand-500 bg-brand-50 dark:bg-brand-950" : wrong ? "border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-950" : done ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:bg-emerald-950" : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
              }`}
            >
              <span className="font-typing font-semibold">{k?.shift ? `⇧${ch}` : ch === " " ? "Space" : ch}</span>
              {showGlyph && glyph && <span className="font-mangal text-xs opacity-70">{glyph}</span>}
            </kbd>
          );
        })}
      </div>
      {typedPart && <span className="text-sm">You typed: <span className="font-mangal text-base font-semibold">{decoded}</span></span>}
    </div>
  );
}
