/* Offline selftest: node components/books-in-order/practice.selftest.mjs */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answer, buildSections, carryOn, firstTry, makeQuestion, nextSection, readScores, seeded, startRun, startsAttempt, withScore } from "./practice.mjs";

const { books } = JSON.parse(readFileSync(new URL("../../lib/data/bible-books.json", import.meta.url)));
const pick = (t) => books.filter((b) => b.testament === t).map((b) => b.name);
const ot = pick("OT");
const nt = pick("NT");
const cut = (list, sizes) => {
  let i = 0;
  return sizes.map(([id, n]) => ({ id, label: id, names: list.slice(i, (i += n)) }));
};
const otG = cut(ot, [["law", 5], ["history", 12], ["poetry", 5], ["major", 5], ["minor", 12]]);
const ntG = cut(nt, [["gospels", 4], ["acts", 1], ["paul", 13], ["general", 8], ["prophecy", 1]]);

for (const groups of [otG, ntG, [...otG, ...ntG]]) {
  const all = groups.flatMap((g) => g.names);
  const sections = buildSections(groups);
  assert.deepEqual(sections.flatMap((s) => s.names), all, "merging keeps every book once, in order");
  assert.ok(sections.every((s) => s.names.length > 1), "no one-book section");
  for (let seed = 0; seed < 40; seed++) {
    all.forEach((b, i) => {
      const q = makeQuestion(all, b, seeded(seed));
      assert.equal(q.after, i ? all[i - 1] : null);
      assert.equal(new Set(q.choices).size, 4, `${b}: four different choices`);
      assert.ok(q.choices.includes(b));
      assert.ok(!q.choices.includes(q.after), `${b}: the book in the question is never a choice`);
    });
  }
  // A perfect run asks each book once, in order.
  for (const s of sections) {
    let run = startRun(all, s, 3);
    const seen = [];
    while (!run.done) {
      seen.push(run.question.answer);
      run = answer(all, run, run.question.answer);
    }
    assert.deepEqual(seen, s.names);
    assert.equal(firstTry(run), s.names.length);
  }
}
assert.equal(buildSections(ntG)[0].label, "gospels and Acts");
assert.deepEqual(startRun(ot, buildSections(otG)[0]), startRun(ot, buildSections(otG)[0]), "server and browser draw the same first question");

// A miss blocks further taps, returns at the end, and lowers the first-try score once.
const law = buildSections(otG)[0];
let run = startRun(ot, law, 9);
const bad = run.question.choices.find((c) => c !== "Genesis");
assert.ok(startsAttempt(run, answer(ot, run, bad)));
assert.ok(!startsAttempt(run, answer(ot, run, "Unknown")));
run = answer(ot, run, bad);
assert.ok(!startsAttempt(run, answer(ot, run, bad)));
assert.equal(run.wrong, bad);
assert.equal(answer(ot, run, "Genesis"), run, "no second tap after a miss");
run = carryOn(ot, run);
assert.equal(run.question.answer, "Exodus");
assert.ok(!startsAttempt(run, answer(ot, run, "Exodus")));
const replay = startRun(ot, law, 42);
assert.ok(startsAttempt(replay, answer(ot, replay, "Genesis")));
assert.equal(answer(ot, run, "Not a book"), run, "unknown choice ignored");
assert.equal(carryOn(ot, run), run, "cannot skip without answering");
for (let i = 0; i < 4; i++) run = answer(ot, run, run.question.answer);
assert.equal(run.done, false);
assert.equal(run.question.answer, "Genesis", "missed book comes back");
run = carryOn(ot, answer(ot, run, run.question.choices.find((c) => c !== "Genesis")));
run = answer(ot, run, "Genesis");
assert.equal(run.done, true);
assert.deepEqual([firstTry(run), run.missed], [4, ["Genesis"]]);

// Scores: best kept, unfinished runs and damaged storage ignored.
const secs = buildSections(otG);
assert.deepEqual(withScore({ law: 5 }, run), { law: 5 });
assert.deepEqual(withScore({}, run), { law: 4 });
assert.deepEqual(withScore({}, startRun(ot, law)), {});
assert.deepEqual(readScores('{"law":4,"history":99,"poetry":"5","paul":3}', secs), { law: 4 });
for (const raw of [null, "", "{oops", "null", "[]", "7"]) assert.deepEqual(readScores(raw, secs), {});
assert.equal(nextSection(secs, { law: 5 }, "law").id, "history");
assert.equal(nextSection(secs, { minor: 12 }, "minor").id, "law");
assert.equal(nextSection(secs, { law: 5, history: 12, poetry: 5, major: 5, minor: 12 }, "law"), null);
assert.throws(() => makeQuestion(ot, "Tobit", seeded(1)));

console.log("books-in-order practice selftest: ok");
