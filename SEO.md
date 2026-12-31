# SEO.md — biblesaysabout.com

**Domain:** https://www.biblesaysabout.com · **DR:** 0.6 (2026-08-12) · **Plan:** Lite Ahrefs  
**Pattern:** pSEO topic pages = `bible verses about {topic}` + `what does the bible say about {topic}`

## Bible word counts, December 31, 2026

Keep /how-long-is-the-bible as the page for total words, pages and hours. /words owns individual word frequency. /bible-by-the-numbers leads with verse counts. Both link to the length page for book comparisons. The calculator replaces the repeated static totals. All book counts remain in server-rendered tables.

Final Search Console data for December 2–29, 2026 shows 2 clicks from 3,827 impressions at average position 8 for the length page. Google AI features accounted for 374 impressions and no clicks within that total. “How long is the Bible” earned 1 click from 466 impressions. “How many words is the Bible” had 138 impressions and “how many words are in the Bible” had 92. Neither earned a click. The latter also had 86 impressions at /words.

Compare January 1–28 after data settles. Check word queries across all three URLs and guard the length and page queries. Check AI clicks separately. Pulse word_count_compare records the first change per calculator mount. Compare unique users with that goal to page visitors. Reading time starts with this release window, so compare successive full weeks. Changes to one page cannot isolate title effects from tool usage or seasonality.

After changing the Bible source run node scripts/build-word-counts.mjs after the text and statistics builders. Test with node lib/wordCounts.selftest.mjs. The alternative count joins internal ASCII hyphens. The default separates them. Both exclude headings.

## Competitor check and reading time, December 30, 2026

Ahrefs US top pages on December 28 returned 216 rows across OverviewBible, Bible Hub, King James Bible Online, BibleStudy.org, Bible Memory and Biblevise. The sample covers up to 40 pages per domain by estimated organic traffic. These are page and keyword estimates, not audited visits. Treg's DataForSEO Google Ads call checked 26 US English searches on December 30. The latest monthly bucket was November. Do not add close variants or average the two vendors. Search Console comparisons below use final web query and page pairs, October 1 through December 28, filtered to the candidate topics. The 350 returned pairs exclude anonymous queries.

