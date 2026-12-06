/**
 * Hindi Phonetic typing (ITRANS-style transliteration).
 *
 * Unlike InScript (one physical key = one Devanagari character), phonetic typing means
 * typing Roman letters that *sound* like the Hindi word: "namaste" -> नमस्ते.
 * This module implements a deterministic, documented scheme so the expected keystrokes
 * for any passage are unambiguous:
 *
 *   Vowels:  a आ=aa इ=i ई=ii उ=u ऊ=uu ऋ=Ri ए=e ऐ=ai ओ=o औ=au ऑ=O
 *   Consonants: k kh g gh ~N | ch chh j jh ~n | T Th D Dh N | t th d dh n | p ph b bh m
 *               y r l v sh Sh s h L | nukta: q K G z f Rr Rrh Y
 *   Signs: ं=M  ँ=MM  ः=H   explicit virama=^   separator=_   ।=|
 *   A consonant followed by another consonant forms a conjunct (क्ष = kSh).
 *   A word-final consonant keeps its inherent vowel silent (कमल = kamal).
 *   Convenience input: x = क्ष, w = व.
 */

const VIRAMA = "्";

const CONSONANTS: [string, string][] = [
  ["k", "क"], ["kh", "ख"], ["g", "ग"], ["gh", "घ"], ["~N", "ङ"],
  ["ch", "च"], ["chh", "छ"], ["j", "ज"], ["jh", "झ"], ["~n", "ञ"],
  ["T", "ट"], ["Th", "ठ"], ["D", "ड"], ["Dh", "ढ"], ["N", "ण"],
  ["t", "त"], ["th", "थ"], ["d", "द"], ["dh", "ध"], ["n", "न"],
  ["p", "प"], ["ph", "फ"], ["b", "ब"], ["bh", "भ"], ["m", "म"],
  ["y", "य"], ["r", "र"], ["l", "ल"], ["v", "व"], ["sh", "श"], ["Sh", "ष"], ["s", "स"], ["h", "ह"], ["L", "ळ"],
  ["q", "क़"], ["K", "ख़"], ["G", "ग़"], ["z", "ज़"], ["f", "फ़"], ["Rr", "ड़"], ["Rrh", "ढ़"], ["Y", "य़"],
];
const VOWELS: [string, string, string][] = [
  // roman, independent, matra
  ["a", "अ", ""], ["aa", "आ", "ा"], ["i", "इ", "ि"], ["ii", "ई", "ी"], ["u", "उ", "ु"], ["uu", "ऊ", "ू"],
  ["Ri", "ऋ", "ृ"], ["e", "ए", "े"], ["ai", "ऐ", "ै"], ["o", "ओ", "ो"], ["au", "औ", "ौ"], ["O", "ऑ", "ॉ"],
];
const MODS: [string, string][] = [["M", "ं"], ["MM", "ँ"], ["H", "ः"]];

type Tok = { r: string; kind: "C" | "V" | "M" | "VIR" | "SEP" | "P"; dev: string; matra?: string };

const TOKENS: Tok[] = [
  ...CONSONANTS.map(([r, dev]) => ({ r, kind: "C" as const, dev: dev.normalize("NFC") })),
  { r: "x", kind: "C", dev: "क्ष" } as Tok,
  { r: "w", kind: "C", dev: "व" } as Tok,
  ...VOWELS.map(([r, dev, matra]) => ({ r, kind: "V" as const, dev, matra })),
  ...MODS.map(([r, dev]) => ({ r, kind: "M" as const, dev })),
  { r: "^", kind: "VIR", dev: VIRAMA } as Tok,
  { r: "_", kind: "SEP", dev: "" } as Tok,
  { r: "|", kind: "P", dev: "।" } as Tok,
].sort((a, b) => b.r.length - a.r.length);

function tokenize(roman: string): (Tok | string)[] {
  const out: (Tok | string)[] = [];
  let i = 0;
  outer: while (i < roman.length) {
    for (const t of TOKENS) {
      if (roman.startsWith(t.r, i)) {
        out.push(t);
        i += t.r.length;
        continue outer;
      }
    }
    out.push(roman[i++]);
  }
  return out;
}

/** Roman keystrokes -> Devanagari */
export function phoneticDecode(roman: string): string {
  let out = "";
  let pending = false; // last output was a consonant still carrying its inherent vowel
  for (const t of tokenize(roman)) {
    if (typeof t === "string") {
      pending = false;
      out += t;
      continue;
    }
    switch (t.kind) {
      case "C":
        if (pending) out += VIRAMA;
        out += t.dev;
        pending = true;
        break;
      case "V":
        out += pending ? t.matra : t.dev;
        pending = false;
        break;
      case "VIR":
        if (pending) out += VIRAMA;
        pending = false;
        break;
      case "SEP":
        pending = false;
        break;
      default:
        out += t.dev;
        pending = false;
    }
  }
  return out.normalize("NFC");
}

const CONS_REV = new Map<string, string>();
for (const [r, dev] of CONSONANTS) CONS_REV.set(dev.normalize("NFC"), r);
const VOWEL_REV = new Map<string, string>();
const MATRA_REV = new Map<string, string>();
for (const [r, dev, matra] of VOWELS) {
  VOWEL_REV.set(dev, r);
  if (matra) MATRA_REV.set(matra, r);
}
const MOD_REV = new Map(MODS.map(([r, d]) => [d, r]));
const DIGITS: Record<string, string> = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };

const isCons = (c: string | undefined) => !!c && ((c >= "क" && c <= "ह") || c === "ळ");

/** Devanagari -> the Roman keystrokes the student must type. */
export function phoneticEncode(text: string): string {
  const s = [...text.normalize("NFC")];
  let out = "";
  let lastWasVowelSound = false; // output so far ends with a vowel (so a following independent vowel needs "_")
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (isCons(ch)) {
      let dev = ch;
      if (s[i + 1] === "़") {
        dev = (ch + "़").normalize("NFC");
        i++;
      }
      const r = CONS_REV.get(dev) ?? CONS_REV.get(ch) ?? "";
      out += r;
      const next = s[i + 1];
      if (next === VIRAMA) {
        i++;
        const after = s[i + 1];
        if (isCons(after)) {
          // conjunct: make sure "r + next" is not read as a different consonant (e.g. k+h = kh)
          const nextR = CONS_REV.get(after) ?? "";
          const t = tokenize(r + nextR);
          if (typeof t[0] === "string" || t[0].r !== r) out += "^";
        } else {
          out += "^";
        }
        lastWasVowelSound = false;
      } else if (next !== undefined && MATRA_REV.has(next)) {
        out += MATRA_REV.get(next);
        i++;
        lastWasVowelSound = true;
      } else if (next !== undefined && (isCons(next) || VOWEL_REV.has(next) || MOD_REV.has(next))) {
        out += "a";
        lastWasVowelSound = true;
      } else {
        // word-final: inherent vowel is silent
        lastWasVowelSound = false;
      }
      continue;
    }
    if (VOWEL_REV.has(ch)) {
      if (lastWasVowelSound) out += "_";
      out += VOWEL_REV.get(ch);
      lastWasVowelSound = true;
      continue;
    }
    if (MOD_REV.has(ch)) {
      out += MOD_REV.get(ch);
      lastWasVowelSound = false;
      continue;
    }
    lastWasVowelSound = false;
    if (ch === "।") out += "|";
    else if (ch in DIGITS) out += DIGITS[ch];
    else if (/^[\x20-\x7E\n]$/.test(ch) && !/[A-Za-z^_|~]/.test(ch)) out += ch;
    // other characters cannot be typed in this scheme and are skipped
  }
  return out;
}
