"use client";

import { useState } from "react";

function track(event) {
  try { window.pulseGoal?.(event); } catch {}
}

export default function WordDatasetActions({ file, guide, count, citation }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(citation);
      setMessage("Finding and source copied.");
      track("word_finding_copy");
    } catch {
      setMessage("Select and copy the text below.");
    }
  }
  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button onClick={copy} type="button" className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Copy finding and source</button>
        <a className="underline text-primary" href={file} download onClick={() => track("word_dataset_download")}>Download all {count} entries (CSV)</a>
        <a className="underline text-primary" href={guide}>Column guide and counting rules</a>
        <a className="underline text-primary" href="/data/love-by-verse.csv" onClick={() => track("love_evidence_download")}>Love by verse (CSV)</a>
      </div>
      <div role="status" className="mt-2 text-sm">{message}</div>
      {message.startsWith("Select") && <p className="select-all break-words text-sm">{citation}</p>}
    </>
  );
}
