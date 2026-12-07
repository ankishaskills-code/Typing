"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TypingEngine } from "@/typing/engine";
import { getLayout, keyForToken, prepareKrutiFallback, tokenFromEvent, type LayoutCode, type PreparedText } from "@/typing/layouts";
import { FINGERS, KEY_BY_CODE, recommendedShift, type Finger } from "@/typing/keyboard";
import type { FullStats } from "@/typing/metrics";
import { typingKey } from "@/lib/client/game";
import { playKey } from "@/lib/client/sound";
import { krutiDevAvailable } from "@/lib/client/fonts";
import { useKeyboardState } from "@/hooks/useKeyboardState";
import { rowsFor, VirtualKeyboard, type KeyboardVariant } from "./VirtualKeyboard";
import { FingerLegend, HandGuide } from "./HandGuide";
import { KeyStrip, TypingArea } from "./TypingArea";
import { StatsBar } from "./StatsBar";

export interface SessionFinish {
  stats: FullStats;
  engine: TypingEngine;
  prepared: PreparedText;
  reason: "complete" | "time" | "stopped";
  fingerWarnings: number;
}

export interface TypingSessionProps {
  text: string;
  layout: LayoutCode;
  stopOnError?: boolean;
  allowBackspace?: boolean;
  autoIndent?: boolean;
  durationSec?: number | null;
  blockPaste?: boolean;
  onFinish: (r: SessionFinish) => void;
  onRestart?: () => void;
  onProgress?: (engine: TypingEngine, stats: FullStats) => void;
  title?: React.ReactNode;
  /** Extra controls shown in the header row (replaces the layout name badge). */
  headerControls?: React.ReactNode;
  /** Hide the "keys for" strip (Hindi) to save height, e.g. in games. */
  hideKeyStrip?: boolean;
  keyboardVariant?: KeyboardVariant;
  allowFinishEarly?: boolean;
  hideKeyboard?: boolean;
  examMode?: boolean; // warn before leaving, block more shortcuts
  sessionKey?: string | number; // change to force a fresh session
}

const BLOCK_CTRL = new Set(["KeyA", "KeyC", "KeyV", "KeyX", "KeyS", "KeyP", "KeyF", "KeyG", "KeyH", "KeyD", "KeyU", "KeyK", "KeyL", "KeyO", "KeyJ", "KeyE", "KeyR", "KeyB", "KeyI"]);
const BLOCK_FN = new Set(["F1", "F3", "F5", "F6", "F7", "F10"]);

function isEditable(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
}

