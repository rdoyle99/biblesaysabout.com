import bookData from "./data/bible-books.json" with { type: "json" };
import assert from "node:assert/strict";
import { lookup, matchLabel, mentionAnswer, readerSnippet } from "./wordMatches.mjs";
import index from "./data/word-matches.json" with { type: "json" };
import bible from "./data/bible-text.json" with { type: "json" };
import data from "./data/bible-words.json" with { type: "json" };

const joy = data.words.find(w => w.slug === "joy");
const read = (query, word = joy) => lookup(word, index, bible, new URLSearchParams(query));
for (const invalid of ["", "version=esv", "version=kjv&book=66", "version=web&page=-1",
  "version=kjv&form=3", "version=web&page=99999", "version=web&form=x"]) assert.equal(read(invalid), null);
assert.equal(read("version=kjv", null), null);
const all = read("version=kjv");
assert.equal(all.uses, 190);
assert.equal(all.verses, 178);
assert.equal(read("version=kjv&form=0").uses, 165);
assert.equal(read("version=kjv&form=2").uses, 25);
assert.equal(read("version=kjv&book=18").uses, joy.kjv.byBook.find(([b]) => b === "Psalms")[1]);
assert.notEqual(all.rows[0].ref, read("version=kjv&page=1").rows[0].ref);
for (const w of data.words) for (const id of ["web", "kjv"]) {
  const query = "version=" + id;
  const result = read(query, w);
  assert.equal(result.uses, w[id].total, w.slug);
  assert.equal(result.verses, w[id].verses, w.slug);
  assert.equal(Object.keys(result.books).length, w[id].books, w.slug);
  for (const [i, f] of w[id + "Forms"].entries()) {
    const filtered = read(query + "&form=" + i, w);
    assert.equal(filtered.uses, w[id].byForm[f], w.slug);
    if (!i) assert.equal(filtered.verses, w[id].exactVerses, w.slug);
  }
  for (const [b, ch, v] of index[w.slug][id]) assert.ok(bible[id][b][ch - 1][v - 1], w.slug);
}
const love = data.words.find(w => w.slug === "love");
const answer = mentionAnswer(love, "kjv", index.love.kjv, bookData.books);
assert.match(answer, /“love” first appears in Genesis 27:4/);
assert.match(answer, /Genesis 22:2 \(“lovest”\)/);
assert.equal(mentionAnswer(love, "kjv", [], bookData.books), null);
assert.equal(readerSnippet("joy"), true);
assert.equal(readerSnippet("king"), false);
const psalm = read("version=kjv&form=2&book=18");
assert.ok(psalm.rows.length && psalm.rows.every(row => row.ref.startsWith("Psalm ") && /joyful/i.test(row.text)));
assert.ok(Object.keys(psalm.books).length < Object.keys(all.books).length);
assert.equal(read("version=kjv&form=2&book=0"), null);
assert.equal(matchLabel(["tree", "tree", "trees"]), "tree ×2, trees");
const god = data.words.find(w => w.slug === "god");
const acts = index.god.kjv.filter(([bi]) => bi === 43);
const pos = acts.findIndex(([, ch, v]) => ch === 8 && v === 37);
assert.ok(pos >= 0);
const omitted = read("version=kjv&book=43&page=" + Math.floor(pos / all.size), god).rows[pos % all.size];
assert.equal(omitted.ref, "Acts 8:37");
assert.equal(omitted.text, bible.kjv[43][7][36]);
assert.ok(omitted.text && !bible.web[43][7][36]);
assert.equal(read("version=web").rows[0].text, joy.web.first.text);
console.log(data.words.length, "pages verified in both translations");
