import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidence, matched, study, localStory } from "./babyNames.mjs";
import text from "./data/bible-text.json" with { type: "json" };
const csv = readFileSync(
  new URL("../public/data/ssa-top-five.csv", import.meta.url),
  "utf8",
);
const { rows, old, now } = study(csv);
assert.deepEqual([old.girls, old.boys, now.girls, now.boys], [73, 167, 3, 79]);
assert.deepEqual(
  [old.counts.Noah, now.counts.Noah, old.counts.Jacob, now.counts.Jacob],
  [1, 44, 45, 0],
);
assert.deepEqual(matched(["Ava", "Grace", "Mateo", "Lucas", "Elizabeth"]), [
  "Lucas",
  "Elizabeth",
]);
assert.throws(() => study(csv.replace("Hannah,Anna", "Anna,Anna")));
assert.throws(() =>
  study(csv.replace("2000,girls,Alabama", "2025,girls,Alabama")),
);
assert.throws(() => study(csv.trim().split("\n").slice(0, -1).join("\n")));
assert.match(
  localStory(rows.find((r) => r.state === "Florida")),
  /Noah \(No. 2 for boys\)/,
);
for (const [name, ref] of Object.entries(evidence)) {
  const [, book, c, v] = ref.match(/^(.+) (\d+):(\d+)$/);
  const verse =
    text[name === "Elizabeth" ? "web" : "kjv"][
      text.books.findIndex((b) => b[0] === book)
    ][c - 1][v - 1];
  assert.ok(verse.split(/[^A-Za-z]+/).includes(name), name);
  assert.ok(old.counts[name] + now.counts[name] > 0);
}
console.log("50 states, 1,000 ranks and 25 personal names verified");
assert.match(
  localStory(rows.find((r) => r.state === "Arizona")),
  /only 2025 match was Noah/,
);
assert.doesNotMatch(
  localStory(rows.find((r) => r.state === "Florida")),
  /only 2025 match/,
);
