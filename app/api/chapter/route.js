/* GET /api/chapter?book=genesis&chapter=1
 * Serves verbatim KJV and WEB chapter verses from bible-text.json on demand
 * so clicking "Chapter 1" on /books/[book] opens an interactive chapter reader.
 */

import { NextResponse } from "next/server";
import bibleText from "@/lib/data/bible-text.json";
import { getBook } from "@/lib/bibleData";

export const dynamic = "force-dynamic";

const BOOK_INDEX_BY_NAME = new Map(bibleText.books.map(([name], idx) => [name.toLowerCase(), idx]));

export function GET(request) {
  const { searchParams } = new URL(request.url);
  const bookSlug = (searchParams.get("book") || "").trim().toLowerCase();
  const chNum = parseInt(searchParams.get("chapter") || "0", 10);

  const book = getBook(bookSlug);
  if (!book || !Number.isFinite(chNum) || chNum < 1 || chNum > book.chapters) {
    return NextResponse.json(
      { error: "Book or chapter not found." },
      { status: 404, headers: { "X-Robots-Tag": "noindex" } }
    );
  }

  const bIdx = BOOK_INDEX_BY_NAME.get(book.name.toLowerCase());
  if (bIdx === undefined) {
    return NextResponse.json(
      { error: "Book text unavailable." },
      { status: 404, headers: { "X-Robots-Tag": "noindex" } }
    );
  }

  const kjvChapter = bibleText.kjv[bIdx]?.[chNum - 1] || [];
  const webChapter = bibleText.web[bIdx]?.[chNum - 1] || [];
  const count = Math.max(kjvChapter.length, webChapter.length);

  const verses = [];
  for (let i = 0; i < count; i++) {
    verses.push({
      verse: i + 1,
      reference: `${book.name} ${chNum}:${i + 1}`,
      kjv: kjvChapter[i] || "",
      web: webChapter[i] || kjvChapter[i] || "",
    });
  }

  return NextResponse.json(
    {
      book: book.name,
      bookSlug: book.slug,
      chapter: chNum,
      verseCount: verses.length,
      verses,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
        "X-Robots-Tag": "noindex",
      },
    }
  );
}
