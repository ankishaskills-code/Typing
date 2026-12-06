"use client";
import { useEffect } from "react";
import { flushQueue } from "@/lib/client/offline-queue";

/** Registers the service worker (offline lessons/practice) and syncs results recorded offline. */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    void flushQueue();
    const on = () => void flushQueue();
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, []);
  return null;
}
