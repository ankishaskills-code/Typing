/**
 * Keyboard layouts / input methods and conversion of a passage into the exact
 * keystroke sequence ("keys") the student must type.
 *
 * Every keystroke is represented as one character:
 *  - English layouts: the character itself (KeyboardEvent.key), "\n" for Enter.
 *  - Hindi layouts: the character the same physical key gives on US-QWERTY
 *    (derived from KeyboardEvent.code + Shift), so the OS layout does not matter.
 */
import { inscriptDecode, inscriptKeyFor, INSCRIPT_MAP } from "./hindi/inscript";
import { krutiDecode, krutiEncode, krutiKeyLabel } from "./hindi/krutidev";
import { phoneticDecode, phoneticEncode } from "./hindi/phonetic";

export type LayoutCode = "en-qwerty" | "en-dvorak" | "en-colemak" | "hi-inscript" | "hi-remington" | "hi-krutidev" | "hi-phonetic";

export const LAYOUT_CODES: LayoutCode[] = ["en-qwerty", "en-dvorak", "en-colemak", "hi-inscript", "hi-remington", "hi-krutidev", "hi-phonetic"];

/** Which font family a layout's text is shown in. */
export type TextFont = "english" | "mangal" | "krutidev";

/** code -> [normal, shifted] for US QWERTY */
export const QWERTY: Record<string, [string, string]> = {
  Backquote: ["`", "~"], Digit1: ["1", "!"], Digit2: ["2", "@"], Digit3: ["3", "#"], Digit4: ["4", "$"], Digit5: ["5", "%"],
  Digit6: ["6", "^"], Digit7: ["7", "&"], Digit8: ["8", "*"], Digit9: ["9", "("], Digit0: ["0", ")"], Minus: ["-", "_"], Equal: ["=", "+"],
  KeyQ: ["q", "Q"], KeyW: ["w", "W"], KeyE: ["e", "E"], KeyR: ["r", "R"], KeyT: ["t", "T"], KeyY: ["y", "Y"], KeyU: ["u", "U"],
  KeyI: ["i", "I"], KeyO: ["o", "O"], KeyP: ["p", "P"], BracketLeft: ["[", "{"], BracketRight: ["]", "}"], Backslash: ["\\", "|"],
  KeyA: ["a", "A"], KeyS: ["s", "S"], KeyD: ["d", "D"], KeyF: ["f", "F"], KeyG: ["g", "G"], KeyH: ["h", "H"], KeyJ: ["j", "J"],
  KeyK: ["k", "K"], KeyL: ["l", "L"], Semicolon: [";", ":"], Quote: ["'", '"'],
  KeyZ: ["z", "Z"], KeyX: ["x", "X"], KeyC: ["c", "C"], KeyV: ["v", "V"], KeyB: ["b", "B"], KeyN: ["n", "N"], KeyM: ["m", "M"],
  Comma: [",", "<"], Period: [".", ">"], Slash: ["/", "?"], Space: [" ", " "],
};

function remap(overrides: Record<string, [string, string] | string>): Record<string, [string, string]> {
  const out: Record<string, [string, string]> = { ...QWERTY };
  for (const [code, v] of Object.entries(overrides)) out[code] = typeof v === "string" ? [v, v.toUpperCase()] : v;
  return out;
}

const DVORAK = remap({
  Minus: ["[", "{"], Equal: ["]", "}"], KeyQ: ["'", '"'], KeyW: [",", "<"], KeyE: [".", ">"], KeyR: "p", KeyT: "y", KeyY: "f",
  KeyU: "g", KeyI: "c", KeyO: "r", KeyP: "l", BracketLeft: ["/", "?"], BracketRight: ["=", "+"], KeyA: "a", KeyS: "o", KeyD: "e",
  KeyF: "u", KeyG: "i", KeyH: "d", KeyJ: "h", KeyK: "t", KeyL: "n", Semicolon: "s", Quote: ["-", "_"], KeyZ: [";", ":"],
  KeyX: "q", KeyC: "j", KeyV: "k", KeyB: "x", KeyN: "b", KeyM: "m", Comma: "w", Period: "v", Slash: "z",
});
const COLEMAK = remap({
  KeyE: "f", KeyR: "p", KeyT: "g", KeyY: "j", KeyU: "l", KeyI: "u", KeyO: "y", KeyP: [";", ":"], KeyS: "r", KeyD: "s",
  KeyF: "t", KeyG: "d", KeyJ: "n", KeyK: "e", KeyL: "i", Semicolon: "o", KeyN: "k",
});

function labelsFrom(fn: (qwertyChar: string) => string): Record<string, [string, string]> {
  const out: Record<string, [string, string]> = {};
  for (const [code, [n, s]] of Object.entries(QWERTY)) out[code] = [fn(n), fn(s)];
  return out;
}

export interface Segment {
  text: string; // what is displayed
  start: number; // range in `keys`
  end: number;
}

