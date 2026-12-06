"use client";
import { use, useCallback, useEffect, useState } from "react";
import { TestRunner } from "@/components/TestRunner";
import { Spinner } from "@/components/ui/bits";
import { api } from "@/lib/client/api";
import type { LayoutCode } from "@/typing/layouts";

type Data = { test: { id: number; title: string; description: string | null; layout: string; duration_seconds: number; allow_backspace: number }; text: string };

export default function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => { api<Data>(`/api/tests/${id}`).then(setData).catch((e) => setError(e.message)); }, [id]);
  useEffect(load, [load]);
  if (error) return <div className="card card-pad text-rose-600">{error}</div>;
  if (!data) return <Spinner />;
  const t = data.test;
  return <TestRunner key={data.text.slice(0, 40)} text={data.text} layout={t.layout as LayoutCode} durationSec={t.duration_seconds} allowBackspace={!!t.allow_backspace} title={t.title} description={t.description} testId={t.id} onNewPassage={load} />;
}
