"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Loader2, Sparkles } from "lucide-react";
import { matchStoryContextForPage } from "@/lib/studio/config";
import { trackStudioGoal } from "@/lib/studio/trackClient";

export default function BookChapterExplorer({ bookSlug, bookName, perChapter, chapterWords = [] }) {
  const [openChapter, setOpenChapter] = useState(null);
  const [chapterCache, setChapterCache] = useState({});
  const [loadingChapter, setLoadingChapter] = useState(null);
  const [translation, setTranslation] = useState("KJV");

  const maxVerses = Math.max(...perChapter, 1);

  const toggleChapter = async (chNum) => {
    if (openChapter === chNum) {
      setOpenChapter(null);
      return;
    }
    setOpenChapter(chNum);
    if (chapterCache[chNum]) return;

    setLoadingChapter(chNum);
    try {
      const res = await fetch(
        `/api/chapter?book=${encodeURIComponent(bookSlug)}&chapter=${chNum}`
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.verses) {
        setChapterCache((prev) => ({ ...prev, [chNum]: data.verses }));
      }
    } finally {
      setLoadingChapter(null);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground mb-3">
        Click any chapter row below to read its full King James Version and World English Bible text.
      </p>
      {perChapter.map((verseCount, idx) => {
        const chNum = idx + 1;
        const isOpen = openChapter === chNum;
        const wordsCount = chapterWords[idx];
        const loadedVerses = chapterCache[chNum];

        return (
          <div
            key={chNum}
            id={`chapter-${chNum}`}
            className="rounded-lg border bg-card transition-colors overflow-hidden"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleChapter(chNum)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm text-left hover:bg-muted/50 transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="w-28 shrink-0 font-medium text-foreground flex items-center gap-1.5">
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 text-primary shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
                <span>Chapter {chNum}</span>
              </span>

              <span className="flex-1 h-3.5 rounded bg-muted overflow-hidden block">
                <span
                  className="h-full rounded bg-primary/75 block"
                  style={{ width: `${Math.max(2, (verseCount / maxVerses) * 100)}%` }}
                />
              </span>

              <span className="w-36 shrink-0 text-right tabular-nums text-xs text-muted-foreground">
                <strong className="text-foreground font-semibold">{verseCount}</strong>{" "}
                {verseCount === 1 ? "verse" : "verses"}
                {wordsCount ? ` · ${wordsCount.toLocaleString("en-US")}w` : ""}
              </span>
            </button>

            {isOpen ? (
              <div className="border-t bg-muted/20 px-4 py-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b">
                  <h3 className="font-semibold text-sm text-foreground">
                    {bookName} {chNum} ({verseCount} verses)
                  </h3>
                  <div className="inline-flex items-center rounded-md border bg-background p-0.5 text-xs">
                    {["KJV", "WEB"].map((tr) => (
                      <button
                        key={tr}
                        type="button"
                        onClick={() => setTranslation(tr)}
                        className={`px-2.5 py-1 rounded font-medium transition-colors ${
                          translation === tr
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tr}
                      </button>
                    ))}
                  </div>
                </div>

                {loadingChapter === chNum ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading {bookName} {chNum}...</span>
                  </div>
                ) : loadedVerses?.length ? (
                  <div className="max-h-96 overflow-y-auto pr-1 space-y-2.5">
                    {loadedVerses.map((v) => {
                      const body = translation === "KJV" ? v.kjv : v.web;
                      return (
                        <div
                          key={v.verse}
                          className="group flex items-start justify-between gap-3 text-sm leading-relaxed"
                        >
                          <p>
                            <span className="font-mono text-xs font-semibold text-muted-foreground mr-2 tabular-nums">
                              {v.verse}
                            </span>
                            <span>{body}</span>
                          </p>
                          <Link
                            href={`/create?story=${matchStoryContextForPage({ slug: bookSlug, leadVerse: { reference: v.reference } }).storyId}&verse=${encodeURIComponent(v.reference)}&from=${encodeURIComponent(`/books/${bookSlug}`)}`}
                            prefetch={false}
                            rel="nofollow"
                            onClick={() =>
                              trackStudioGoal("cta_click", {
                                stepId: "chapter_verse",
                                entryPage: `/books/${bookSlug}`,
                                meta: { reference: v.reference },
                              })
                            }
                            title={`Create 3D Bible story & song with ${v.reference}`}
                            className="shrink-0 opacity-75 hover:opacity-100 inline-flex items-center gap-1 rounded border bg-background px-2 py-0.5 text-[11px] text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                          >
                            <Sparkles className="h-3 w-3 text-[#C88A18]" />
                            <span>Story &amp; Song</span>
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Unable to load chapter text right now.
                  </p>
                )}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
