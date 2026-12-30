import bookData from "./data/bible-books.json" with { type: "json" };
import assert from "node:assert/strict";
import { readerChange, headline, sameWording, formSummary, lookup, matchLabel, mentionAnswer, readerSnippet } from "./wordMatches.mjs";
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
// Check the question against actual Scripture, independently of configured aliases.
for (const w of data.words) {
  const h = headline(w);
  if (!h.exact) {
    assert.equal(w.slug, "666");
    assert.equal(h.n, 4);
    continue;
  }
  const id = h.translation.toLowerCase();
  const term = w.word.toLowerCase().replace(/,/g, "");
  assert.equal(w[id + "Forms"][0].toLowerCase(), term, w.slug);
  const rows = index[w.slug][id].filter(row => row.includes(0, 3));
  assert.equal(rows.length, h.verses);
  for (const [b, c, v] of rows) {
    const text = bible[id][b][c - 1][v - 1].toLowerCase().replace(/’/g, "'");
    const tokens = text.match(/[a-z]+(?:'[a-z]+)*/g);
    assert.ok((" " + tokens.join(" ") + " ").includes(" " + term + " "), w.slug);
  }
}
const find = slug => data.words.find(w => w.slug === slug);
assert.equal(headline(find("holy-spirit")).n, 7);
assert.equal(find("holy-spirit").kjv.total, 97);
assert.equal(headline(find("donkey")).translation, "WEB");
assert.equal(headline(find("donkey")).n, 90);
assert.throws(() => headline({ ...joy, word: "unrelated" }), /No matching headline/);
assert.equal(sameWording(joy, "web"), true);
for (const slug of ["verily", "harlot", "fornication", "nazarite", "tophet", "publican", "beelzebub"]) {
  const w = find(slug);
  assert.equal(sameWording(w, "web"), false);
  assert.ok(formSummary(w, "web").toLowerCase().includes(w.webForms[0]));
}
const opened = { tile: 1, page: 0, form: "", book: "", event: "word_reader_open" };
const second = readerChange(opened, { page: 1 });
const back = readerChange(second, { page: 0 });
assert.equal(back.event, "word_reader_page");
assert.notEqual(back.event, opened.event);
const filtered = readerChange(second, { book: "18" });
assert.equal(filtered.tile, 1);
assert.equal(filtered.page, 0);
assert.equal(filtered.event, "word_reader_filter");
assert.equal(readerChange(filtered, { form: "2" }).book, "");
console.log(data.words.length, "pages verified in both translations");