| US query | Google Ads searches per month | Decision |
| --- | ---: | --- |
| who wrote psalms | 22,200 | Improve /books/psalms. Ahrefs separately estimates 5,600 searches and 823 monthly visits across queries to [OverviewBible's list](https://overviewbible.com/who-wrote-psalms-besides-david/). Our two David authorship queries had four impressions total at positions 49 and 53. Present the actual heading for any number and distinguish a dedication from an author credit. |
| how many psalms did david write | 1,300 | Same page. Show all 73 numbers from the KJV headings. Include Psalm 88 in both relevant lists. |
| who wrote psalm 119 | 4,400 | Same lookup. Alphabet markers are not credits. No speculative individual pages for 119 or 91. |
| how many words are in the bible | 9,900 | Next existing page to test. /how-long-is-the-bible had 127 impressions at 9.5 with no clicks. /words had 183 at 21.4 with none. Compare [OverviewBible's book counts](https://overviewbible.com/word-counts-books-of-bible/). Link the word index to the existing length comparison before considering another URL. |
| chronological bible reading plan | 8,100 | Defer. [Biblevise](https://biblevise.com/wp-content/uploads/Chronological-Bible-Reading-Plan-Biblevise.pdf) has a downloadable plan. Our generator balances chapter length. A defensible historical order needs a sourced timeline. |
| bible concordance | 6,600 | Defer a standalone search page. [NTIB](https://ntib.org/search.html) already covers KJV and WEB. Our three surfaced impressions involved Strong's numbers, which our English corpus cannot answer. A future test should compare usage across translations for any phrase, with context and clear inclusion rules. |
| how did the disciples die | 12,100 | Defer. [OverviewBible](https://overviewbible.com/how-did-the-apostles-die/) gets an estimated 832 monthly visits across queries. Our text alone cannot distinguish later legends from historically sourced accounts. |
| bible quiz | 8,100 | Existing trivia and book drills. Measure repeat use before expanding. |

Reading report from the site repo on the operator machine, using the existing adjacent Pulse client and environment. The first full Eastern day is December 31. Pass a later start date as needed.

```sh
node --env-file=$HOME/.claude/secrets/pulse.env scripts/reading-report.mjs 2026-12-31
```

Pulse records reading_time in whole-second increments on selected reading routes. Sum meta.seconds by meta.article, since the browser path may already have changed at route cleanup. Divide by all eligible page views including those without a timing event. The report includes partial days. No visitor ID is added. This estimates focused page time, including time on tools. Quiet reading beyond 30 seconds without input is missed, and an unattended foreground tab can contribute up to 30 seconds. No retrospective reading-time comparison is possible. Compare the same pages over successive full weeks and check checkout starts alongside usage.

## Reader test, December 30, 2026

Keep the existing URLs. The October Ahrefs and mobile competitor review in ~/codingprojects/seo-ops/sites/biblesays/research/2026-10-26b.md found that most word questions already had a page. The November 30 scale report found impressions for 666 of 686 word pages. UserProof finding 71bd032a-dec7-4021-9482-030b1c194587 recorded taps on a static count. The new reader shows references for every counted form. Its index comes from the same matching pass as the published totals. Run node lib/wordMatches.selftest.mjs after rebuilding. The three book lists keep the numbered list above practice. Run node components/books-in-order/practice.selftest.mjs.

Search Console final data for December 1–28, 2026, web search, domain property. AI features are a subset of overall. Page sums may count impressions on multiple URLs.

| Pages | Clicks | Impressions | AI clicks | AI impressions |
| --- | ---: | ---: | ---: | ---: |
| Site totals | 3,753 | 451,711 | 1,353 | 101,927 |
| Word pages | 2,210 | 141,124 | 840 | 48,216 |
| Three book lists in order | 366 | 73,463 | 117 | 14,149 |
| New description, 186 word pages | 890 | 56,278 | 325 | 21,010 |
| Original description, 150 word pages | 574 | 30,911 | 220 | 10,557 |

- After seven full days, use UserProof for the original dead click and its next-page and conversion checks. In Pulse, count distinct visitors with a word page view, reader open, filter or page turn. Count practice finishes per section start. Check second-page views and checkout starts by visitor on the same Eastern date. Inspect checkout starts because offers moved down. These are directional signals. There is no untreated group for the tools or offer placement.
- Before this release Pulse recorded page views and goals without active time. It still has no device field. Use December 18–29 for comparable visitor-level history. Earlier backfills are aggregates. Do not infer reading time from opens, or join Pulse goals to UserProof sessions.
- Compare January 1–28 against December 1–28 after Search Console settles. Use readerSnippet in lib/wordMatches.mjs for the description split, excluding phrases, demon, pages showing a name meaning and any page where sameWording is false for either translation. Compare each group's change in click rate, separately for overall and Google AI features. Check position, device mix and large individual pages before expanding. Keep titles fixed within the test. Keep the original descriptions if the result is unclear.
- Pre-launch check on the final groups, using 28-day windows ending November 2, November 30 and December 28. The new-description group had click rates of 1.61%, 1.75% and 1.58%. The original group had 1.66%, 2.09% and 1.86%. The gap moved by up to 0.29 percentage points before any change. A smaller swing is inconclusive. Even a larger one needs a check by page, device and position, plus a second window. The grouping uses slug parity and is observational.
- On December 30, review found that the first configured form can be a translation equivalent. The reader, title and opening answer must agree on the literal wording. Keep alternate spellings and related phrases separately labelled. The number 666 is counted across written forms. Practice starts and completions both count section attempts, including retries.
- For new topics, first find an unanswered query in current Google or Bing results. Check the leading page, explain what our own text analysis can add, and reject anything covered by an existing URL. Do not create aliases for word questions.

## Operator (seo-operator, set up 2026-10-02)

- State: `~/codingprojects/seo-ops/sites/biblesays/` (config, facts.json truth ledger, map.md, moves, runs). Run by hand: `run biblesays`.
- Day 0 (28 days to 2026-09-29): 7 clicks, 6,024 impressions; 90 days: 11 clicks, 30,734 impressions at average position 67.7. Only /bible-statistics ranks on page 1 (position 8.6).
- **Strategy change 2026-10-02: Bible by the numbers.** Head-term verse lists sit at positions 50-80 behind DR 75-90 sites. The one page that ranks is a numbers page. New pages are computed from the full KJV and WEB text (`scripts/build-bible-stats.mjs` -> `lib/data/*.json`): /books-of-the-bible, /bible-by-the-numbers, /how-long-does-it-take-to-read-the-bible (calculator), /books/{book} (66), /words/{word} (107). Research (Ahrefs via Apify, 2026-10-02): "how many books are in the bible" 30k KD 1, "how long does it take to read the bible" 4.4k KD 0, "how many verses in the bible" 2.9k KD 0, "how many times is love mentioned in the bible" 800 KD 0, with DR 0-28 sites in the top 10s.
- **Translation rule:** every quoted verse is World English Bible (public domain), verified word for word by `scripts/clean-verses.mjs`. Until 2026-10-02 the site carried 707 unique NIV verses (the NIV permission cap is 500) and ESV/NKJV/NLT/NASB text typed from memory; all replaced, and 306 duplicate or overlapping cards and 45 whole-chapter dumps removed (3,501 -> 3,150 verses).
- Entity pilot gate: launch more /words pages only when 70%+ of the 173 pilot pages are indexed (check 2026-10-16).

## Reality check (2026-08-18)

| Metric | Value |
|--------|-------|
| Topics live | 120 → target 200 |
| Verses | 3,501 real (NIV/NLT/ESV + WEB public domain) |
| Linkbait asset | `/bible-statistics` — 65 sourced stats, 10 named research orgs |
| Organic visitors YTD (Simple Analytics) | ~445 |
| Money keyword pattern | `bible verses about X` (KD often 0–15) |
| SERP proof | DR 7 site ranks #4 for "bible verses about anxiety" |

This niche is unusually soft on domain authority. List pages with real verse text win. Head terms (love 51k, strength 38k, healing 20k) are winnable long-term; mid/long-tail (grief, mothers, hard times) can move faster.

## Keyword universe formula

```
{bible verses about | what does the bible say about | scripture about | bible verses on | verses for}
×
{topic}
```

Optional modifiers later (do not explode filters): `for anxiety`, `for women`, `short`, `kjv`, `nlt`.

### Unique data moat (every page)

Per topic, surface first-party numbers from our corpus:

1. Verse count on this page  
2. OT vs NT split  
3. Most-cited book on this page  
4. Related topics from same category  

These are the extractable stats AI/Google can quote. Never invent counts.

## Target engines

| Engine | Path |
|--------|------|
| Google | Classic on-page + internal links + sitemap lastmod |
| Bing / ChatGPT | IndexNow on publish; Bing Webmaster when account ready |
| Perplexity | Freshness (refresh lastmod when batch ships); answer-first blocks |
| AI Overviews | Entity coverage in titles/H1; listicle format already matches |

## Publish velocity

- **Max ~25–30 new topic pages / week** (young domain; playbook §4).  
- Batch-generate anytime; ship in weekly waves.  
- Never publish thin siblings of the same cluster in one dump without internal links.

## Page template requirements (ship checklist)

- [ ] Title: `Bible Verses About {Topic} ({N}+ Verses)` (primary money pattern)  
- [ ] H1 matches title intent  
- [ ] Answer-first summary in first paragraph (works quoted alone)  
- [ ] ≥8 real verses with full text (target 15–25)  
- [ ] ≥3 unique data points (count, OT/NT, top book)  
- [ ] Related topics (same category + cross-links)  
- [ ] FAQ with topic-specific answers (not pure template fluff)  
- [ ] SSR: `curl -s URL | grep "unique stat"` works without JS  
- [ ] In sitemap same day; linked from home category + related pages  

## Title strategy (important)

| Pattern | Example volume (US) | Role |
|---------|---------------------|------|
| `bible verses about {x}` | love 51k, strength 38k | **Primary title/H1** |
| `what does the bible say about {x}` | lower volume, more editorial | Description + FAQ H2 |
| `verses for {x}` / `{x} bible verses` | secondary | Keywords array / body |

Old titles led with "What Does the Bible Say About…" — fine as brand, weaker for volume. New + refreshed pages lead with "Bible Verses About…".

## Batch 2 priority (missing pages, Ahrefs 2026-08-12)

| Topic slug | Seed keyword vol | KD | Status |
|------------|------------------|-----|--------|
| relationships | 11,000 | 10 | ship |
| children | 2,800 | 1 | ship |
| death | 2,600 | 4 | ship |
| encouragement | 2,300 | 14 | ship |
| grief | 2,200 | 1 | ship |
| mothers | 1,800 | 0 | ship |
| giving | 1,700 | 4 | ship |
| temptation | 1,300 | 0 | ship |
| baptism | 1,300 | 2 | ship |
| christmas | 1,200 | 1 | ship |
| leadership | 1,200 | 1 | ship |
| repentance | 1,100 | 0 | ship |
| fathers | 1,100 | 1 | ship |
| rest | 1,000 | 0 | ship |
| gods-love | 1,000 | 1 | ship |
| hell | 900 | 0 | ship |
| new-beginnings | 900 | 1 | ship |
| stress | 800 | 10 | ship |
| justice | 800 | 7 | ship |
| hard-times | 700 | 0 | ship |

Est. combined seed volume for batch 2: **~36k+/mo** (plus long-tails per page).

## Already live head terms (protect / thicken)

love 51k · strength 38k · healing 20k · faith 9.3k · anxiety 7k · marriage 5.1k · forgiveness 4.8k · peace 3.7k · hope 3.4k · prayer 2.8k · fear 2.4k · anger 1.8k · money 1.7k · depression 1.6k

Thin pages (<20 verses): expand before chasing new KD-hard heads.

## Batch 4 shipped (2026-08-18) — 27 topics

betrayal · spiritual-warfare · communion · sin · judging-others · enemies · bitterness · addiction · purpose · church · discipleship · evangelism · holiness · identity-in-christ · mental-health · easter · resurrection · eternal-life · dating · purity · compassion · perseverance · faithfulness · truth · freedom · unity · serving-others

All verses fetched live from bible-api.com (WEB) and diffed against the API before insert — 16-22 verses per topic. bible-api.com starts returning HTTP 429 after a few hundred sequential calls; the fetcher retries 3× with backoff and drops anything it cannot verify, so a topic landing at 16 instead of 22 is expected and safe.

## Linkbait: /bible-statistics

"Bible Reading Statistics 2026" — 65 statistics, each linked to the publishing org (American Bible Society, Barna, Gallup, Lifeway, Pew, United Bible Societies, Wycliffe UK/USA/Global Alliance, YouVersion). Answer-first block, 5 server-rendered CSS bar charts, cite-this-page block, FAQ + Article/FAQPage/Dataset JSON-LD. Data lives in `lib/bibleStats.js`.

**Rule for this page: never add a stat without a fetchable source URL.** No modelled figures, no rounding from memory. Watch the ABS-individual vs Barna-household ownership measures — they are different denominators, do not mix them in one sentence.

## Architecture

```
/                         hub (SSR preferred long-term; currently client)
/verses/{topic}           pSEO leaf (SSG)
/topics/{category}        category hub (planned)
/bible-statistics         linkbait stats reference (SSG)
/search                   utility
/sitemap.xml              all topics + hubs
```

Internal links: home → category → topic; topic → related topics; every new page linked the day it ships.

## Data pipeline

```
scripts/expand-topic.mjs
  → OpenBible topic refs (community votes = ranking signal for relevance)
  → bible-api.com WEB (public domain text)
  → seo/batch-raw/{slug}.json
  → merge into lib/verses.js + topicMetadata
```

**Never fabricate verse text.** WEB only for new batches unless a licensed translation is added later.

## Share-of-voice prompt set (weekly, 10 prompts)

1. bible verses about anxiety  
2. bible verses about love  
3. bible verses about strength  
4. bible verses for grief  
5. what does the bible say about tattoos  
6. bible verses about friendship  
7. bible verses about death  
8. bible verses about mothers  
9. encouraging bible verses for hard times  
10. bible verses about healing  

Re-check Google + ChatGPT + Perplexity. Log first citation date in progress log.

## Links / authority (later, not day-1)

- Free profiles + sameAs on About (when About exists)  
- One data study/quarter once we have enough structure (e.g. "most shared verses by topic from our corpus")  
- YouTube: verse-of-the-day clips (strongest AI mention signal) — Ryan gate  
- No bought links, no guest-post markets, no parasite SEO  

## Monetization hooks (SEO-neutral)

- Email capture already in footer  
- Ad slots behind config flag after AdSense  
- Affiliate study-Bible slots per category  

## Ops

- GSC property: confirm www + non-www coverage  
- Bing Webmaster + IndexNow key  
- Simple Analytics live  
- Ahrefs units: check before bulk keyword pulls  

## Progress log

- 2026-08-12: SEO.md created; Ahrefs seed research; expand-topic pipeline; batch 2 shipped (+20 topics → 73 total / 1,882 verses); category hubs; answer-first stats on topic pages; build green (91 routes).
- 2026-08-12 (pm): Batch 3 (+20) → **93 topics / 3,004 verses**. Thickened all thin pages (0 under 20 verses). Full retitle to `Bible Verses About X`. Sitemap auto-includes all topics + 6 category hubs.

## Word dataset reuse, December 31, 2026

The former 253-row download now builds from the same entries as /words. Keep the first 17 columns stable. Exact terms can differ by translation. Only compare identical search terms in /words#dataset. Run node lib/wordDataset.selftest.mjs after changes. Check unique visitors who trigger word_finding_copy and word_dataset_download on /words alongside new referring pages and search clicks. A download click measures intent. Only a published citation proves reuse.

## Biblical baby names by state, December 31, 2026

One study at /biblical-baby-names-by-state covers all states with stable anchors. The input public/data/ssa-top-five.csv contains ranks from https://www.ssa.gov/oact/babynames/state/top5_2000.html and https://www.ssa.gov/oact/babynames/state/top5_2025.html, excluding DC. Keep rows in SSA order. Recheck each new candidate against both texts for a personal name. Run node lib/babyNames.selftest.mjs. Rankings cannot measure birth share, motivation or changes between the two years.

Check published links, Google queries, state picks (baby_names_state), copies (baby_names_copy) and onward reading before expanding. Copies are intent only. No outreach at launch.
