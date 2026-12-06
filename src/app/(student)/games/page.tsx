"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppShell";
import { GAME_INFO } from "@/components/games/common";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { PageHeader } from "@/components/ui/bits";
import { api } from "@/lib/client/api";
import { savePreferredLayout } from "@/lib/client/preferences";
import type { GameName } from "@/lib/client/game";

type Summary = { mine: { game: string; best: number; plays: number; level: number }[]; myDailyBest: number | null; today: string };

export default function GamesPage() {
  const { student, settings } = useApp();
  const [layout, setLayout] = useState(student?.preferred_layout ?? settings.default_layout ?? "en-qwerty");
  const [s, setS] = useState<Summary | null>(null);
  const router = useRouter();
  useEffect(() => {
    api<Summary>("/api/games/summary").then(setS).catch(() => setS(null));
  }, []);
  // keep in step when the language is changed elsewhere (header switcher, profile)
  useEffect(() => { if (student?.preferred_layout) setLayout(student.preferred_layout); }, [student?.preferred_layout]);
  const change = (v: string) => {
    setLayout(v);
    void savePreferredLayout(v).then(() => router.refresh()).catch(() => {});
  };
  return (
    <div>
      <PageHeader
        title="Typing Games"
        subtitle="Build speed and accuracy while you play. Every game saves your score and counts towards your practice time."
        actions={<div className="w-64"><label className="label" htmlFor="layout">Play with</label><LayoutSelect value={layout} onChange={change} /></div>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(Object.keys(GAME_INFO) as GameName[]).map((g) => {
          const info = GAME_INFO[g];
          const mine = s?.mine.find((m) => m.game === g);
          return (
            <Link key={g} href={`/games/${g}?layout=${layout}`} className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lg" data-testid={`game-${g}`}>
              <div className="flex items-center gap-3">
                <span className="text-4xl">{info.icon}</span>
                <div>
                  <div className="text-lg font-bold group-hover:text-brand-600">{info.name}</div>
                  <div className="muted text-sm">{info.blurb}</div>
                </div>
              </div>
              <div className="muted mt-4 flex gap-4 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                {mine ? (<><span>Best <b className="text-slate-800 dark:text-slate-100">{mine.best.toLocaleString()}</b></span><span>Played {mine.plays}×</span><span>Max level {mine.level}</span></>) : <span>Not played yet</span>}
                {g === "daily" && s && <span className="ml-auto">{s.myDailyBest !== null ? `Today: ${s.myDailyBest}` : "Not played today"}</span>}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
