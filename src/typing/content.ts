/**
 * Built-in practice content and drill generators (English and Hindi).
 * Everything is generated client-side so practice works offline.
 */
import { CHAR_CODES, ROW_CODES } from "./keyboard";
import { LAYOUTS, type LayoutCode } from "./layouts";

/** Deterministic PRNG (mulberry32) so the daily challenge is the same for everyone. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const dateSeed = (d = new Date()) => Number(`${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`);

const pick = <T,>(arr: readonly T[], r: () => number) => arr[Math.floor(r() * arr.length)];
export function shuffle<T>(arr: readonly T[], r: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const ENGLISH_WORDS = `the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us is was are been has had were said did made find long down very life still great mean old world same tell does set three small place show house home hand high keep last school never under name page answer study learn plant cover food sun four between state city tree cross farm hard start might story far sea draw left late run while press close night real few north open seem together next white children begin got walk example ease paper group always music those both mark often letter until mile river car feet care second book carry took science eat room friend began idea fish mountain stop once base hear horse cut sure watch color face wood main enough plain girl usual young ready above ever red list though feel talk bird soon body dog family direct pose leave song measure door product black short numeral class wind question happen complete ship area half rock order fire south problem piece told knew pass since top whole king space heard best hour better true during hundred five remember step early hold west ground interest reach fast verb sing listen six table travel less morning ten simple several vowel toward war lay against pattern slow center love person money serve appear road map rain rule govern pull cold notice voice energy hunt probable bed brother egg ride cell believe perhaps pick sudden count square reason length represent art subject region size vary settle speak weight general ice matter circle pair include divide syllable felt grand ball yet wave drop heart present heavy dance engine position arm wide sail material fraction forest sit race window store summer train sleep prove lone leg exercise wall catch mount wish sky board joy winter sat written wild instrument kept glass grass cow job edge sign visit past soft fun bright gas weather month million bear finish happy hope flower clothe strange gone trade melody trip office receive row mouth exact symbol die least trouble shout except wrote seed tone join suggest clean break lady yard rise bad blow oil blood touch grew cent mix team wire cost lost brown wear garden equal sent choose fell fit flow fair bank collect save control decimal`.split(/\s+/);

export const ENGLISH_SENTENCES = [
  "The quick brown fox jumps over the lazy dog.",
  "Practice makes a typist fast and accurate.",
  "Keep your fingers on the home row keys at all times.",
  "Look at the screen, not at the keyboard, while you type.",
  "Good posture helps you type for a long time without pain.",
  "Accuracy comes first; speed will follow with regular practice.",
  "Every expert was once a beginner who did not give up.",
  "The meeting has been moved to Monday at ten in the morning.",
  "Please submit your report before the end of the week.",
  "Our office will remain closed on the national holiday.",
  "A computer can do many tasks, but it needs clear instructions.",
  "Reading every day improves your vocabulary and your typing.",
  "She sells sea shells by the sea shore every summer.",
  "Pack my box with five dozen liquor jugs.",
  "How vexingly quick daft zebras jump!",
  "The five boxing wizards jump quickly.",
  "Small daily improvements lead to stunning results over time.",
  "Water is essential for all living things on our planet.",
  "The train to Delhi leaves the station at half past six.",
  "Technology has changed the way we learn and work.",
  "Do not press the keys too hard; a light touch is enough.",
  "Take a short break every thirty minutes to rest your hands.",
  "The library is open from nine in the morning to eight at night.",
  "Students should complete the lesson before taking the test.",
  "Saving a little money every month builds a secure future.",
  "Trees give us oxygen, shade, fruit and wood.",
  "A good typist uses all ten fingers without looking down.",
  "Clear communication is a valuable skill in every career.",
  "Kindly confirm your attendance by replying to this email.",
  "The results of the examination will be announced next week.",
];

export const HINDI_WORDS = `और का की के में है हैं को से पर यह वह एक भी नहीं तो ही था थी थे कर किया करना होना गया गई जाना आना दिन समय काम घर देश लोग बात हम तुम आप मैं वे सब कुछ बहुत अच्छा बड़ा छोटा नया पुराना पानी खाना भारत हिंदी भाषा राज्य सरकार शिक्षा विद्यालय छात्र शिक्षक पुस्तक कलम कागज़ कंप्यूटर टाइपिंग अभ्यास गति शुद्धता परीक्षा परिणाम कार्यालय अधिकारी कर्मचारी आवेदन पत्र सूचना विभाग जनता विकास योजना नीति समाज परिवार माता पिता भाई बहन मित्र जीवन प्रेम सत्य धर्म कर्म ज्ञान विज्ञान कला संगीत खेल स्वास्थ्य पर्यावरण प्रकृति वृक्ष नदी पर्वत समुद्र आकाश सूर्य चंद्रमा तारा वर्षा गर्मी सर्दी किसान मज़दूर व्यापार बाज़ार धन मूल्य सुबह शाम रात आज कल परसों सप्ताह महीना वर्ष न्याय अधिकार कर्तव्य स्वतंत्रता लोकतंत्र संविधान नागरिक चुनाव मतदान प्रधानमंत्री राष्ट्रपति मंत्री संसद`.split(/\s+/);

export const HINDI_SENTENCES = [
  "भारत एक विशाल और सुंदर देश है।",
  "हिंदी हमारी राजभाषा है।",
  "प्रतिदिन अभ्यास करने से टाइपिंग की गति बढ़ती है।",
  "सभी कर्मचारी समय पर कार्यालय पहुँचें।",
  "विद्यार्थियों को मन लगाकर पढ़ाई करनी चाहिए।",
  "स्वच्छता हम सबकी ज़िम्मेदारी है।",
  "पेड़ लगाना पर्यावरण की रक्षा का सबसे अच्छा उपाय है।",
  "किसान हमारे देश की रीढ़ हैं।",
  "समय का सदुपयोग सफलता की कुंजी है।",
  "परीक्षा का परिणाम अगले सप्ताह घोषित किया जाएगा।",
  "आवेदन पत्र के साथ सभी आवश्यक प्रमाण पत्र संलग्न करें।",
  "कंप्यूटर ने हमारे काम करने का तरीका बदल दिया है।",
  "स्वस्थ शरीर में ही स्वस्थ मन का निवास होता है।",
  "शिक्षा हर बच्चे का मौलिक अधिकार है।",
  "हमें अपने संविधान का सम्मान करना चाहिए।",
  "नदियों को प्रदूषण से बचाना आवश्यक है।",
  "मेहनत करने वालों की कभी हार नहीं होती।",
  "सूचना का अधिकार नागरिकों को सशक्त बनाता है।",
  "लोकतंत्र में जनता ही सर्वोपरि होती है।",
  "बड़ों का आदर करना हमारी संस्कृति है।",
];

export type PracticeMode =
  | "home-row" | "top-row" | "bottom-row" | "keys" | "weak-keys" | "words"
  | "sentences" | "paragraph" | "numbers" | "symbols" | "custom" | "random";

export const PRACTICE_MODES: { id: PracticeMode; name: string; description: string; icon: string }[] = [
  { id: "home-row", name: "Home Row", description: "ASDF JKL; – the foundation of touch typing", icon: "🏠" },
  { id: "top-row", name: "Top Row", description: "QWERTYUIOP with home-row anchors", icon: "⬆️" },
  { id: "bottom-row", name: "Bottom Row", description: "ZXCVBNM,./ with home-row anchors", icon: "⬇️" },
  { id: "keys", name: "Individual Keys", description: "Pick any keys on the keyboard and drill only those", icon: "🎯" },
  { id: "weak-keys", name: "Weak Keys", description: "Automatically targets the keys you miss most", icon: "🩹" },
  { id: "words", name: "Words", description: "Common words in random order", icon: "🔤" },
  { id: "sentences", name: "Sentences", description: "Complete sentences with punctuation", icon: "✍️" },
  { id: "paragraph", name: "Paragraph", description: "A full passage from the library", icon: "📄" },
  { id: "numbers", name: "Numbers", description: "Number row and numeric data", icon: "🔢" },
  { id: "symbols", name: "Symbols", description: "Punctuation and special characters", icon: "#️⃣" },
  { id: "custom", name: "Custom Text", description: "Paste or upload your own text", icon: "📋" },
  { id: "random", name: "Random Text", description: "A random mix of everything", icon: "🎲" },
];

const englishLetters = (codes: string[], layout: LayoutCode) =>
  codes.map((c) => LAYOUTS[layout].labels[c]?.[0]).filter((ch): ch is string => !!ch && ch !== " ");

/** Pseudo-word drill from a set of keystroke tokens. */
function tokenDrill(tokens: string[], words: number, r: () => number): string[] {
  const out: string[] = [];
  for (let i = 0; i < words; i++) {
    const len = 2 + Math.floor(r() * 4);
    let w = "";
    for (let j = 0; j < len; j++) w += pick(tokens, r);
    out.push(w);
  }
  return out;
}

