/**
 * Physical keyboard geometry (ANSI 104-key) and touch-typing finger assignments.
 * Keys are identified by KeyboardEvent.code, which is layout-independent and
 * distinguishes left/right modifiers.
 */

export type Finger = "LP" | "LR" | "LM" | "LI" | "RI" | "RM" | "RR" | "RP" | "TH";

export const FINGERS: Record<Finger, { name: string; short: string; color: string; soft: string; hand: "L" | "R" | "B" }> = {
  LP: { name: "Left Little Finger", short: "L-Little", color: "#e11d48", soft: "rgba(225,29,72,0.16)", hand: "L" },
  LR: { name: "Left Ring Finger", short: "L-Ring", color: "#ea580c", soft: "rgba(234,88,12,0.16)", hand: "L" },
  LM: { name: "Left Middle Finger", short: "L-Middle", color: "#ca8a04", soft: "rgba(202,138,4,0.18)", hand: "L" },
  LI: { name: "Left Index Finger", short: "L-Index", color: "#16a34a", soft: "rgba(22,163,74,0.16)", hand: "L" },
  RI: { name: "Right Index Finger", short: "R-Index", color: "#0891b2", soft: "rgba(8,145,178,0.16)", hand: "R" },
  RM: { name: "Right Middle Finger", short: "R-Middle", color: "#2563eb", soft: "rgba(37,99,235,0.16)", hand: "R" },
  RR: { name: "Right Ring Finger", short: "R-Ring", color: "#7c3aed", soft: "rgba(124,58,237,0.16)", hand: "R" },
  RP: { name: "Right Little Finger", short: "R-Little", color: "#c026d3", soft: "rgba(192,38,211,0.16)", hand: "R" },
  TH: { name: "Thumbs (Spacebar)", short: "Thumbs", color: "#64748b", soft: "rgba(100,116,139,0.16)", hand: "B" },
};

export const FINGER_ORDER: Finger[] = ["LP", "LR", "LM", "LI", "TH", "RI", "RM", "RR", "RP"];

export interface PhysicalKey {
  code: string;
  x: number; // units from left
  y: number; // units from top
  w: number;
  h: number;
  label?: string; // fixed label for non-character keys
  region: "function" | "main" | "nav" | "numpad";
  finger: Finger;
  homing?: boolean; // tactile bump (F and J, Numpad5)
}

const FINGER_BY_CODE: Record<string, Finger> = {};
function assign(f: Finger, codes: string[]) {
  for (const c of codes) FINGER_BY_CODE[c] = f;
}
assign("LP", ["Escape", "F1", "Backquote", "Digit1", "Tab", "KeyQ", "CapsLock", "KeyA", "ShiftLeft", "KeyZ", "ControlLeft", "MetaLeft", "IntlBackslash"]);
assign("LR", ["F2", "Digit2", "KeyW", "KeyS", "KeyX"]);
assign("LM", ["F3", "Digit3", "KeyE", "KeyD", "KeyC"]);
assign("LI", ["F4", "F5", "Digit4", "Digit5", "KeyR", "KeyT", "KeyF", "KeyG", "KeyV", "KeyB"]);
assign("RI", ["F6", "F7", "Digit6", "Digit7", "KeyY", "KeyU", "KeyH", "KeyJ", "KeyN", "KeyM"]);
assign("RM", ["F8", "Digit8", "KeyI", "KeyK", "Comma"]);
assign("RR", ["F9", "Digit9", "KeyO", "KeyL", "Period"]);
assign("RP", ["F10", "F11", "F12", "Digit0", "Minus", "Equal", "Backspace", "KeyP", "BracketLeft", "BracketRight", "Backslash", "Semicolon", "Quote", "Enter", "Slash", "ShiftRight", "ControlRight", "MetaRight", "ContextMenu", "PrintScreen", "ScrollLock", "Pause"]);
assign("TH", ["Space", "AltLeft", "AltRight"]);
// Navigation cluster & arrows: right hand
assign("RI", ["Insert", "Delete", "ArrowLeft"]);
assign("RM", ["Home", "End", "ArrowUp", "ArrowDown"]);
assign("RR", ["PageUp", "PageDown", "ArrowRight"]);
// Numeric keypad: right hand, index on 4, middle on 5, ring on 6, little on +
assign("RI", ["NumLock", "Numpad7", "Numpad4", "Numpad1"]);
assign("RM", ["NumpadDivide", "Numpad8", "Numpad5", "Numpad2"]);
assign("RR", ["NumpadMultiply", "Numpad9", "Numpad6", "Numpad3", "NumpadDecimal"]);
assign("RP", ["NumpadSubtract", "NumpadAdd", "NumpadEnter"]);
assign("TH", ["Numpad0"]);

export function fingerForCode(code: string): Finger {
  return FINGER_BY_CODE[code] ?? "TH";
}

