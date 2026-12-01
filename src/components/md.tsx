// Minimal Markdown for lessons: paragraphs, **bold**, bullet and numbered lists, pipe tables.
import { Fragment } from "react";

function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? <strong key={i} className="font-semibold text-ink">{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>,
  );
}

/** Keep single line breaks inside a paragraph (used for formulas and worked examples). */
function lines_(ls: string[]) {
  return ls.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>);
}

export function Md({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\s*\n/);
  return (
    <div className="space-y-4 leading-relaxed text-black/80">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => l.trim().startsWith("|"))) {
          const rows = lines.filter((l) => !/^\|\s*-/.test(l.trim())).map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
          const [head, ...body] = rows;
          return (
            <div key={i} className="overflow-x-auto rounded-xl border border-black/10">
              <table className="w-full text-sm">
                <thead className="bg-black/[.03] text-start"><tr>{head.map((h, j) => <th key={j} className="px-3 py-2 text-start font-semibold">{inline(h)}</th>)}</tr></thead>
                <tbody className="divide-y divide-black/5">{body.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} className="px-3 py-2 align-top">{inline(c)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        const intro = lines.filter((l) => !/^\s*(-|\d+\.)\s/.test(l));
        const items = lines.filter((l) => /^\s*(-|\d+\.)\s/.test(l));
        if (items.length) {
          const ordered = /^\s*\d+\./.test(items[0]);
          const List = ordered ? "ol" : "ul";
          return (
            <div key={i} className="space-y-2">
              {intro.length > 0 && <p>{lines_(intro)}</p>}
              <List className={`space-y-1 ps-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-brand-500`}>
                {items.map((l, j) => <li key={j}>{inline(l.replace(/^\s*(-|\d+\.)\s/, ""))}</li>)}
              </List>
            </div>
          );
        }
        return <p key={i}>{lines_(lines)}</p>;
      })}
    </div>
  );
}