export function TypingSession(props: TypingSessionProps) {
  const { layout, durationSec = null, onFinish } = props;
  const def = getLayout(layout);
  const [kruti, setKruti] = useState<boolean | null>(null);
  useEffect(() => setKruti(krutiDevAvailable()), []);

  const prepared = useMemo(() => {
    const p = def.prepare(props.text);
    if (p.font === "krutidev" && kruti === false) return prepareKrutiFallback(p);
    return p;
  }, [def, props.text, kruti]);

  const makeEngine = useCallback(
    () => new TypingEngine(prepared, { stopOnError: props.stopOnError, allowBackspace: props.allowBackspace ?? true, autoIndent: props.autoIndent }),
    [prepared, props.stopOnError, props.allowBackspace, props.autoIndent],
  );
  const engineRef = useRef<TypingEngine>(makeEngine());
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(() => performance.now());
  const [flash, setFlash] = useState<{ code: string; kind: "ok" | "error"; id: number } | null>(null);
  const [hint, setHint] = useState<{ kind: "error" | "warn"; text: string } | null>(null);
  const [blurPaused, setBlurPaused] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showKb, setShowKb] = useState(!props.hideKeyboard);
  const [variant, setVariantState] = useState<KeyboardVariant>(props.keyboardVariant ?? "full");
  // remember the student's choice; otherwise pick what fits the screen (phones: compact, tablets: no numpad)
  useEffect(() => {
    if (props.keyboardVariant) return;
    const saved = localStorage.getItem("tt-kb-variant") as KeyboardVariant | null;
    if (saved === "full" || saved === "standard" || saved === "compact") setVariantState(saved);
    else setVariantState(window.innerWidth < 700 ? "compact" : window.innerWidth < 1150 ? "standard" : "full");
  }, [props.keyboardVariant]);
  const setVariant = (v: KeyboardVariant) => {
    setVariantState(v);
    localStorage.setItem("tt-kb-variant", v);
  };
  const [layoutWarn, setLayoutWarn] = useState(false);
  const fingerWarnings = useRef(0);
  const finishedRef = useRef(false);
  const container = useRef<HTMLDivElement>(null);
  const textBox = useRef<HTMLDivElement>(null);
  const kbBox = useRef<HTMLDivElement>(null);
  // Fit the on-screen keyboard into the window so it is visible while typing (laptops are short).
  // If it cannot fit below everything else at a usable size, it is sized to fit with the passage
  // scrolled to the top, and the page scrolls there when typing starts.
  const [kbFit, setKbFit] = useState<{ maxHeight: number; scroll: boolean } | null>(null);
  useEffect(() => {
    const HEADER = 64;
    const PAD = 36; // keyboard card padding and border
    const measure = () => {
      const kb = kbBox.current;
      const text = textBox.current;
      if (!kb || !text || fullscreen) return setKbFit(null);
      const kbTop = kb.getBoundingClientRect().top + window.scrollY;
      const textTop = text.getBoundingClientRect().top + window.scrollY;
      const below = window.innerHeight - kbTop - PAD;
      // stay put while keys can still be at least 28 px; scroll only on very short windows
      const next = below >= 28 * rowsFor(variant) ? { maxHeight: below, scroll: false } : { maxHeight: Math.max(150, window.innerHeight - HEADER - (kbTop - textTop) - PAD), scroll: true };
      setKbFit((cur) => (cur && Math.abs(cur.maxHeight - next.maxHeight) < 8 && cur.scroll === next.scroll ? cur : next));
    };
    measure();
    window.addEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    if (container.current) ro.observe(container.current);
    return () => {
      window.removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, [fullscreen, showKb, variant]);
  const scrolledFor = useRef(false);
  useEffect(() => {
    if (!engineRef.current.started || scrolledFor.current || !kbFit?.scroll || !textBox.current) return;
    scrolledFor.current = true;
    window.scrollTo({ top: textBox.current.getBoundingClientRect().top + window.scrollY - 64, behavior: "smooth" });
  });
  const kb = useKeyboardState(true);
  const pressedRef = useRef(kb.pressed);
  pressedRef.current = kb.pressed;

  // fresh engine whenever the text/options change
  useEffect(() => {
    engineRef.current = makeEngine();
    finishedRef.current = false;
    fingerWarnings.current = 0;
    setHint(null);
    setBlurPaused(false);
    setVersion((v) => v + 1);
  }, [makeEngine, props.sessionKey]);

  const engine = engineRef.current;

  const finish = useCallback(
    (reason: SessionFinish["reason"]) => {
      const e = engineRef.current;
      if (finishedRef.current) return;
      finishedRef.current = true;
      const t = performance.now();
      e.finish(t);
      if (reason === "complete") playKey("complete");
      setVersion((v) => v + 1);
      onFinish({ stats: e.stats(t), engine: e, prepared: e.target, reason, fingerWarnings: fingerWarnings.current });
    },
    [onFinish],
  );

  // timer
  useEffect(() => {
    const id = setInterval(() => {
      const t = performance.now();
      setNow(t);
      const e = engineRef.current;
      if (durationSec && e.started && !e.finished && !e.isPaused && e.elapsed(t) >= durationSec * 1000) finish("time");
    }, 200);
    return () => clearInterval(id);
  }, [durationSec, finish]);

  const pause = useCallback(() => {
    const e = engineRef.current;
    if (!e.started || e.finished || e.isPaused) return;
    e.pause(performance.now());
    setVersion((v) => v + 1);
  }, []);
  const resume = useCallback(() => {
    const e = engineRef.current;
    if (!e.isPaused) return;
    e.resume(performance.now());
    setBlurPaused(false);
    setVersion((v) => v + 1);
  }, []);

  // keyboard input
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      // a layout <select> keeps focus after use: typing goes to the session, not the select
      const sel = ev.target as HTMLElement | null;
      if (sel?.tagName === "SELECT" && typingKey(ev)) sel.blur();
      else if (isEditable(ev.target)) return;
      const e = engineRef.current;
      if (e.finished) return;
      if (ev.isComposing || ev.key === "Process") {
        ev.preventDefault();
        return;
      }
      const ctrl = ev.ctrlKey || ev.metaKey;
      // block browser shortcuts that would interfere with typing
      if (ctrl && (BLOCK_CTRL.has(ev.code) || ev.code === "Backspace")) ev.preventDefault();
      if (BLOCK_FN.has(ev.code) && (props.examMode || ev.code !== "F5")) ev.preventDefault();
      if (ev.code === "Tab" || ev.code === "Space" || ev.code === "Quote" || ev.code === "Slash" || ev.code === "Backspace" || ev.code === "Enter" || ev.code === "NumpadEnter") ev.preventDefault();
      if (ev.altKey && !ctrl) ev.preventDefault();
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();

      if (e.isPaused) {
        if (!ctrl && !ev.altKey && ev.key.length === 1) resume();
        return;
      }
      const t = performance.now();
      if (ev.code === "Backspace") {
        if (ctrl && ev.repeat) return;
        if (e.backspace(t, ctrl)) {
          playKey("correct");
          setVersion((v) => v + 1);
        }
        return;
      }
      if (ev.repeat) return; // auto-repeat must not create duplicate characters
      const token = tokenFromEvent(layout, ev);
      if (token === null) {
        if (def.inputMethod === "os" && ev.key.length === 1 && !ctrl) setLayoutWarn(true);
        return;
      }
      ev.preventDefault();
      if (def.inputMethod === "os" && /[^\x00-\x7F]/.test(ev.key)) setLayoutWarn(true);
      const expected = e.expected;
      const res = e.input(token, t);
      if (res.kind === "correct") {
        playKey(token === " " ? "space" : "correct");
        // Shift-side check (detectable finger usage)
        const k = keyForToken(layout, expected!);
        if (k?.shift && k.code !== "Space") {
          const want = recommendedShift(k.code);
          const leftHeld = pressedRef.current.has("ShiftLeft");
          const rightHeld = pressedRef.current.has("ShiftRight");
          if (((want === "ShiftRight" && leftHeld && !rightHeld) || (want === "ShiftLeft" && rightHeld && !leftHeld))) {
            fingerWarnings.current++;
            setHint({ kind: "warn", text: `Use ${want === "ShiftRight" ? "Right" : "Left"} Shift for keys typed by the ${want === "ShiftRight" ? "left" : "right"} hand.` });
          } else setHint(null);
        } else setHint(null);
      } else if (res.kind === "incorrect") {
        playKey("error");
        const exp = keyForToken(layout, res.expected);
        const pressedKey = KEY_BY_CODE[ev.code];
        const expLabel = res.expected === " " ? "Space" : res.expected === "\n" ? "Enter" : exp ? def.labels[exp.code]?.[exp.shift ? 1 : 0] ?? res.expected : res.expected;
        const gotLabel = token === " " ? "Space" : token === "\n" ? "Enter" : def.labels[ev.code]?.[ev.shiftKey ? 1 : 0] ?? token;
        const expFinger = exp ? FINGERS[KEY_BY_CODE[exp.code]?.finger ?? "TH"].name : "";
        const gotFinger = pressedKey ? FINGERS[pressedKey.finger].name : "";
        if (exp && pressedKey && KEY_BY_CODE[exp.code]?.finger !== pressedKey.finger) fingerWarnings.current++;
        setHint({ kind: "error", text: `Expected “${expLabel}” (${expFinger}${exp?.shift ? " + Shift" : ""}) — you pressed “${gotLabel}” (${gotFinger}).` });
        setFlash({ code: ev.code, kind: "error", id: t });
      }
      setVersion((v) => v + 1);
      props.onProgress?.(e, e.stats(t));
      if (e.finished) finish("complete");
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (isEditable(ev.target)) return;
      if (ev.key === "Alt") ev.preventDefault(); // stop Windows menu-bar focus
    };
    const onPaste = (ev: ClipboardEvent) => {
      if (!isEditable(ev.target) && props.blockPaste !== false) ev.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("paste", onPaste);
    };
  }, [layout, def, finish, resume, props.blockPaste, props.examMode, props.onProgress]);

  // pause when the window loses focus (keyup events are lost and the timer would be unfair)
  useEffect(() => {
    const onBlur = () => {
      const e = engineRef.current;
      if (e.started && !e.finished && !e.isPaused) {
        pause();
        setBlurPaused(true);
      }
    };
    const onVis = () => document.hidden && onBlur();
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pause]);

  // warn before leaving an exam in progress
  useEffect(() => {
    if (!props.examMode) return;
    const h = (ev: BeforeUnloadEvent) => {
      const e = engineRef.current;
      if (e.started && !e.finished) {
        ev.preventDefault();
        ev.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [props.examMode]);

  useEffect(() => {
    const h = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 220);
    return () => clearTimeout(t);
  }, [flash]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await container.current?.requestFullscreen();
    } catch {}
  };
  const restart = () => {
    if (props.onRestart) props.onRestart();
    engineRef.current = makeEngine();
    finishedRef.current = false;
    fingerWarnings.current = 0;
    setHint(null);
    setBlurPaused(false);
    setVersion((v) => v + 1);
  };

  const stats = engine.stats(now);
  const remaining = durationSec ? Math.max(0, durationSec * 1000 - engine.elapsed(now)) : null;
  const expected = engine.expected;
  const target = expected !== null ? keyForToken(layout, expected) : null;
  const targetCodes: string[] = [];
  const fingers: Finger[] = [];
  let caption = "";
  if (target && !engine.finished) {
    targetCodes.push(target.code);
    const tk = KEY_BY_CODE[target.code];
    if (tk) fingers.push(tk.finger);
    caption = tk ? FINGERS[tk.finger].name : "";
    if (target.shift) {
      const sh = recommendedShift(target.code);
      targetCodes.push(sh);
      fingers.push(KEY_BY_CODE[sh].finger);
      caption += ` + ${sh === "ShiftLeft" ? "Left" : "Right"} Shift (${FINGERS[KEY_BY_CODE[sh].finger].short})`;
    }
  }
  const expectedLabel = expected === null ? "" : expected === " " ? "Space" : expected === "\n" ? "Enter" : target ? def.labels[target.code]?.[target.shift ? 1 : 0] ?? expected : expected;

  return (
    <div ref={container} className={`flex flex-col gap-3 ${fullscreen ? "overflow-y-auto bg-slate-50 p-6 dark:bg-slate-950" : ""}`} data-testid="typing-session">
      <div className="no-print flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">{props.title}</div>
        {props.headerControls ?? <span className="badge bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{def.name}</span>}
        {kb.capsLock && <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">Caps Lock ON</span>}
        {engine.started && !engine.finished && (engine.isPaused ? <button className="btn-primary btn-sm" onClick={resume}>▶ Resume</button> : <button className="btn-secondary btn-sm" onClick={pause}>⏸ Pause</button>)}
        <button className="btn-secondary btn-sm" onClick={restart} title="Start again">↺ Restart</button>
        {props.allowFinishEarly && engine.started && !engine.finished && <button className="btn-secondary btn-sm" onClick={() => finish("stopped")}>■ Finish</button>}
        <button className="btn-secondary btn-sm" onClick={toggleFullscreen} title="Full screen">{fullscreen ? "⤡ Exit full screen" : "⤢ Full screen"}</button>
      </div>

      <StatsBar stats={stats} remainingMs={remaining} />

      <div className="relative" ref={textBox}>
        <TypingArea engine={engine} version={version} large={fullscreen} />
        {!engine.started && !engine.finished && (
          <div className="pointer-events-none absolute inset-x-0 -bottom-3 flex justify-center">
            <span className="rounded-full bg-brand-600 px-4 py-1 text-xs font-semibold text-white shadow-lg">Start typing to begin{durationSec ? " — the timer starts with your first key" : ""}</span>
          </div>
        )}
        {engine.isPaused && !engine.finished && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/85 backdrop-blur-sm dark:bg-slate-900/85">
            <div className="text-lg font-semibold">{blurPaused ? "Paused: the window lost focus" : "Paused"}</div>
            <button className="btn-primary" onClick={resume}>▶ Resume</button>
            <div className="muted text-xs">or press any letter key</div>
          </div>
        )}
      </div>

      <div className="flex min-h-6 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {!props.hideKeyStrip && <KeyStrip engine={engine} />}
        {expected !== null && !engine.finished && (
          <span className="muted">
            Next key: <kbd className="rounded-md border border-slate-300 bg-white px-2 py-0.5 font-semibold dark:border-slate-600 dark:bg-slate-800"><span className={def.language === "hi" && def.inputMethod !== "phonetic" ? "font-mangal" : ""}>{expectedLabel}</span></kbd> {caption && <>· <span className="font-medium text-slate-700 dark:text-slate-200">{caption}</span></>}
          </span>
        )}
        {hint && <span className={`animate-pop font-medium ${hint.kind === "error" ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`} role="alert">{hint.text}</span>}
        {layoutWarn && def.inputMethod === "os" && <span className="text-amber-600">Your system keyboard seems to be set to a non-English layout. Switch it to English (US) for this lesson.</span>}
      </div>

      {showKb && (
        <div ref={kbBox} className="no-print card grid items-center gap-4 p-4 lg:grid-cols-[1fr_240px]">
          <VirtualKeyboard layout={layout} pressed={kb.pressed} targets={targetCodes} flash={flash} variant={variant} capsLock={kb.capsLock} numLock={kb.numLock} maxHeight={kbFit?.maxHeight} />
          <div className="flex flex-col items-center justify-center gap-2" style={kbFit ? { maxHeight: Math.max(kbFit.maxHeight, 120) } : undefined}>
            <HandGuide fingers={fingers} caption={caption || "Fingers rest on the home row"} />
            {(!kbFit || kbFit.maxHeight >= 230) && <FingerLegend />}
          </div>
        </div>
      )}
      <div className="no-print flex flex-wrap gap-2 text-xs">
        <button className="btn-ghost btn-sm" onClick={() => setShowKb(!showKb)}>{showKb ? "Hide keyboard" : "Show keyboard"}</button>
        {showKb && (["full", "standard", "compact"] as KeyboardVariant[]).map((v) => (
          <button key={v} className={`btn-sm ${variant === v ? "btn-primary" : "btn-ghost"}`} onClick={() => setVariant(v)}>
            {v === "full" ? "Full keyboard" : v === "standard" ? "Without numpad" : "Compact"}
          </button>
        ))}
        {prepared.layout === "hi-krutidev" && <span className="muted self-center">{kruti ? "Showing Kruti Dev 010 font" : "Kruti Dev font not installed: showing Unicode (Mangal) text, same keys"}</span>}
      </div>
    </div>
  );
}
