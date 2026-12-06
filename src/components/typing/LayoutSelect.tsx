"use client";
import { useApp } from "@/components/AppShell";

export function LayoutSelect({ value, onChange, id = "layout", only }: { value: string; onChange: (v: string) => void; id?: string; only?: "en" | "hi" }) {
  const { layouts } = useApp();
  const list = layouts.filter((l) => !only || l.language === only);
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <optgroup label="English">
        {list.filter((l) => l.language === "en").map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
      </optgroup>
      <optgroup label="Hindi (Mangal / Kruti Dev)">
        {list.filter((l) => l.language === "hi").map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
      </optgroup>
    </select>
  );
}
