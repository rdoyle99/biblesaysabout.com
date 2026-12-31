// Rebuild after build-bible-text.mjs and build-bible-stats.mjs.
import { writeFileSync } from "node:fs";
import { hyphenReduction } from "../lib/wordCounts.mjs";
import data from "../lib/data/bible-books.json" with { type: "json" };
import text from "../lib/data/bible-text.json" with { type: "json" };

const reductions = {};
for (const [i, book] of data.books.entries()) {
  if (text.books[i][0] !== book.name) throw Error("Book order differs");
  reductions[book.slug] = {};
  for (const id of ["kjv", "web"]) {
    reductions[book.slug][id] = hyphenReduction(text[id][i], book.words[id]);
  }
}
writeFileSync(new URL("../lib/data/hyphen-counts.json", import.meta.url), JSON.stringify(reductions, null, 2) + "\n");