/** Drill text for an arbitrary set of tokens (keys) in a layout. Returns text that prepare() accepts. */
export function drillForTokens(layout: LayoutCode, tokens: string[], words = 40, r: () => number = Math.random): string {
  const def = LAYOUTS[layout];
  const set = new Set(tokens.filter((t) => t !== " " && t !== "\n"));
  if (set.size === 0) return "";
  const toks = [...set];
  if (def.language === "en") {
    const real = ENGLISH_WORDS.filter((w) => [...w].every((c) => set.has(c)) && w.length > 1);
    const out: string[] = [];
    for (let i = 0; i < words; i++) {
      if (real.length >= 5 && r() < 0.5) out.push(pick(real, r));
      else out.push(tokenDrill(toks, 1, r)[0]);
    }
    return out.join(" ");
  }
  // Hindi: prefer real words whose keystrokes only use the chosen keys
  const real = HINDI_WORDS.filter((w) => {
    const k = def.prepare(w).keys;
    return k.length > 0 && [...k].every((c) => set.has(c));
  });
  if (real.length >= 6) return Array.from({ length: words }, () => pick(real, r)).join(" ");
  if (def.inputMethod === "inscript") return tokenDrill(toks, words, r).map((w) => def.decode(w)).join(" ");
  if (layout === "hi-krutidev") return tokenDrill(toks, words, r).join(" ");
  // phonetic / Mangal Remington cannot express arbitrary key strings: use words containing the keys
  const containing = HINDI_WORDS.filter((w) => [...def.prepare(w).keys].some((c) => set.has(c)));
  return Array.from({ length: words }, () => pick(containing.length ? containing : HINDI_WORDS, r)).join(" ");
}