const keys: PhysicalKey[] = [];
function row(region: PhysicalKey["region"], y: number, startX: number, items: (string | [string, number] | [string, number, string] | number)[]) {
  let x = startX;
  for (const it of items) {
    if (typeof it === "number") {
      x += it; // gap
      continue;
    }
    const [code, w = 1, label] = typeof it === "string" ? [it, 1, undefined] : it;
    keys.push({ code, x, y, w, h: 1, label, region, finger: fingerForCode(code) });
    x += w;
  }
}

// Function row
row("function", 0, 0, [["Escape", 1, "Esc"], 1, ["F1", 1, "F1"], ["F2", 1, "F2"], ["F3", 1, "F3"], ["F4", 1, "F4"], 0.5, ["F5", 1, "F5"], ["F6", 1, "F6"], ["F7", 1, "F7"], ["F8", 1, "F8"], 0.5, ["F9", 1, "F9"], ["F10", 1, "F10"], ["F11", 1, "F11"], ["F12", 1, "F12"]]);
row("nav", 0, 15.5, [["PrintScreen", 1, "PrtSc"], ["ScrollLock", 1, "ScrLk"], ["Pause", 1, "Pause"]]);
// Main block
const Y = 1.4;
row("main", Y, 0, ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal", ["Backspace", 2, "Backspace"]]);
row("main", Y + 1, 0, [["Tab", 1.5, "Tab"], "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight", ["Backslash", 1.5]]);
row("main", Y + 2, 0, [["CapsLock", 1.75, "Caps Lock"], "KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote", ["Enter", 2.25, "Enter"]]);
row("main", Y + 3, 0, [["ShiftLeft", 2.25, "Shift"], "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash", ["ShiftRight", 2.75, "Shift"]]);
row("main", Y + 4, 0, [["ControlLeft", 1.25, "Ctrl"], ["MetaLeft", 1.25, "Win"], ["AltLeft", 1.25, "Alt"], ["Space", 6.25, ""], ["AltRight", 1.25, "Alt"], ["MetaRight", 1.25, "Win"], ["ContextMenu", 1.25, "Menu"], ["ControlRight", 1.25, "Ctrl"]]);
// Navigation cluster
row("nav", Y, 15.5, [["Insert", 1, "Ins"], ["Home", 1, "Home"], ["PageUp", 1, "PgUp"]]);
row("nav", Y + 1, 15.5, [["Delete", 1, "Del"], ["End", 1, "End"], ["PageDown", 1, "PgDn"]]);
row("nav", Y + 3, 16.5, [["ArrowUp", 1, "↑"]]);
row("nav", Y + 4, 15.5, [["ArrowLeft", 1, "←"], ["ArrowDown", 1, "↓"], ["ArrowRight", 1, "→"]]);
// Numeric keypad
row("numpad", Y, 19, [["NumLock", 1, "Num"], ["NumpadDivide", 1, "/"], ["NumpadMultiply", 1, "*"], ["NumpadSubtract", 1, "−"]]);
row("numpad", Y + 1, 19, [["Numpad7", 1, "7"], ["Numpad8", 1, "8"], ["Numpad9", 1, "9"]]);
row("numpad", Y + 2, 19, [["Numpad4", 1, "4"], ["Numpad5", 1, "5"], ["Numpad6", 1, "6"]]);
row("numpad", Y + 3, 19, [["Numpad1", 1, "1"], ["Numpad2", 1, "2"], ["Numpad3", 1, "3"]]);
row("numpad", Y + 4, 19, [["Numpad0", 2, "0"], ["NumpadDecimal", 1, "."]]);
keys.push({ code: "NumpadAdd", x: 22, y: Y + 1, w: 1, h: 2, label: "+", region: "numpad", finger: "RP" });
keys.push({ code: "NumpadEnter", x: 22, y: Y + 3, w: 1, h: 2, label: "Enter", region: "numpad", finger: "RP" });

for (const k of keys) if (k.code === "KeyF" || k.code === "KeyJ" || k.code === "Numpad5") k.homing = true;

export const PHYSICAL_KEYS: readonly PhysicalKey[] = keys;
export const KEY_BY_CODE: Record<string, PhysicalKey> = Object.fromEntries(keys.map((k) => [k.code, k]));

export const MODIFIER_CODES = new Set(["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight", "CapsLock"]);

export const ROW_CODES = {
  number: ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"],
  top: ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight", "Backslash"],
  home: ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"],
  bottom: ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash"],
};

/** Codes whose character output depends on the active layout (everything typable in the main block). */
export const CHAR_CODES = [...ROW_CODES.number, ...ROW_CODES.top, ...ROW_CODES.home, ...ROW_CODES.bottom, "Space"];

export function handOf(code: string): "L" | "R" | "B" {
  return FINGERS[fingerForCode(code)].hand;
}

/** The Shift key that should be used with a key: the one on the opposite hand. */
export function recommendedShift(code: string): "ShiftLeft" | "ShiftRight" {
  return handOf(code) === "L" ? "ShiftRight" : "ShiftLeft";
}
