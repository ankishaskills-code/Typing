"use client";
import { use } from "react";
import { ResultReport } from "@/components/ResultReport";

export default function StaffResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ResultReport id={id} staff />;
}
