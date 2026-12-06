"use client";
/**
 * Detect whether a font is installed by measuring text width against fallbacks.
 * (document.fonts.check() returns true for any unavailable local font in some browsers.)
 */
const cache = new Map<string, boolean>();

export function isFontInstalled(family: string): boolean {
  if (typeof document === "undefined") return false;
  if (cache.has(family)) return cache.get(family)!;
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d");
  if (!c) return false;
  const sample = "dkZ;Z fLFkfr Hkkjr mmmmmmmmmmlli 0123";
  let installed = false;
  for (const base of ["monospace", "serif", "sans-serif"]) {
    c.font = `40px ${base}`;
    const w0 = c.measureText(sample).width;
    c.font = `40px "${family}", ${base}`;
    if (c.measureText(sample).width !== w0) {
      installed = true;
      break;
    }
  }
  cache.set(family, installed);
  return installed;
}

export const KRUTI_DEV_FAMILIES = ["Kruti Dev 010", "KrutiDev010", "Kruti Dev 010 Regular"];
export function krutiDevAvailable(): boolean {
  return KRUTI_DEV_FAMILIES.some(isFontInstalled);
}
export function mangalAvailable(): boolean {
  return isFontInstalled("Mangal");
}
