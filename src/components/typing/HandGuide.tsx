"use client";
import { memo } from "react";
import { FINGERS, type Finger } from "@/typing/keyboard";

/** Two stylised hands; the fingers to use are filled with their finger colour. */
const LEFT: { f: Finger; x: number; y: number; h: number }[] = [
  { f: "LP", x: 22, y: 58, h: 62 },
  { f: "LR", x: 52, y: 34, h: 86 },
  { f: "LM", x: 82, y: 22, h: 98 },
  { f: "LI", x: 112, y: 34, h: 86 },
];
const RIGHT_MAP: Record<Finger, Finger> = { LP: "RP", LR: "RR", LM: "RM", LI: "RI", RI: "RI", RM: "RM", RR: "RR", RP: "RP", TH: "TH" };

function Hand({ side, active }: { side: "L" | "R"; active: Set<Finger> }) {
  const fingers = LEFT.map((d) => ({ ...d, f: side === "L" ? d.f : RIGHT_MAP[d.f] }));
  const thumbOn = active.has("TH");
  return (
    <g transform={side === "R" ? "translate(420,0) scale(-1,1)" : undefined}>
      <rect x="18" y="104" width="128" height="62" rx="28" className="fill-slate-200 stroke-slate-300 dark:fill-slate-700 dark:stroke-slate-600" />
      {fingers.map((d) => {
        const on = active.has(d.f);
        const c = FINGERS[d.f];
        return (
          <g key={d.f}>
            <rect x={d.x} y={d.y} width="26" height={d.h} rx="13" fill={on ? c.color : c.soft} stroke={c.color} strokeWidth={on ? 2.5 : 1.2} className="transition-all" />
            {on && <circle cx={d.x + 13} cy={d.y + 13} r="5" fill="#fff" />}
          </g>
        );
      })}
      <rect x="140" y="104" width="26" height="58" rx="13" transform="rotate(-38 153 133)" fill={thumbOn ? FINGERS.TH.color : FINGERS.TH.soft} stroke={FINGERS.TH.color} strokeWidth={thumbOn ? 2.5 : 1.2} />
    </g>
  );
}

export const HandGuide = memo(function HandGuide({ fingers, caption }: { fingers: Finger[]; caption?: string }) {
  const active = new Set(fingers);
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 420 175" className="h-auto w-full max-w-[340px]" role="img" aria-label={caption ?? "Finger guide"}>
        <Hand side="L" active={active} />
        <Hand side="R" active={active} />
      </svg>
      {caption && <div className="mt-1 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">{caption}</div>}
    </div>
  );
});

export function FingerLegend() {
  return (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px]">
      {(Object.keys(FINGERS) as Finger[]).map((f) => (
        <span key={f} className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: FINGERS[f].color }} />
          {FINGERS[f].short}
        </span>
      ))}
    </div>
  );
}
