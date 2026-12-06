import { describe, it, expect } from "vitest";
import { inscriptEncode, inscriptDecode } from "@/typing/hindi/inscript";
import { krutiEncode, krutiDecode } from "@/typing/hindi/krutidev";
import { phoneticEncode, phoneticDecode } from "@/typing/hindi/phonetic";
import { LAYOUTS } from "@/typing/layouts";

const SAMPLE = [
  "भारत एक विशाल देश है।",
  "हिंदी हमारी राष्ट्रभाषा है और इसे करोड़ों लोग बोलते हैं।",
  "कार्यालय में सभी कर्मचारी समय पर उपस्थित रहें।",
  "विद्यार्थियों को प्रतिदिन अभ्यास करना चाहिए।",
  "स्वतंत्रता दिवस पर प्रधानमंत्री ने राष्ट्र को संबोधित किया।",
  "क्षमा, श्रम, ज्ञान, त्रिभुज, द्वार, शुद्ध, विद्या, रुपया, रूप",
  "पर्यावरण की सुरक्षा हम सबकी ज़िम्मेदारी है।",
  "कृषि, ऋषि, ऊपर, ऐनक, ओखली, औरत, अंगूर, ईश्वर, उत्तर",
  "स्त्री, धर्म, सूर्य, आर्थिक, निर्णय, कंप्यूटर, ट्रेन, ड्राइवर",
  "बच्चे, पढ़ाई, लड़का, सड़क, गई, नई, आइए, जाओ",
];

describe("InScript", () => {
  it("round-trips Unicode text", () => {
    for (const s of SAMPLE) expect(inscriptDecode(inscriptEncode(s))).toBe(s.normalize("NFC"));
  });
  it("uses the standard key positions", () => {
    expect(inscriptEncode("कि")).toBe("kf");
    expect(inscriptEncode("भारत")).toBe("Yejl");
  });
});

describe("Remington / Kruti Dev", () => {
  it("produces the typewriter key sequence (visual order)", () => {
    expect(krutiEncode("कि")).toBe("fd");
    expect(krutiEncode("कार्य")).toBe("dk;Z");
    expect(krutiEncode("भारत")).toBe("Hkkjr");
    expect(krutiEncode("स्थिति")).toBe("fLFkfr");
    expect(krutiEncode("प्रकाश")).toBe("izdk'k");
    expect(krutiEncode("क्षमा")).toBe("{kek");
    expect(krutiEncode("रुपया")).toBe("#i;k");
    expect(krutiEncode("ईश्वर")).toBe("bZ'oj");
    expect(krutiEncode("है।")).toBe("gSA");
  });
  it("decodes key sequences back to Unicode", () => {
    expect(krutiDecode("fd")).toBe("कि");
    expect(krutiDecode("dk;Z")).toBe("कार्य");
    expect(krutiDecode("fLFkfr")).toBe("स्थिति");
    expect(krutiDecode("Hkkjr ,d fo'kky ns'k gSA")).toBe("भारत एक विशाल देश है।");
  });
  it("round-trips sample passages", () => {
    for (const s of SAMPLE) {
      const expected = s.normalize("NFC").replace(/ँ/g, "ं");
      expect(krutiDecode(krutiEncode(s))).toBe(expected);
    }
  });
});

describe("Phonetic", () => {
  it("encodes common words", () => {
    expect(phoneticEncode("नमस्ते")).toBe("namaste");
    expect(phoneticEncode("कमल")).toBe("kamal");
    expect(phoneticEncode("हिंदी")).toBe("hiMdii");
    expect(phoneticDecode("bhaarat")).toBe("भारत");
  });
  it("round-trips sample passages", () => {
    for (const s of SAMPLE) expect(phoneticDecode(phoneticEncode(s))).toBe(s.normalize("NFC"));
  });
});

describe("prepare()", () => {
  it("InScript segments are grapheme clusters with key ranges", () => {
    const p = LAYOUTS["hi-inscript"].prepare("किताब");
    expect(p.keys).toBe("kfl" + "e" + "y");
    expect(p.segments.map((s) => s.text)).toEqual(["कि", "ता", "ब"]);
  });
  it("Remington segments are words", () => {
    const p = LAYOUTS["hi-remington"].prepare("भारत देश");
    expect(p.segments.map((s) => s.text)).toEqual(["भारत", " ", "देश"]);
    expect(p.keys).toBe("Hkkjr ns'k");
  });
});

describe("Kruti Dev font mode", () => {
  it("shows one Kruti glyph per keystroke and accepts Unicode or Kruti passages", async () => {
    const { prepareKrutiFallback } = await import("@/typing/layouts");
    const a = LAYOUTS["hi-krutidev"].prepare("भारत देश");
    expect(a.keys).toBe("Hkkjr ns'k");
    expect(a.segments.length).toBe(a.keys.length);
    expect(a.charLevel).toBe(true);
    const b = LAYOUTS["hi-krutidev"].prepare("Hkkjr ns'k");
    expect(b.keys).toBe(a.keys);
    const fb = prepareKrutiFallback(a);
    expect(fb.keys).toBe(a.keys);
    expect(fb.segments.map((s) => s.text)).toEqual(["भारत", " ", "देश"]);
  });
});
