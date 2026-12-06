"use client";
import { memo, useEffect, useRef, useState } from "react";
import { FINGERS, PHYSICAL_KEYS, type PhysicalKey } from "@/typing/keyboard";
import { LAYOUTS, type LayoutCode } from "@/typing/layouts";

export type KeyboardVariant = "full" | "standard" | "compact";

export interface VirtualKeyboardProps {
  layout: LayoutCode;
  pressed?: Set<string>;
  targets?: string[]; // codes to highlight as "press next"
  flash?: { code: string; kind: "ok" | "error"; id: number } | null;
  fingerColors?: boolean;
  variant?: KeyboardVariant;
  /** Largest height in px the keyboard may take (it shrinks its keys to fit). */
  maxHeight?: number;
  capsLock?: boolean;
  numLock?: boolean;
  heat?: Record<string, { value: number; title: string }>; // 0..1 error intensity
  selected?: Set<string>;
  onKeyClick?: (code: string) => void;
  maxUnit?: number;
}

const WIDTH = { full: 23, standard: 15, compact: 15 };
const MAIN_Y = 1.4;

function visible(k: PhysicalKey, v: KeyboardVariant) {
  if (v === "full") return true;
  if (v === "standard") return k.region === "main" || k.region === "function";
  return k.region === "main";
}

function heatColor(v: number) {
  // green -> amber -> red
  const h = 140 - Math.min(1, Math.max(0, v)) * 140;
  return `hsl(${h} 75% 45%)`;
}

/** Keyboard height in key units. */
export const rowsFor = (variant: KeyboardVariant) => 5 + MAIN_Y - (variant === "compact" ? MAIN_Y : 0);

export const VirtualKeyboard = memo(function VirtualKeyboard(p: VirtualKeyboardProps) {
  const variant = p.variant ?? "full";
  const wrap = useRef<HTMLDivElement>(null);
  const [u, setU] = useState(40);
  const def = LAYOUTS[p.layout];
  const hindi = def.language === "hi" && def.inputMethod !== "phonetic";
  const pressed = p.pressed ?? new Set<string>();
  const shiftHeld = pressed.has("ShiftLeft") || pressed.has("ShiftRight");
  const targets = new Set(p.targets ?? []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // key size follows the available width, and the available height when the caller limits it
    const byHeight = p.maxHeight ? p.maxHeight / rowsFor(variant) : Infinity;
    const ro = new ResizeObserver(([e]) => setU(Math.min(p.maxUnit ?? 62, byHeight, Math.max(18, e.contentRect.width / WIDTH[variant]))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [variant, p.maxUnit, p.maxHeight]);

  const keys = PHYSICAL_KEYS.filter((k) => visible(k, variant));
  const yOffset = variant === "compact" ? MAIN_Y : 0;
  const height = rowsFor(variant);
  const gap = Math.max(2, u * 0.07);

  return (
    <div ref={wrap} className="w-full min-w-0 select-none [contain:inline-size]" aria-label="On-screen keyboard">
      <div className="relative mx-auto" style={{ width: WIDTH[variant] * u, height: height * u, ["--u" as string]: `${u}px` }}>
        {keys.map((k) => {
          const f = FINGERS[k.finger];
          const labels = def.labels[k.code];
          const isPressed = pressed.has(k.code);
          const isTarget = targets.has(k.code);
          const flash = p.flash && p.flash.code === k.code ? p.flash : null;
          const heat = p.heat?.[k.code];
          const sel = p.selected?.has(k.code);
          const cls = ["vk-key", isPressed && "pressed", isTarget && !isPressed && "target", flash && (flash.kind === "error" ? "flash-error" : "flash-ok")].filter(Boolean).join(" ");
          const style: React.CSSProperties & Record<string, string | number | undefined> = {
            left: k.x * u + gap / 2,
            top: (k.y - yOffset) * u + gap / 2,
            width: k.w * u - gap,
            height: k.h * u - gap,
            "--finger-color": f.color,
            "--press-color": f.color,
            fontSize: u * 0.3,
            cursor: p.onKeyClick ? "pointer" : undefined,
          };
          if (heat) {
            style.background = heatColor(heat.value);
            style.color = "#fff";
          } else if (sel) {
            style.background = f.color;
            style.color = "#fff";
          } else if (p.fingerColors !== false && k.region === "main") {
            style.backgroundImage = `linear-gradient(180deg, ${f.soft}, ${f.soft})`;
            style.borderBottom = `${Math.max(2, u * 0.06)}px solid ${f.color}`;
          }
          let content: React.ReactNode;
          if (labels && k.code !== "Space") {
            const [n, s] = labels;
            const letter = /^[a-z]$/.test(n) && s === n.toUpperCase();
            if (letter && !hindi) {
              content = <span className="font-semibold" style={{ fontSize: u * 0.4 }}>{s}</span>;
            } else if (hindi) {
              content = (
                <>
                  <span className={`absolute top-[6%] left-[10%] ${shiftHeld ? "font-bold" : "opacity-60"} font-mangal`} style={{ fontSize: u * 0.27 }}>{s}</span>
                  <span className={`font-mangal ${shiftHeld ? "opacity-60" : "font-semibold"}`} style={{ fontSize: u * 0.42, marginTop: u * 0.12 }}>{n}</span>
                  <span className="absolute right-[8%] bottom-[4%] font-typing opacity-50" style={{ fontSize: u * 0.2 }}>{LAYOUTS["en-qwerty"].labels[k.code]?.[0]?.toUpperCase()}</span>
                </>
              );
            } else {
              content = (
                <>
                  <span className={shiftHeld ? "font-bold" : "opacity-60"} style={{ fontSize: u * 0.28 }}>{s}</span>
                  <span className={shiftHeld ? "opacity-60" : "font-semibold"} style={{ fontSize: u * 0.34 }}>{n}</span>
                </>
              );
            }
          } else {
            content = <span className="px-0.5 text-center font-medium" style={{ fontSize: Math.min(u * 0.26, (k.w * u) / Math.max(3, (k.label ?? "").length) * 1.25) }}>{k.label}</span>;
          }
          const led = (k.code === "CapsLock" && p.capsLock) || (k.code === "NumLock" && p.numLock);
          return (
            <div
              key={k.code}
              data-code={k.code}
              data-pressed={isPressed ? "true" : undefined}
              data-target={isTarget ? "true" : undefined}
              className={cls}
              style={style}
              title={heat?.title ?? `${k.code} – ${f.name}`}
              onClick={p.onKeyClick ? () => p.onKeyClick!(k.code) : undefined}
            >
              {content}
              {k.homing && <span className="absolute bottom-[12%] h-[3px] w-[28%] rounded bg-current opacity-50" />}
              {led && <span className="absolute top-[10%] right-[10%] h-[6px] w-[6px] rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />}
            </div>
          );
        })}
      </div>
    </div>
  );
});
