"use client";
import { useMemo } from "react";

const COLORS = ["#f59e0b", "#ef4444", "#f97316", "#facc15", "#22c55e", "#3b66f5", "#ec4899"];
export const BLAST_MS = 750;

/**
 * Explosion shown where a word was finished: the word swells and fades while sparks fly out
 * and the points earned float up. Position it with the wrapper's className/style (its centre
 * is the blast centre); it removes nothing itself, the caller drops it after BLAST_MS.
 */
export function Blast({ text, points, fontClass = "", big = false, className = "", style }: {
  text: string; points?: number; fontClass?: string; big?: boolean; className?: string; style?: React.CSSProperties;
}) {
  const sparks = useMemo(() => {
    const n = big ? 18 : 14;
    return Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const dist = (big ? 70 : 45) + Math.random() * (big ? 70 : 45);
      return { dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist, size: (big ? 7 : 5) + Math.random() * 5, color: COLORS[i % COLORS.length], delay: Math.random() * 60 };
    });
  }, [big]);
  const ring = big ? 220 : 130;
  return (
    <div className={`pointer-events-none absolute ${className}`} style={style} aria-hidden="true" data-testid="word-blast">
      <span className="blast-ring absolute top-1/2 left-1/2 rounded-full border-4 border-amber-400" style={{ width: ring, height: ring, animation: `blast-ring ${BLAST_MS}ms ease-out forwards` }} />
      {sparks.map((p, i) => (
        <span
          key={i}
          className="blast-particle absolute top-1/2 left-1/2 rounded-full"
          style={{ width: p.size, height: p.size, background: p.color, boxShadow: `0 0 6px ${p.color}`, ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px`, animation: `blast-particle ${BLAST_MS}ms cubic-bezier(.15,.7,.3,1) ${p.delay}ms forwards` }}
        />
      ))}
      <span className={`relative block font-bold whitespace-nowrap text-amber-500 ${big ? "text-4xl md:text-5xl" : "text-xl"} ${fontClass}`} style={{ animation: `blast-word ${BLAST_MS}ms ease-out forwards` }}>{text}</span>
      {points ? <span className={`absolute left-1/2 font-black text-emerald-500 ${big ? "-top-8 text-lg" : "-top-5 text-sm"}`} style={{ animation: `blast-points ${BLAST_MS + 200}ms ease-out forwards` }}>+{points}</span> : null}
    </div>
  );
}
