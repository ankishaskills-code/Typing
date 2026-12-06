/**
 * Hindi Remington (typewriter) layout as used with the Kruti Dev 010 font.
 *
 * Kruti Dev is a legacy (non-Unicode) font: each ASCII key is drawn as a Devanagari glyph.
 * Typists therefore type in *visual* order: the short-i matra (ि, key "f") is typed BEFORE
 * the consonant, and the reph (र्, key "Z") is typed AFTER the consonant cluster.
 *
 *  - krutiEncode(unicode) -> the exact ASCII key sequence a Remington typist presses
 *  - krutiDecode(keys)    -> Unicode text (used to show what the student has typed)
 *
 * Only keys reachable on a standard keyboard are used (no Alt-codes). Two glyphs that
 * require Alt-codes in the font are substituted with the sequences typists commonly use:
 *   ऊ -> "mw" (उ + ू),   ॉ -> "kW" (ा + ॅ).   Chandrabindu (ँ) is typed as anusvara "a".
 */

const HALANT = "्";
const NUKTA = "़";
const REPH_MARK = "";

/** Full consonant -> keys */
const FULL: Record<string, string> = {
  क: "d", ख: "[k", ग: "x", घ: "?k", ङ: "³", च: "p", छ: "N", ज: "t", झ: ">", ञ: "¥",
  ट: "V", ठ: "B", ड: "M", ढ: "<", ण: ".k", त: "r", थ: "Fk", द: "n", ध: "/k", न: "u",
  प: "i", फ: "Q", ब: "c", भ: "Hk", म: "e", य: ";", र: "j", ल: "y", व: "o", श: "'k",
  ष: '"k', स: "l", ह: "g", ळ: "G",
};
/** Half (dead) consonant -> single key, where the font provides one */
const HALF: Record<string, string> = {
  क: "D", ख: "[", ग: "X", घ: "?", च: "P", ज: "T", ण: ".", त: "R", थ: "F", ध: "/",
  न: "U", प: "I", ब: "C", भ: "H", म: "E", ल: "Y", व: "O", श: "'", ष: '"', स: "L",
};
const MATRA: Record<string, string> = {
  "ा": "k", "ि": "f", "ी": "h", "ु": "q", "ू": "w", "ृ": "`", "े": "s", "ै": "S", "ो": "ks", "ौ": "kS",
  "ॉ": "kW", "ॅ": "W", "ॆ": "s", "ॊ": "ks",
};
const MODIFIER: Record<string, string> = { "ं": "a", "ँ": "a", "ः": "%" };
const VOWEL: Record<string, string> = {
  अ: "v", आ: "vk", इ: "b", ई: "bZ", उ: "m", ऊ: "mw", ऋ: "_", ए: ",", ऐ: ",s", ओ: "vks", औ: "vkS",
  ऑ: "vkW", ऍ: ",W",
};
const PUNCT: Record<string, string> = {
  "।": "A", ".": "-", ",": "]", "-": "&", "?": "\\", ";": "(", ":": "%", "‘": "^", "’": "*", "/": "@",
  "!": "!", " ": " ", "\n": "\n",
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
  "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9",
};
/** Conjuncts with dedicated keys: [unicode, keys when final, keys when half] */
const CONJUNCTS: [string, string, string][] = [
  ["क्ष", "{k", "{"],
  ["त्र", "=", "=~"],
  ["ज्ञ", "K", "K~"],
  ["श्र", "J", "J~"],
  ["द्ध", ")", ")~"],
  ["द्व", "}", "}~"],
  ["द्य", "|", "|~"],
];

const isConsonant = (c: string | undefined) => !!c && ((c >= "क" && c <= "ह") || c === "ळ");
const isMatra = (c: string | undefined) => !!c && c in MATRA;
const isSign = (c: string | undefined) => !!c && ((c >= "ा" && c <= "ौ") || c === "ॅ" || c === "ॉ" || c === "ँ" || c === "ं" || c === "ः" || c === NUKTA);

/** Only keys a standard keyboard can type are allowed in generated sequences. */
const typable = (s: string) => /^[\x20-\x7E\n]*$/.test(s);

const withNukta = (k: string) => (k.length === 2 && k.endsWith("k") ? k[0] + "+k" : k + "+");