export interface PreparedText {
  layout: LayoutCode;
  text: string;
  keys: string;
  segments: Segment[];
  /** true when one segment == one keystroke (English, Kruti Dev font display) */
  charLevel: boolean;
  font: TextFont;
}

export interface LayoutDef {
  code: LayoutCode;
  name: string;
  language: "en" | "hi";
  inputMethod: "os" | "inscript" | "remington" | "phonetic";
  description: string;
  /** characters shown on the virtual keyboard: code -> [normal, shift] */
  labels: Record<string, [string, string]>;
  /** map from a keystroke token to the physical key that produces it */
  keyMap: Record<string, [string, string]>;
  decode: (keys: string) => string;
  prepare: (text: string) => PreparedText;
  font: TextFont;
  fontClass: string;
}

const graphemes = (s: string): string[] => {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (!Seg) return [...s];
  return [...new Seg("hi", { granularity: "grapheme" }).segment(s)].map((x) => x.segment);
};

/** Normalise passage text: unify line endings, tabs->spaces, collapse trailing whitespace. */
export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/ /g, " ")
    .replace(/[ ]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .normalize("NFC");
}

function prepareEnglish(layout: LayoutCode, text: string): PreparedText {
  const t = normalizeText(text).replace(/[^\x20-\x7E\n]/g, "");
  const segments: Segment[] = [...t].map((ch, i) => ({ text: ch, start: i, end: i + 1 }));
  return { layout, text: t, keys: t, segments, charLevel: true, font: "english" };
}

function prepareInscript(text: string): PreparedText {
  const t = normalizeText(text);
  let keys = "";
  const segments: Segment[] = [];
  for (const g of graphemes(t)) {
    const start = keys.length;
    for (const cp of g) {
      const k = inscriptKeyFor(cp);
      if (k !== null) keys += k;
    }
    segments.push({ text: g, start, end: keys.length });
  }
  return { layout: "hi-inscript", text: t, keys, segments, charLevel: false, font: "mangal" };
}

function prepareWordwise(layout: LayoutCode, text: string, encode: (s: string) => string): PreparedText {
  const t = normalizeText(text);
  let keys = "";
  const segments: Segment[] = [];
  for (const part of t.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      for (const ch of part) {
        segments.push({ text: ch, start: keys.length, end: keys.length + 1 });
        keys += ch;
      }
      continue;
    }
    const start = keys.length;
    keys += encode(part);
    segments.push({ text: part, start, end: keys.length });
  }
  return { layout, text: t, keys, segments, charLevel: false, font: "mangal" };
}

/**
 * Kruti Dev display: the passage is shown as Kruti Dev 010 glyphs, i.e. the ASCII key
 * sequence itself rendered in that font. One segment == one keystroke, exactly as in
 * government typing tests. (If the font is unavailable the UI falls back to the
 * Unicode word-wise view of the same keys: see prepareKrutiFallback.)
 */
function prepareKrutiDev(text: string): PreparedText {
  const t = normalizeText(text);
  // Allow passages already written in Kruti Dev encoding (ASCII) as well as Unicode.
  // Words are converted one by one, so a text that mixes both encodings also works.
  const keys = /[\u0900-\u097F]/.test(t) ? t.split(/(\s+)/).map((w) => (/[\u0900-\u097F]/.test(w) ? krutiEncode(w) : w)).join("") : t;
  const segments: Segment[] = [...keys].map((ch, i) => ({ text: ch, start: i, end: i + 1 }));
  return { layout: "hi-krutidev", text: t, keys, segments, charLevel: true, font: "krutidev" };
}

/** Same keystrokes as Kruti Dev, displayed as Unicode words (used when the font is missing). */
export function prepareKrutiFallback(p: PreparedText): PreparedText {
  const unicode = krutiDecode(p.keys);
  const r = prepareWordwise("hi-krutidev", unicode, krutiEncode);
  return r.keys === p.keys ? r : { ...p, font: "mangal" };
}

const remingtonLabels = labelsFrom((c) => (c === " " ? " " : krutiKeyLabel(c)));
const inscriptLabels = labelsFrom((c) => INSCRIPT_MAP[c] ?? c);

