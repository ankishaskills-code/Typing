"use client";
import { useEffect, useRef, useState } from "react";

export interface KeyboardState {
  pressed: Set<string>;
  capsLock: boolean;
  numLock: boolean;
}

/**
 * Tracks which physical keys (KeyboardEvent.code) are currently held down.
 * - Supports any number of simultaneous keys.
 * - Ignores auto-repeat (the key simply stays pressed).
 * - Clears everything when the window loses focus, because keyup events are lost then.
 * - Works around keys that never send keyup (PrintScreen) or lose it while Meta is held (macOS).
 */
export function useKeyboardState(enabled = true): KeyboardState {
  const [pressed, setPressed] = useState<Set<string>>(() => new Set());
  const [capsLock, setCaps] = useState(false);
  const [numLock, setNum] = useState(false);
  const ref = useRef(pressed);
  ref.current = pressed;

  useEffect(() => {
    if (!enabled) return;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const update = (fn: (s: Set<string>) => void) =>
      setPressed((prev) => {
        const next = new Set(prev);
        fn(next);
        return next;
      });
    const syncLocks = (e: KeyboardEvent) => {
      if (typeof e.getModifierState === "function") {
        setCaps(e.getModifierState("CapsLock"));
        setNum(e.getModifierState("NumLock"));
      }
    };
    const down = (e: KeyboardEvent) => {
      syncLocks(e);
      if (!e.code) return;
      if (e.repeat && ref.current.has(e.code)) return;
      update((s) => s.add(e.code));
      // safety: release a key if its keyup never arrives
      clearTimeout(timers.get(e.code));
      if (e.code === "PrintScreen") timers.set(e.code, setTimeout(() => update((s) => s.delete(e.code)), 200));
    };
    const up = (e: KeyboardEvent) => {
      syncLocks(e);
      if (!e.code) return;
      if (e.code === "PrintScreen" && !ref.current.has("PrintScreen")) {
        // Windows only sends keyup for PrintScreen: show a short press
        update((s) => s.add("PrintScreen"));
        setTimeout(() => update((s) => s.delete("PrintScreen")), 150);
        return;
      }
      update((s) => {
        s.delete(e.code);
        // on macOS keyup of other keys is swallowed while Meta is held
        if (e.code === "MetaLeft" || e.code === "MetaRight") for (const k of [...s]) if (!k.startsWith("Shift") && !k.startsWith("Control") && !k.startsWith("Alt")) s.delete(k);
      });
    };
    const clear = () => setPressed(new Set());
    const vis = () => document.hidden && clear();
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", vis);
      timers.forEach((t) => clearTimeout(t));
    };
  }, [enabled]);

  return { pressed, capsLock, numLock };
}
