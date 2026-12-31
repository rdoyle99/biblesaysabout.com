"use client";

import { useRef, useState } from "react";
import { psalmEntry } from "@/lib/psalmHeadings.mjs";

export default function PsalmHeadings({ data, total }) {
  const picker = useRef(null);
  const [number, setNumber] = useState(23);
  const entry = psalmEntry(data, number, total);
  return (
    <div className="rounded-xl border bg-card p-5">
      <label className="font-medium">Look up a Psalm
        <select ref={picker} className="ml-3 rounded-lg border bg-background p-2" value={number}
          onChange={e => setNumber(Number(e.target.value))}>
          {Array.from({ length: total }, (_, i) => <option key={i} value={i + 1}>Psalm {i + 1}</option>)}
        </select>
      </label>
      <div aria-live="polite" className="my-5 border-l-2 border-primary pl-4">
        <h3 className="font-semibold">Psalm {number} · KJV heading</h3>
        {entry.heading ? <p className="scripture-text text-lg leading-relaxed my-2">{entry.heading}</p>
          : <p className="my-2">This Psalm has no heading in the KJV. The text here gives no author credit.</p>}
        {entry.heading && !entry.groups.length && <p>This heading gives no credit to any of the seven names or groups below.</p>}
        <a className="text-primary underline underline-offset-4" href={`#chapter-${number}`}>Go to Psalm {number} in the chapter reader</a>
      </div>
      <h3 className="font-semibold">Which Psalms are linked to each name?</h3>
      <p className="text-sm text-muted-foreground my-2">Open a list and choose a number to check its heading. Psalm 88 appears in two lists.</p>
      {data.byName.map(group => (
        <details key={group.who} className="border-t py-2">
          <summary className="cursor-pointer py-1 font-medium">{group.who} ({group.psalms})</summary>
          <div className="flex flex-wrap gap-2 py-2">
            {group.list.map(n => <button type="button" key={n} aria-label={`Show Psalm ${n}`} aria-pressed={n === number}
              className="min-w-11 min-h-11 border rounded-lg tabular-nums hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              onClick={() => {
                setNumber(n);
                picker.current.focus({ preventScroll: true });
                picker.current.scrollIntoView({ block: "center" });
              }}>{n}</button>)}
          </div>
        </details>
      ))}
    </div>
  );
}