export const LAYOUTS: Record<LayoutCode, LayoutDef> = {
  "en-qwerty": {
    code: "en-qwerty", name: "English (QWERTY)", language: "en", inputMethod: "os",
    description: "Standard US/UK QWERTY layout used on most computers.",
    labels: QWERTY, keyMap: QWERTY, decode: (k) => k, prepare: (t) => prepareEnglish("en-qwerty", t), font: "english", fontClass: "font-typing",
  },
  "en-dvorak": {
    code: "en-dvorak", name: "English (Dvorak)", language: "en", inputMethod: "os",
    description: "Dvorak Simplified Keyboard. Your operating system keyboard must also be set to Dvorak.",
    labels: DVORAK, keyMap: DVORAK, decode: (k) => k, prepare: (t) => prepareEnglish("en-dvorak", t), font: "english", fontClass: "font-typing",
  },
  "en-colemak": {
    code: "en-colemak", name: "English (Colemak)", language: "en", inputMethod: "os",
    description: "Colemak layout. Your operating system keyboard must also be set to Colemak.",
    labels: COLEMAK, keyMap: COLEMAK, decode: (k) => k, prepare: (t) => prepareEnglish("en-colemak", t), font: "english", fontClass: "font-typing",
  },
  "hi-inscript": {
    code: "hi-inscript", name: "Hindi Mangal – InScript (Unicode)", language: "hi", inputMethod: "inscript",
    description: "Government-standard InScript layout. Each key types one Unicode Devanagari character in spoken order (consonant, then matra).",
    labels: inscriptLabels, keyMap: QWERTY, decode: inscriptDecode, prepare: prepareInscript, font: "mangal", fontClass: "font-mangal",
  },
  "hi-remington": {
    code: "hi-remington", name: "Hindi Mangal – Remington GAIL (Unicode)", language: "hi", inputMethod: "remington",
    description: "Typewriter (Remington GAIL) key positions with Unicode output shown in the Mangal font. ि is typed before the consonant and reph (र्) after it.",
    labels: remingtonLabels, keyMap: QWERTY, decode: krutiDecode, prepare: (t) => prepareWordwise("hi-remington", t, krutiEncode), font: "mangal", fontClass: "font-mangal",
  },
  "hi-krutidev": {
    code: "hi-krutidev", name: "Hindi Kruti Dev 010 (Remington)", language: "hi", inputMethod: "remington",
    description: "Legacy Kruti Dev 010 font with the Remington typewriter layout, as used in SSC/state typing tests. Text is displayed in Kruti Dev glyphs.",
    labels: remingtonLabels, keyMap: QWERTY, decode: krutiDecode, prepare: prepareKrutiDev, font: "krutidev", fontClass: "font-krutidev",
  },
  "hi-phonetic": {
    code: "hi-phonetic", name: "Hindi Phonetic (Transliteration)", language: "hi", inputMethod: "phonetic",
    description: "Type Hindi using English letters as it sounds (namaste → नमस्ते). Not a keyboard layout: it is transliteration.",
    labels: QWERTY, keyMap: QWERTY, decode: phoneticDecode, prepare: (t) => prepareWordwise("hi-phonetic", t, phoneticEncode), font: "mangal", fontClass: "font-mangal",
  },
};

export function getLayout(code: string | null | undefined): LayoutDef {
  return LAYOUTS[(code as LayoutCode) ?? "en-qwerty"] ?? LAYOUTS["en-qwerty"];
}

export function isLayoutCode(code: string): code is LayoutCode {
  return (LAYOUT_CODES as string[]).includes(code);
}

/** Reverse lookup: keystroke token -> physical key code and whether Shift is required. */
const reverseCache = new Map<LayoutCode, Map<string, { code: string; shift: boolean }>>();
export function keyForToken(layout: LayoutCode, token: string): { code: string; shift: boolean } | null {
  if (token === "\n") return { code: "Enter", shift: false };
  if (token === " ") return { code: "Space", shift: false };
  let m = reverseCache.get(layout);
  if (!m) {
    m = new Map();
    for (const [code, [n, s]] of Object.entries(LAYOUTS[layout].keyMap)) {
      if (!m.has(n)) m.set(n, { code, shift: false });
      if (!m.has(s)) m.set(s, { code, shift: true });
    }
    reverseCache.set(layout, m);
  }
  return m.get(token) ?? null;
}

/**
 * Convert a keyboard event into a keystroke token for the layout, or null if the
 * key does not produce text (modifiers, navigation, function keys…).
 */
export function tokenFromEvent(layout: LayoutCode, e: { key: string; code: string; shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }): string | null {
  if (e.ctrlKey || e.metaKey) return null;
  if (e.code === "Enter" || e.code === "NumpadEnter") return "\n";
  const def = LAYOUTS[layout];
  if (def.inputMethod === "os") {
    if (e.altKey && e.key.length !== 1) return null;
    if (e.key.length === 1 && e.key >= " " && e.key <= "~") return e.key;
    return null;
  }
  if (e.altKey) return null;
  const pair = QWERTY[e.code];
  if (!pair) {
    // numeric keypad digits & symbols
    if (/^Numpad\d$/.test(e.code)) return e.code.slice(6);
    return null;
  }
  return e.shiftKey ? pair[1] : pair[0];
}

/** Label to show for a keystroke token (e.g. weak-key lists). */
export function tokenLabel(layout: LayoutCode, token: string): string {
  if (token === " ") return "Space";
  if (token === "\n") return "Enter";
  const def = LAYOUTS[layout];
  if (def.language === "en" || def.inputMethod === "phonetic") return token;
  const k = keyForToken(layout, token);
  if (!k) return token;
  const lbl = def.labels[k.code]?.[k.shift ? 1 : 0] ?? token;
  return `${lbl} (${token})`;
}
