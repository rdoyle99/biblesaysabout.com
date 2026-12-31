import assert from "node:assert/strict";
import { studioMetadata } from "./studioIndex.mjs";
import robots from "../app/robots.js";

const clean = studioMetadata({});
assert.equal(clean.robots.index, true);
const query = "story=nativity&verse=1%20Corinthians%2010%3A31&from=%2Fverses%2Feating-pork";
for (const q of [query, "resume=example", "k=example", "name=", "story=example"]) {
  const variant = studioMetadata(Object.fromEntries(new URLSearchParams(q)));
  assert.equal(variant.robots.index, false);
  assert.deepEqual(variant.alternates, clean.alternates);
}
for (const rule of robots().rules) {
  assert.ok(rule.disallow.includes("/create?"));
  assert.ok([].concat(rule.allow).includes("/create?story=*&verse=*&from="));
}
console.log("studio indexing checks passed");
