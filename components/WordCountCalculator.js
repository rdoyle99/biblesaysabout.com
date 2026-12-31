"use client";

import { useRef, useState } from "react";
import { countRange } from "@/lib/wordCounts.mjs";

const fmt = n => n.toLocaleString("en-US");

export default function WordCountCalculator({ books, pageSize, otCount, speed }) {
  const last = books.length - 1;
  const [[start, end], setRange] = useState([0, last]);
  const [joined, setJoined] = useState(false);
  const used = useRef(false);
  function recordUse(control) {
    if (used.current || typeof window.pulseGoal !== "function") return;
    used.current = true;
    try { window.pulseGoal("word_count_compare", { control }); } catch {}
  }
  const counts = countRange(books, start, end, joined);
  const diff = counts.kjv - counts.web;
  const selected = start === end ? books[start].name : books[start].name + " to " + books[end].name;
  const presets = [
    ["Whole Bible", 0, last], ["Old Testament", 0, otCount - 1],
    ["New Testament", otCount, last], ["Four Gospels", otCount, books.findIndex(b => b.slug === "john")],
  ];
  return (
    <section id="compare" className="scroll-mt-24 rounded-xl border bg-card p-4 md:p-6">
      <h2 className="text-2xl font-bold">Compare word counts</h2>
      <p className="mt-2 text-muted-foreground">Choose a section or set the first and last books. For one book, choose it twice.</p>
      <div className="flex flex-wrap gap-2 my-4">
        {presets.map(([name, a, b]) => (
          <button type="button" key={name} aria-pressed={start === a && end === b}
            className="rounded-lg border px-3 min-h-11 text-sm font-medium hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            onClick={() => {
              if (start !== a || end !== b) { setRange([a, b]); recordUse("preset"); }
            }}>{name}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {["First book", "Last book"].map((label, i) => (
          <label key={label} className="min-w-0 text-sm font-medium">{label}
            <select className="block mt-1 w-full min-h-11 rounded-lg border bg-background px-2" value={i ? end : start}
              onChange={e => {
                const n = Number(e.target.value);
                recordUse("range");
                setRange(i ? [Math.min(start, n), n] : [n, Math.max(n, end)]);
              }}>
              {books.map((b, j) => <option key={b.slug} value={j}>{b.name}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label className="flex gap-2 items-center text-sm py-4">
        <input type="checkbox" checked={joined} onChange={e => { setJoined(e.target.checked); recordUse("hyphen"); }} className="size-5 shrink-0" />
        Count hyphenated words as one (for example, Beer-sheba)
      </label>
      <div aria-live="polite" aria-atomic="true" className="bg-muted/50 p-4 rounded-lg">
        <h3 className="font-semibold">{selected}</h3>
        <div className="grid gap-4 sm:grid-cols-2 mt-3">
          {["kjv", "web"].map(id => (
            <div key={id}>
              <p className="text-sm">{id === "kjv" ? "King James Version" : "World English Bible"}</p>
              <p className="text-2xl font-bold tabular-nums">{fmt(counts[id])} words</p>
              <p className="text-sm text-muted-foreground">About {fmt(Math.round(counts[id] / pageSize))} pages · {fmt(Math.round(counts[id] / speed))} min</p>
            </div>
          ))}
        </div>
        <p className="mt-4 border-t pt-3 text-sm font-medium">{diff === 0 ? "Both translations have the same word count." :
          `The ${diff > 0 ? "KJV" : "WEB"} has ${fmt(Math.abs(diff))} more ${Math.abs(diff) === 1 ? "word" : "words"} in this selection.`}</p>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Estimates use {pageSize} words per page and {speed} words per minute. The tables below always count hyphenated parts separately.</p>
    </section>
  );
}