export function rowTokens(layout: LayoutCode, row: "home" | "top" | "bottom"): string[] {
  const def = LAYOUTS[layout];
  const codes = ROW_CODES[row];
  const toks: string[] = [];
  for (const c of codes) {
    const pair = def.language === "en" ? def.labels[c] : def.keyMap[c];
    if (pair) toks.push(pair[0]);
  }
  if (row !== "home") {
    // anchor with a few home row keys
    for (const c of ["KeyF", "KeyJ"]) toks.push((def.language === "en" ? def.labels[c] : def.keyMap[c])[0]);
  }
  return toks;
}

export interface GenerateOptions {
  layout: LayoutCode;
  mode: PracticeMode;
  words?: number;
  tokens?: string[]; // for keys / weak-keys
  passages?: string[]; // for paragraph / random
  custom?: string;
  seed?: number;
}

export function generatePractice(o: GenerateOptions): string {
  const r = o.seed !== undefined ? rng(o.seed) : Math.random;
  const n = o.words ?? 40;
  const def = LAYOUTS[o.layout];
  const hindi = def.language === "hi";
  switch (o.mode) {
    case "home-row":
      return drillForTokens(o.layout, rowTokens(o.layout, "home"), n, r);
    case "top-row":
      return drillForTokens(o.layout, rowTokens(o.layout, "top"), n, r);
    case "bottom-row":
      return drillForTokens(o.layout, rowTokens(o.layout, "bottom"), n, r);
    case "keys":
    case "weak-keys":
      return drillForTokens(o.layout, o.tokens ?? [], n, r);
    case "words":
      return Array.from({ length: n }, () => pick(hindi ? HINDI_WORDS : ENGLISH_WORDS, r)).join(" ");
    case "sentences":
      return shuffle(hindi ? HINDI_SENTENCES : ENGLISH_SENTENCES, r).slice(0, Math.max(3, Math.round(n / 8))).join(" ");
    case "paragraph":
      return o.passages?.length ? pick(o.passages, r) : shuffle(hindi ? HINDI_SENTENCES : ENGLISH_SENTENCES, r).slice(0, 6).join(" ");
    case "numbers": {
      if (o.layout === "hi-inscript") {
        const d = "०१२३४५६७८९";
        return Array.from({ length: n }, () => Array.from({ length: 1 + Math.floor(r() * 4) }, () => pick([...d], r)).join("")).join(" ");
      }
      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        const k = r();
        if (k < 0.4) parts.push(String(Math.floor(r() * 1000)));
        else if (k < 0.6) parts.push(`${Math.floor(r() * 90 + 10)}.${Math.floor(r() * 90 + 10)}`);
        else if (k < 0.8 && !hindi) parts.push(`${Math.floor(r() * 28 + 1)}/${Math.floor(r() * 12 + 1)}/20${Math.floor(r() * 30 + 10)}`);
        else parts.push(String(Math.floor(r() * 100000)));
      }
      return parts.join(" ");
    }
    case "symbols": {
      if (hindi) return shuffle(HINDI_SENTENCES, r).slice(0, 4).join(" ");
      const sy = ["!", "@", "#", "$", "%", "^", "&", "*", "(", ")", "-", "_", "=", "+", "[", "]", "{", "}", ";", ":", "'", '"', ",", ".", "<", ">", "/", "?", "\\", "|", "`", "~"];
      const out: string[] = [];
      for (let i = 0; i < n; i++) {
        const w = pick(ENGLISH_WORDS, r);
        const k = r();
        if (k < 0.3) out.push(`(${w})`);
        else if (k < 0.5) out.push(`"${w}"`);
        else if (k < 0.7) out.push(`${w}${pick(sy, r)}`);
        else out.push(`${pick(sy, r)}${pick(sy, r)}${pick(sy, r)}`);
      }
      return out.join(" ");
    }
    case "custom":
      return o.custom ?? "";
    case "random":
    default: {
      const pool = hindi ? [...HINDI_SENTENCES, ...HINDI_WORDS] : [...ENGLISH_SENTENCES, ...ENGLISH_WORDS];
      const extra = o.passages?.length ? [pick(o.passages, r)] : [];
      return [...extra, ...Array.from({ length: Math.round(n / 4) }, () => pick(pool, r))].join(" ").slice(0, 1200);
    }
  }
}

/** All typable keystroke tokens of a layout, for the "pick keys" selector. */
export function selectableKeys(layout: LayoutCode): { code: string; token: string; label: string }[] {
  const def = LAYOUTS[layout];
  const out: { code: string; token: string; label: string }[] = [];
  for (const code of CHAR_CODES) {
    if (code === "Space") continue;
    const pair = def.keyMap[code];
    const lbl = def.labels[code];
    if (!pair) continue;
    out.push({ code, token: pair[0], label: lbl?.[0] ?? pair[0] });
  }
  return out;
}

/** Word list used by games, per layout family. */
export function gameWords(layout: LayoutCode, maxLen = 99): string[] {
  const list = LAYOUTS[layout].language === "hi" ? HINDI_WORDS : ENGLISH_WORDS;
  return list.filter((w) => [...w].length <= maxLen && w.length > 1);
}
