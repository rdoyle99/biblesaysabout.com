# Bible Says About (biblesaysabout.com)

Scripture reference site plus paid personalized products. Next.js on Vercel, branch `main`; a push deploys it.

## Read first
- `SEO.md` (top section is current strategy: pages computed from the full Bible text) and `DESIGN.md` before any UI.
- `GOAL.md` is the June to August plan; its counts and translation notes are out of date. `SEO.md` wins.

## Rules
- Never write verse text from memory. Every quoted verse is World English Bible, checked word for word with `scripts/clean-verses.mjs`.
- Numbers on pages are computed by the `scripts/build-*.mjs` builders into `lib/data/`. Change the builder and rerun it, never hand-edit the data.
- No NIV, ESV, NLT, NKJV or NASB text: those are licensed.

## Orders
- `scripts/fulfill-worker.mjs` (makes and delivers orders) and `scripts/cart-recovery.mjs` run on the Mac Mini, not on this laptop. They touch paying customers: test on a sample before changing them.
- Nightly SEO runs also push here: pull before editing.

## Done means
Read the live page back, or follow one order through to its delivered file.
