"use client";
import Link from "next/link";
import { notFound, useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useState } from "react";
import { GameBarContext } from "@/components/games/GameBar";
import { useApp } from "@/components/AppShell";
import { FallingWords } from "@/components/games/FallingWords";
import { QueueGame } from "@/components/games/QueueGame";
import { DailyChallenge, TypingRace } from "@/components/games/SessionGames";
import { LayoutSelect } from "@/components/typing/LayoutSelect";
import { Spinner } from "@/components/ui/bits";
import { savePreferredLayout } from "@/lib/client/preferences";
import { isLayoutCode, type LayoutCode } from "@/typing/layouts";

function Game({ game }: { game: string }) {
  const sp = useSearchParams();
  const { student, settings, layouts } = useApp();
  const q = sp.get("layout");
  const fallback = (student?.preferred_layout ?? settings.default_layout ?? "en-qwerty") as LayoutCode;
  const layout = (q && isLayoutCode(q) && layouts.some((l) => l.code === q) ? q : fallback) as LayoutCode;
  const router = useRouter();
  const [inline, setInline] = useState(false);
  // switching language restarts the game in the new layout (keyboard, words and fonts)
  const change = (v: string) => {
    router.replace(`/games/${game}?layout=${v}`);
    void savePreferredLayout(v).then(() => router.refresh()).catch(() => {});
  };
  let view: React.ReactNode;
  switch (game) {
    case "race": view = <TypingRace key={layout} layout={layout} />; break;
    case "daily": view = <DailyChallenge key={layout} layout={layout} />; break;
    case "falling-words": view = <FallingWords key={layout} layout={layout} />; break;
    case "word-challenge":
    case "time-attack":
    case "accuracy": view = <QueueGame key={game + layout} mode={game} layout={layout} />; break;
    default: notFound();
  }
  const controls = (
    <>
      <Link href="/games" className="btn-secondary shrink-0 gap-1.5 px-4 py-2 text-sm font-semibold" data-testid="all-games">🎮 ← All games</Link>
      <label className="flex items-center gap-2 text-sm font-medium" htmlFor="game-layout">Language <span className="w-60 max-w-[60vw]"><LayoutSelect id="game-layout" value={layout} onChange={change} /></span></label>
    </>
  );
  return (
    <GameBarContext.Provider value={{ controls, setInline }}>
      <div className="space-y-3">
        {!inline && <div className="flex flex-wrap items-center justify-between gap-3">{controls}</div>}
        {view}
      </div>
    </GameBarContext.Provider>
  );
}

export default function GamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = use(params);
  return <Suspense fallback={<Spinner />}><Game game={game} /></Suspense>;
}
