"use client";
import { useEffect, useState } from "react";
import { StudentReport, type DashboardData } from "@/components/StudentReport";
import { Spinner } from "@/components/ui/bits";
import { api } from "@/lib/client/api";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [layout, setLayout] = useState<string | undefined>();
  const [error, setError] = useState("");
  useEffect(() => {
    api<DashboardData>(`/api/dashboard${layout ? `?layout=${layout}` : ""}`).then(setData).catch((e) => setError(e.message));
  }, [layout]);
  if (error) return <div className="card card-pad text-rose-600">{error}</div>;
  if (!data) return <Spinner />;
  return <StudentReport data={data} onLayout={setLayout} />;
}