function consonantKeys(c: string, nukta: boolean, half: boolean): string {
  const full = FULL[c];
  const fullOk = full !== undefined && typable(full);
  if (half) {
    const h = HALF[c];
    if (h !== undefined) return nukta ? h + "+" : h;
    if (!fullOk) return "";
    return (nukta ? withNukta(full) : full) + "~";
  }
  if (!fullOk) return "";
  return nukta ? withNukta(full) : full;
}

/** Encode Unicode Hindi text into the Remington/Kruti Dev keystroke sequence. */
export function krutiEncode(text: string): string {
  const s = [...text.normalize("NFC")];
  let out = "";
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (isConsonant(ch) || (ch === "र" && s[i + 1] === HALANT && isConsonant(s[i + 2]))) {
      // ---- consonant cluster ----
      let reph = false;
      if (ch === "र" && s[i + 1] === HALANT && isConsonant(s[i + 2])) {
        reph = true;
        i += 2;
      }
      const cons: { c: string; nukta: boolean }[] = [];
      let finalHalant = false;
      while (i < s.length && isConsonant(s[i])) {
        const c = s[i++];
        const nukta = s[i] === NUKTA;
        if (nukta) i++;
        cons.push({ c, nukta });
        if (s[i] === HALANT) {
          if (isConsonant(s[i + 1])) {
            i++;
            continue;
          }
          finalHalant = true;
          i++;
        }
        break;
      }
      const matras: string[] = [];
      while (i < s.length && isMatra(s[i])) matras.push(s[i++]);
      const mods: string[] = [];
      while (i < s.length && s[i] in MODIFIER) mods.push(s[i++]);

      // build consonant part
      let body = "";
      let j = 0;
      while (j < cons.length) {
        const isLastGroup = (len: number) => j + len >= cons.length && !finalHalant;
        let matched = false;
        for (const [uni, fullK, halfK] of CONJUNCTS) {
          const parts = [...uni].filter((x) => x !== HALANT);
          if (parts.every((p, idx) => cons[j + idx] && cons[j + idx].c === p && !cons[j + idx].nukta)) {
            body += isLastGroup(parts.length) ? fullK : halfK;
            j += parts.length;
            matched = true;
            break;
          }
        }
        if (matched) continue;
        const cur = cons[j];
        const next = cons[j + 1];
        // rakar: C + ् + र at the end of the cluster -> C keys + "z"
        if (next && next.c === "र" && !next.nukta && j + 2 === cons.length && !finalHalant) {
          body += consonantKeys(cur.c, cur.nukta, false) + "z";
          j += 2;
          continue;
        }
        const half = j < cons.length - 1 || finalHalant;
        body += consonantKeys(cur.c, cur.nukta, half);
        j++;
      }
      // रु / रू have dedicated keys
      if (cons.length === 1 && cons[0].c === "र" && !cons[0].nukta && !finalHalant && (matras[0] === "ु" || matras[0] === "ू")) {
        body = matras[0] === "ु" ? "#" : ":";
        matras.shift();
      }
      const pre = matras.includes("ि") ? "f" : "";
      const post = matras.filter((m) => m !== "ि").map((m) => MATRA[m]).join("");
      out += pre + body + post + (reph ? "Z" : "") + mods.map((m) => MODIFIER[m]).join("");
      continue;
    }
    if (ch in VOWEL) {
      out += VOWEL[ch];
      i++;
      while (i < s.length && s[i] in MODIFIER) out += MODIFIER[s[i++]];
      continue;
    }
    if (ch in MODIFIER) {
      out += MODIFIER[ch];
      i++;
      continue;
    }
    if (ch in PUNCT) out += PUNCT[ch];
    // anything else (quotes, latin letters, stray signs) cannot be typed on Remington: skipped
    i++;
  }
  return out;
}

