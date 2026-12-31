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
  const matches = (url, pattern) => new RegExp("^" + pattern.replaceAll("?", "\\?").replaceAll("*", ".*")).test(url);
  const allowed = url => Math.max(...rule.allow.filter(p => matches(url, p)).map(p => p.length)) >
    Math.max(...rule.disallow.filter(p => matches(url, p)).map(p => p.length));
  assert.ok(allowed("/create?" + query));
  for (const extra of [query + "&resume=x", query.replace("&verse", "&k=x&verse"), query.replace("&from", "&name=x&from")]) {
    assert.ok(!allowed("/create?" + extra));
  }
}
console.log("studio indexing checks passed");
