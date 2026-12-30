"use client";

/*
 * WHY
 * The stats looked clickable because readers expect to see evidence.
 * Keep counts rendered in the HTML and open the references in place.
 * No Bible text or full concordance travels in the initial client props.
 * Each tile sets a translation and a starting form.
 * The book tile links to the existing book ranking.
 * Changing a form clears books that may no longer have matches.
 * A new selection cancels the old request, including during pagination.
 * A failed request can be retried without leaving the page.
 * Show the accepted form alongside its matching verse.
 * Preserve verbatim wording in both public domain translations.
 * Keep the static comparison and first and last verses below the reader
 * so a reader can check the answer even without JavaScript.
 * Only the data request depends on the interactive controls.
 */
import { matchLabel, readerChange } from "@/lib/wordMatches.mjs";
import { trackStudioGoal } from "@/lib/studio/trackClient";
import { useEffect, useRef, useState } from "react";

export default function WordReader({ slug, stats, forms }) {
  const [selection, setSelection] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const panel = useRef(null);
  function choose(next) {
    setLoading(!!next);
    if (!next || next.version !== selection?.version) setResult(null);
    setSelection(next);
  }
  useEffect(() => {
    if (!selection) return;
    const controller = new AbortController();
    const { version, form, book, page } = selection;
    const query = new URLSearchParams({ word: slug, version, page });
    if (form !== "") query.set("form", form);
    if (book !== "") query.set("book", book);
    if (selection.event === "word_reader_open") panel.current.scrollIntoView({ block: "nearest" });
    fetch("/api/word-matches?" + query, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(data => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setResult(data);
        trackStudioGoal(selection.event, { skipServer: true, meta: { slug, version } });
      })
      .catch(() => { if (!controller.signal.aborted) { setLoading(false); setResult(old => ({ books: old?.books, error: true })); } });
    return () => controller.abort();
  }, [selection, slug]);

  const { version, form, book, page } = selection || {};
  const paging = result?.verses > result?.size && (
    <div className="flex gap-4 items-center my-4">
      {[-1, 1].map(step => <button key={step} className="border rounded-lg p-2 disabled:opacity-40"
        disabled={loading || page + step < 0 || (page + step) * result.size >= result.verses}
        onClick={() => {
          choose(readerChange(selection, { page: page + step }));
          panel.current.focus({ preventScroll: true });
          panel.current.scrollIntoView({ block: "start" });
        }}>{step < 0 ? "Previous" : "Next"}</button>)}
      <span className="text-sm">{page + 1} of {Math.ceil(result.verses / result.size)}</span>
    </div>
  );
  return (
    <>
      <p className="mb-3 font-medium">Choose a count to see the verses behind it.</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((s, i) => {
          const empty = s.value === "0";
          const style = "rounded-xl border bg-card p-4 text-left hover:border-primary aria-expanded:ring-2 aria-expanded:ring-primary";
          const content = <>
            <span className="block text-2xl md:text-3xl font-bold tabular-nums">{s.value}</span>
            <span className={`block text-sm font-medium mt-1 ${empty ? "" : "text-primary underline underline-offset-4"}`}>{s.label}</span>
            <span className="block text-xs text-muted-foreground mt-2">{s.note}</span>
          </>;
          if (empty) return <div key={s.label} className="rounded-xl border bg-card p-4">{content}</div>;
          if (s.href) return <a key={s.label} className={style} href={s.href}>{content}</a>;
          return <button key={s.label} type="button" aria-expanded={selection?.tile === i}
            aria-controls="word-reader" onClick={() => choose(selection?.tile === i ? null : {
              tile: i, event: "word_reader_open", version: s.version, form: s.exact ? "0" : "", book: "", page: 0,
            })} className={style}>{content}</button>;
        })}
      </div>
      <div id="word-reader" ref={panel} tabIndex={-1} hidden={!selection} className="mt-5 rounded-xl bg-card border p-4 scroll-mt-24">
        {selection && <>
          <h2 className="font-semibold text-xl mb-3">{version.toUpperCase()} matches</h2>
          <div className="flex gap-3 flex-wrap">
            <label className="max-w-full">Form
              <select className="block border rounded-lg p-2 max-w-full" value={form}
                onChange={e => choose(readerChange(selection, { form: e.target.value }))}>
                <option value="">All forms</option>
                {forms[version].map((name, i) => name && <option key={i} value={i}>{name}</option>)}
              </select>
            </label>
            {result?.books && <label>Book
              <select className="block border rounded-lg p-2" value={book}
                onChange={e => choose(readerChange(selection, { book: e.target.value }))}>
                <option value="">All books</option>
                {Object.entries(result.books).map(([i, name]) => <option key={i} value={i}>{name}</option>)}
              </select>
            </label>}
          </div>
          <div role="status" className="my-4">
            {loading || !result ? "Finding verses…" : result.error ?
              <>Couldn’t load the verses. <button className="underline" onClick={() => choose({ ...selection })}>Try again</button></> :
              <>{result.uses.toLocaleString("en-US")} {result.uses === 1 ? "use" : "uses"} in {result.verses.toLocaleString("en-US")} {result.verses === 1 ? "verse" : "verses"}</>}
          </div>
          {result?.rows?.length > 0 && <>
            <p className="text-sm text-muted-foreground">{version === "kjv" ? "King James Version (KJV)" : "World English Bible (WEB)"}</p>
            {paging}
            <ol aria-busy={loading} className="divide-y aria-busy:invisible">
              {result.rows.map(row => <li key={row.ref} className="py-4">
                <h3 className="font-semibold">{row.ref} <span className="font-normal text-primary"> · {matchLabel(row.matches)}</span></h3>
                <p className="scripture-text mt-2 leading-loose">{row.text}</p>
              </li>)}
            </ol>
            {paging}
          </>}
          <button className="underline" onClick={() => choose(null)}>Close verses</button>
        </>}
      </div>
    </>
  );
}
