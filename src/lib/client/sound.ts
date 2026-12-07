"use client";
/** Synthesised key sounds (no audio files needed, works offline). */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem("tt-sound", on ? "1" : "0");
  } catch {}
}
export function isSoundEnabled(): boolean {
  try {
    const v = localStorage.getItem("tt-sound");
    if (v !== null) enabled = v === "1";
  } catch {}
  return enabled;
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function playKey(kind: "correct" | "error" | "space" | "complete" | "blast" = "correct") {
  if (!enabled) return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  if (kind === "blast") {
    // short "pop": a noise burst swept down through a low-pass filter, with a low thump
    const len = Math.floor(a.sampleRate * 0.28);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(240, t + 0.25);
    const g = a.createGain();
    g.gain.value = 0.45;
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
    tone(a, 90, t, 0.18, 0.18, "sine");
    tone(a, 880, t, 0.06, 0.05, "triangle");
    return;
  }
  if (kind === "complete") {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(a, f, t + i * 0.09, 0.12, 0.08, "sine"));
    return;
  }
  if (kind === "error") {
    tone(a, 140, t, 0.09, 0.12, "square");
    return;
  }
  // mechanical click: short filtered noise burst + body thump
  const len = Math.floor(a.sampleRate * 0.025);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = kind === "space" ? 1200 : 2600 + Math.random() * 600;
  const g = a.createGain();
  g.gain.value = 0.35;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
  tone(a, kind === "space" ? 110 : 180, t, 0.04, 0.05, "triangle");
}

function tone(a: AudioContext, freq: number, at: number, dur: number, vol: number, type: OscillatorType) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(a.destination);
  o.start(at);
  o.stop(at + dur + 0.02);
}