/** Decoder table: key sequence -> Unicode. Longest sequences are matched first. */
const DECODE: Record<string, string> = {
  "[+k": "ख़", vkS: "औ", vks: "ओ", vkW: "ऑ",
  vk: "आ", bZ: "ई", mw: "ऊ", ",s": "ऐ", ",W": "ऍ", ks: "ो", kS: "ौ", kW: "ॉ",
  v: "अ", b: "इ", m: "उ", ",": "ए", _: "ऋ",
  k: "ा", h: "ी", q: "ु", w: "ू", "`": "ृ", s: "े", S: "ै", a: "ं", "%": "ः", W: "ॅ", "~": HALANT, "+": NUKTA,
  f: "ि", Z: REPH_MARK, z: "्र",
  d: "क", D: "क्", "[": "ख्", x: "ग", X: "ग्", "?": "घ्", p: "च", P: "च्", N: "छ", t: "ज", T: "ज्", ">": "झ",
  V: "ट", B: "ठ", M: "ड", "<": "ढ", ".": "ण्", r: "त", R: "त्", F: "थ्", n: "द", "/": "ध्", u: "न", U: "न्",
  i: "प", I: "प्", Q: "फ", c: "ब", C: "ब्", H: "भ्", e: "म", E: "म्", ";": "य", j: "र", y: "ल", Y: "ल्",
  G: "ळ", o: "व", O: "व्", "'": "श्", '"': "ष्", l: "स", L: "स्", g: "ह",
  "{": "क्ष्", K: "ज्ञ", "=": "त्र", J: "श्र", "}": "द्व", ")": "द्ध", "|": "द्य", "#": "रु", ":": "रू",
  A: "।", "-": ".", "&": "-", "]": ",", "\\": "?", "(": ";", "^": "‘", "*": "’", "@": "/",
};
const DECODE_KEYS = Object.keys(DECODE).sort((a, b) => b.length - a.length);
const MAX_LEN = Math.max(...DECODE_KEYS.map((k) => k.length));

/** Convert a Remington/Kruti Dev key sequence to Unicode. */
export function krutiDecode(keys: string): string {
  // 1. token replacement
  let u = "";
  let i = 0;
  outer: while (i < keys.length) {
    for (let len = Math.min(MAX_LEN, keys.length - i); len > 0; len--) {
      const piece = keys.substr(i, len);
      if (piece in DECODE) {
        u += DECODE[piece];
        i += len;
        continue outer;
      }
    }
    u += keys[i++];
  }
  // 2. half consonant + aa-stroke = full consonant (e.g. "[k" -> ख, "Rk" -> त)
  u = u.split(HALANT + "ा").join("");
  u = u.split(HALANT + NUKTA).join(NUKTA + HALANT);
  // 3. move pre-base ि after the consonant cluster that follows it
  const chars = [...u];
  for (let p = 0; p < chars.length; p++) {
    if (chars[p] !== "ि" || !isConsonant(chars[p + 1])) continue;
    let q = p + 1;
    for (;;) {
      q++; // past consonant
      if (chars[q] === NUKTA) q++;
      if (chars[q] === HALANT && isConsonant(chars[q + 1])) {
        q++;
        continue;
      }
      break;
    }
    chars.splice(p, 1);
    chars.splice(q - 1, 0, "ि");
    p = q - 1;
  }
  // 4. move reph (र्) before the consonant cluster it was typed after
  for (let p = 0; p < chars.length; p++) {
    if (chars[p] !== REPH_MARK) continue;
    let q = p - 1;
    while (q >= 0 && isSign(chars[q]) && chars[q] !== NUKTA) q--;
    if (q >= 0 && chars[q] === NUKTA) q--;
    if (q < 0 || !isConsonant(chars[q])) {
      chars.splice(p, 1, "र", HALANT);
      p++;
      continue;
    }
    for (;;) {
      if (chars[q - 1] === HALANT) {
        let r = q - 2;
        if (chars[r] === NUKTA) r--;
        if (isConsonant(chars[r])) {
          q = r;
          continue;
        }
      }
      break;
    }
    chars.splice(p, 1);
    chars.splice(q, 0, "र", HALANT);
    p++;
  }
  return chars.join("").normalize("NFC");
}

/** Glyph each key produces in the Kruti Dev font (for drawing the on-screen keyboard). */
export function krutiKeyLabel(key: string): string {
  const v = DECODE[key];
  if (v === undefined) return key;
  if (v === REPH_MARK) return "र्ˎ";
  return v;
}

/** The Unicode text a Remington typist will actually produce for `text` (after substitutions). */
export function krutiCanonical(text: string): string {
  return krutiDecode(krutiEncode(text));
}
