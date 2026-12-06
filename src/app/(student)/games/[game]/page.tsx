"use client";
import { notFound, useSearchParams } from "next/navigation";
import { Suspense, use } from "react";
import { useApp } from "@/components/AppShell";
import { FallingWords } from "@/components/games/FallingWords";
import { QueueGame } from "@/components/games/QueueGame";
import { DailyChallenge, TypingRace } from "@/components/games/SessionGames";
import { Spinner } from "@/components/ui/bits";
import { isLayoutCode, type LayoutCode } from "@/typing/layouts";

function Game({ game }: { game: string }) {
  const sp = useSearchParams();
  const { student, settings, layouts } = useApp();
  const q = sp.get("layout");
  const fallback = (student?.preferred_layout ?? settings.default_layout ?? "en-qwerty") as LayoutCode;
  const layout = (q && isLayoutCode(q) && layouts.some((l) => l.code === q) ? q : fallback) as LayoutCode;
  switch (game) {
    case "race": return <TypingRace layout={layout} />;
    case "daily": return <DailyChallenge layout={layout} />;
    case "falling-words": return <FallingWords key={layout} layout={layout} />;
    case "word-challenge":
    case "time-attack":
    case "accuracy": return <QueueGame key={game + layout} mode={game} layout={layout} />;
    default: notFound();
  }
}

export default function GamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = use(params);
  return <Suspense fallback={<Spinner />}><Game game={game} /></Suspense>;
}
