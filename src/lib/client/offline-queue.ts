"use client";
/**
 * Results recorded while offline are queued in localStorage and sent when the
 * connection returns, so lessons and practice keep working without network.
 */
const KEY = "tt-pending-sessions";

type Pending = { id: string; body: unknown; at: number };

function read(): Pending[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}
function write(items: Pending[]) {
  localStorage.setItem(KEY, JSON.stringify(items.slice(-200)));
}

export function pendingCount() {
  return typeof window === "undefined" ? 0 : read().length;
}

export async function submitSession<T>(body: unknown): Promise<{ ok: true; data: T } | { ok: false; queued: true }> {
  try {
    const res = await fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
    if (res.ok) {
      void flushQueue();
      return { ok: true, data: (await res.json()) as T };
    }
    if (res.status >= 400 && res.status < 500) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error ?? "Could not save result");
    }
    throw new TypeError("server unavailable");
  } catch (e) {
    if (e instanceof TypeError) {
      write([...read(), { id: crypto.randomUUID(), body, at: Date.now() }]);
      return { ok: false, queued: true };
    }
    throw e;
  }
}

let flushing = false;
export async function flushQueue() {
  if (flushing || typeof window === "undefined" || !navigator.onLine) return;
  flushing = true;
  try {
    let items = read();
    for (const it of [...items]) {
      try {
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...(it.body as object), offlineRecordedAt: it.at }),
          credentials: "same-origin",
        });
        if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401)) {
          items = items.filter((x) => x.id !== it.id);
          write(items);
        } else break;
      } catch {
        break;
      }
    }
  } finally {
    flushing = false;
  }
}
