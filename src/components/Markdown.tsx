/** Tiny, safe renderer for lesson instructions: paragraphs, "- " bullets and **bold**. No HTML is injected. */
function inline(s: string, key: string) {
  return s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={key + i}>{part.slice(2, -2)}</strong> : <span key={key + i}>{part}</span>,
  );
}

export function Markdown({ text, className = "" }: { text: string; className?: string }) {
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = (k: number) => {
    if (bullets.length) {
      blocks.push(<ul key={"u" + k} className="ml-5 list-disc space-y-1">{bullets.map((b, i) => <li key={i}>{inline(b, `b${k}-${i}`)}</li>)}</ul>);
      bullets = [];
    }
  };
  text.split("\n").forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith("- ")) bullets.push(t.slice(2));
    else {
      flush(i);
      if (t) blocks.push(<p key={i}>{inline(t, `p${i}`)}</p>);
    }
  });
  flush(-1);
  return <div className={`space-y-2 text-sm leading-relaxed ${className}`}>{blocks}</div>;
}
