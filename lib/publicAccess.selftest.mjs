import assert from "node:assert/strict";
import { clubMetadata, accessGuide } from "./publicAccess.mjs";
import { CLUB_PLANS } from "./studio/config.js";
const guide = accessGuide(CLUB_PLANS);
assert.equal(guide.plans.filter(p => !p.price).length, 1);
for (const p of CLUB_PLANS) {
  const actual = guide.plans.find(a => a.id === p.id);
  assert.equal(actual.price * 100, p.amountCents);
  assert.equal(actual.unit, p.interval);
  assert.equal((actual.introductoryPrice || 0) * 100, p.introCents);
  assert.equal(actual.introductoryDays || 0, p.trialDays);
}
for (const change of [{amountCents:0}, {introCents:0}, {trialDays:-1}, {interval:""}]) {
  assert.throws(() => accessGuide([{...CLUB_PLANS[0], ...change}]));
}
assert.equal(clubMetadata({from:"/words"}).robots, undefined);
for (const key of ["session_id","member"]) {
  const meta = clubMetadata({[key]:"sample-return"});
  assert.equal(meta.robots.index, false);
  assert.equal(meta.alternates.canonical, guide.pricingPage);
  assert.ok(!JSON.stringify(meta).includes("sample-return"));
}
console.log("Club access and return URLs passed");
