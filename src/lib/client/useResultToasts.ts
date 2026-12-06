"use client";
import { useCallback } from "react";
import { useToast } from "@/components/ui/Toast";
import type { RecordResponse } from "./record";

export function useResultToasts() {
  const toast = useToast();
  return useCallback(
    (res: { ok: true; data: RecordResponse } | { ok: false; queued?: true; skipped?: true }) => {
      if (!res.ok) {
        if ("queued" in res && res.queued) toast({ kind: "info", title: "Saved offline", body: "Your result will sync when you are back online." });
        return;
      }
      for (const a of res.data.newAchievements) toast({ kind: "success", icon: a.icon, title: `Achievement unlocked: ${a.name}`, body: a.description });
      if (res.data.completedAssignments) toast({ kind: "success", icon: "✅", title: `Assignment${res.data.completedAssignments > 1 ? "s" : ""} completed`, body: "Your teacher can see your progress." });
    },
    [toast],
  );
}
