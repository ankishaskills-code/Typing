"use client";
import { createContext, useContext, useEffect } from "react";

/**
 * Game toolbar (back link + language selector). The game page shows it above the game;
 * a game in progress can take the controls into its own header instead, to leave the
 * screen height to the on-screen keyboard.
 */
export const GameBarContext = createContext<{ controls: React.ReactNode; setInline: (inline: boolean) => void } | null>(null);

export function useInlineGameControls(active: boolean): React.ReactNode {
  const ctx = useContext(GameBarContext);
  const setInline = ctx?.setInline;
  useEffect(() => {
    if (!active || !setInline) return;
    setInline(true);
    return () => setInline(false);
  }, [active, setInline]);
  return active ? ctx?.controls ?? null : null;
}
