/**
 * Hindi InScript (Government of India standard, "Devanagari - INSCRIPT" on Windows,
 * "Hindi - InScript" on macOS/Linux). Produces Unicode text directly.
 *
 * Keys are expressed as the character the same physical key produces on a US QWERTY
 * keyboard; the app reads KeyboardEvent.code so the student's OS layout does not matter.
 */

export const INSCRIPT_MAP: Record<string, string> = {
  "`": "ॊ", "~": "ऒ", "1": "१", "!": "ऍ", "2": "२", "@": "ॅ", "3": "३", "#": "्र", "4": "४", $: "र्",
  "5": "५", "%": "ज्ञ", "6": "६", "^": "त्र", "7": "७", "&": "क्ष", "8": "८", "*": "श्र", "9": "९", "(": "(",
  "0": "०", ")": ")", "-": "-", _: "ः", "=": "ृ", "+": "ऋ",
  q: "ौ", Q: "औ", w: "ै", W: "ऐ", e: "ा", E: "आ", r: "ी", R: "ई", t: "ू", T: "ऊ",
  y: "ब", Y: "भ", u: "ह", U: "ङ", i: "ग", I: "घ", o: "द", O: "ध", p: "ज", P: "झ",
  "[": "ड", "{": "ढ", "]": "़", "}": "ञ", "\\": "ॉ", "|": "ऑ",
  a: "ो", A: "ओ", s: "े", S: "ए", d: "्", D: "अ", f: "ि", F: "इ", g: "ु", G: "उ",
  h: "प", H: "फ", j: "र", J: "ऱ", k: "क", K: "ख", l: "त", L: "थ", ";": "च", ":": "छ", "'": "ट", '"': "ठ",
  z: "ॆ", Z: "ऎ", x: "ं", X: "ँ", c: "म", C: "ण", v: "न", V: "ऩ", b: "व", B: "ऴ",
  n: "ल", N: "ळ", m: "स", M: "श", ",": ",", "<": "ष", ".": ".", ">": "।", "/": "य", "?": "य़",
  " ": " ", "\n": "\n",
};

/** Reverse map: single Unicode code point -> key. Multi-codepoint keys (क्ष, त्र…) are typed as their parts. */
const REVERSE: Record<string, string> = {};
for (const [key, out] of Object.entries(INSCRIPT_MAP)) {
  if ([...out].length === 1 && !(out in REVERSE)) REVERSE[out] = key;
}
// Precomposed nukta letters decompose under NFC (composition exclusions), so they are covered.

export function inscriptKeyFor(ch: string): string | null {
  return REVERSE[ch] ?? null;
}

export function inscriptDecode(keys: string): string {
  let out = "";
  for (const k of keys) out += INSCRIPT_MAP[k] ?? k;
  return out;
}

/** Keys for a run of Unicode text; characters that cannot be typed in InScript are skipped. */
export function inscriptEncode(text: string): string {
  let keys = "";
  for (const ch of text.normalize("NFC")) {
    const k = REVERSE[ch];
    if (k !== undefined) keys += k;
  }
  return keys;
}
