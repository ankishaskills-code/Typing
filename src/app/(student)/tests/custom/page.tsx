"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { TestRunner } from "@/components/TestRunner";
import { Spinner } from "@/components/ui/bits";
import { api } from "@/lib/client/api";
import { getLayout, isLayoutCode } from "@/typing/layouts";
import { formatDuration } from "@/typing/metrics";

function Custom() {
  const sp = useSearchParams();
  const layoutParam = sp.get("layout") ?? "en-qwerty";
  const layout = isLayoutCode(layoutParam) ? layoutParam : "en-qwerty";
  const duration = Math.min(7200, Math.max(30, Math.round(Number(sp.get("duration")) || 60)));
  const backspace = sp.get("backspace") !== "0";
  const difficulty = sp.get("difficulty");
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    const q = new URLSearchParams({ layout, minChars: String(Math.min(60000, Math.max(800, duration * 12))) });
    if (difficulty) q.set("difficulty", difficulty);
    api<{ text: string }>(`/api/passages/random?${q}`).then((r) => setText(r.text)).catch((e) => setError(e.message));
  }, [layout, duration, difficulty]);
  useEffect(load, [load]);
  if (error) return <div className="card card-pad text-rose-600">{error}</div>;
  if (!text) return <Spinner />;
  const mins = duration / 60;
  const title = `${duration % 60 === 0 ? `${mins}-Minute` : formatDuration(duration * 1000)} ${getLayout(layout).name} Test`;
  return <TestRunner key={text.slice(0, 40)} text={text} layout={layout} durationSec={duration} allowBackspace={backspace} title={title} onNewPassage={load} />;
}

export default function CustomTestPage() {
  return <Suspense fallback={<Spinner />}><Custom /></Suspense>;
}
