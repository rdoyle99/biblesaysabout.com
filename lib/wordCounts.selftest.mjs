import assert from "node:assert/strict";
import { countRange, hyphenReduction } from "./wordCounts.mjs";
import data from "./data/bible-books.json" with { type: "json" };
import reductions from "./data/hyphen-counts.json" with { type: "json" };
import text from "./data/bible-text.json" with { type: "json" };
import authors from "./data/authors.json" with { type: "json" };

const books = data.books.map(b => ({ ...b, reduction: reductions[b.slug] }));
assert.equal(books.length, 66);
assert.deepEqual(countRange(books, 0, 65), {kjv:790325, web:751245});
assert.deepEqual(countRange(books, 0, 65, true), {kjv:789657, web:750451});
assert.deepEqual(countRange(books, 39, 42), {kjv:83879, web:80304});
assert.deepEqual(countRange(books, 44, 44), {kjv:9423, web:9457});
assert.deepEqual(countRange(books, 0, 38), {kjv:609937, web:576157});
for (const args of [[-1,1],[1,0],[0,66],[0.1,3],[0,NaN]]) assert.equal(countRange(books,...args), null);
assert.equal(hyphenReduction([["one-two-three reader’s"]], 4), 2);
assert.throws(() => hyphenReduction([["one-two"]], 1));
assert.equal(Object.values(authors.psalms.headings).reduce((n,t) => n+t.match(/[a-z]+(?:[’'][a-z]+)*/gi).length,0), data.bible.psalmTitleWords);
for(const [i,b] of books.entries()) {
  assert.equal(b.name, text.books[i][0]);
  for(const id of ["kjv","web"]) {
    const verses = text[id][i];
    assert.equal(hyphenReduction(verses,b.words[id]), b.reduction[id]);
    const hyphens = verses.flat().reduce((n,v)=>n+(v.match(/(?<=[a-z])-(?=[a-z])/gi)||[]).length,0);
    assert.equal(b.reduction[id],hyphens,b.name);
  }
}
console.log("66 books, two translations, both counting rules passed");
