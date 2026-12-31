/*
 * WHY
 * A total is reproducible only when readers know the text and counting rule.
 * The site counts words in verse text, keeping internal apostrophes intact.
 * Some counters also treat a hyphenated name as a single word.
 * Measure that difference on the same text, without changing site totals.
 * Store only the reduction for each book and translation in the client data.
 * Never send full Bible texts to the calculator.
 * Require agreement with the existing builder before accepting an alternative.
 * The browser adds counts over an inclusive range in canonical order.
 * A range can be a single book, a testament or a custom reading assignment.
 * Round pages only after summing, since partial pages vary by book.
 * Guard invalid ranges rather than showing misleading zero totals.
 * Every result describes this edition and excludes headings and notes.
 * Estimated pages use the same convention as the static tables.
 */
export const COUNT_DATE = "2026-12-31";

export function hyphenReduction(chapters, expected) {
  let separate = 0, joined = 0;
  for (const chapter of chapters) for (const verse of chapter) {
    const text = verse.replace(/’/g, "'");
    separate += (text.match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) || []).length;
    joined += (text.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || []).length;
  }
  if (separate !== expected) throw Error("Verse text and book word count disagree");
  return separate - joined;
}

export function countRange(books, start, end, joined = false) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end >= books.length || start > end) return null;
  const result = { kjv: 0, web: 0 };
  for (const book of books.slice(start, end + 1)) {
    for (const id of ["kjv", "web"]) {
      const n = book.words[id] - (joined ? book.reduction[id] : 0);
      if (!Number.isSafeInteger(n) || n < 1) throw Error("Invalid book count");
      result[id] += n;
    }
  }
  return result;
}
