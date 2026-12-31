import { path as babyPath, published as babyDate, evidence as babyNames } from "@/lib/babyNames.mjs";
import { accessDate } from "@/lib/publicAccess.mjs";
import { COUNT_DATE } from "@/lib/wordCounts.mjs";
/* Sitemap - lastmod is each page's content date, never the build date */

import { getAllTopics, getVersesByTopic, topicCategories } from "@/lib/verses";
import { books, words, READER_DATE, DATA_DATE } from "@/lib/bibleData";
import { STATS_UPDATED } from "@/lib/bibleStats";
import { PLANS, PLAN_DATE } from "@/lib/readingPlan";
import { RANK_DATE, RANK_SLUGS } from "@/lib/bookLists";
import { getPageMeaning, NAMES_DATE } from "@/lib/bibleNames";
import { GOD_NAMES, NAMES_OF_GOD_DATE } from "@/lib/namesOfGod";

// data pages added 2026-10-22: fixed dates, never new Date()
const PROVERBS_DATE = "2026-10-22";
const TRIVIA_DATE = "2026-10-22";
// random verse tool and verse of the day, added 2026-10-23 (the verse changes daily; the page template does not)
const VERSE_TOOL_DATE = "2026-10-23";

import { LISTS_DATE } from "@/lib/bibleLists";
import { todayKey } from "@/lib/verseTool";

// list pages (fruit of the Spirit, armor of God, twelve tribes, ten plagues), added 2026-10-24
// second set (women of the Bible, names of Jesus, parables, miracles), added 2026-10-24 (scripts/lists/*.mjs)
const LISTS2_DATE = "2026-10-24";
const LISTS3_DATE = "2026-10-25";
const LISTS4_DATE = "2026-10-25";
const LISTS5_DATE = "2026-10-25";
const LISTS6_DATE = "2026-10-26";
// seventh set (Jesus' age at death, the Pentateuch, Goliath's height, angels' names, days of creation), data compiled 2026-11-02
const LISTS7_DATE = "2026-11-02";

const baseUrl = "https://www.biblesaysabout.com";

// Regenerated hourly so the verse-of-the-day lastmod follows the verse; every other entry is a fixed content date
export const revalidate = 3600;

// Pages whose content is not generated from data: the date their copy last changed
const PAGE_DATES = {
  about: accessDate,
  privacy: "2026-12-30",
  terms: "2026-08-14",
};

export default function sitemap() {
  const topics = getAllTopics().map((slug) => getVersesByTopic(slug));
  const newestTopic = topics.map((t) => t.dateModified).sort().at(-1);

  const staticPages = [
    { url: baseUrl, lastModified: newestTopic, priority: 1.0 },
    { url: `${baseUrl}/create`, lastModified: "2026-12-14", priority: 0.9 },
    { url: `${baseUrl}/club`, lastModified: accessDate, priority: 0.9 },
    { url: `${baseUrl}/bible-statistics`, lastModified: STATS_UPDATED, priority: 0.9 },
    { url: `${baseUrl}/books-of-the-bible`, lastModified: DATA_DATE, priority: 0.9 },
    { url: `${baseUrl}/bible-by-the-numbers`, lastModified: COUNT_DATE, priority: 0.9 },
    { url: `${baseUrl}/how-long-does-it-take-to-read-the-bible`, lastModified: DATA_DATE, priority: 0.9 },
    ...["books-of-the-bible-in-order", "old-testament-books-in-order", "new-testament-books-in-order", "how-long-is-the-bible"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: slug === "how-long-is-the-bible" ? COUNT_DATE : READER_DATE, priority: 0.9 })),
    ...RANK_SLUGS.map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: RANK_DATE, priority: 0.8 })),
    { url: `${baseUrl}/words`, lastModified: COUNT_DATE, priority: 0.8 },
    { url: baseUrl + babyPath, lastModified: babyDate, priority: 0.8 },
    { url: `${baseUrl}/bible-names`, lastModified: babyDate, priority: 0.8 },
    { url: `${baseUrl}/names-of-god`, lastModified: NAMES_OF_GOD_DATE, priority: 0.9 },
    { url: `${baseUrl}/bible-reading-plan`, lastModified: PLAN_DATE, priority: 0.9 },
    { url: `${baseUrl}/how-many-proverbs-are-there`, lastModified: PROVERBS_DATE, priority: 0.9 },
    { url: `${baseUrl}/bible-trivia-questions`, lastModified: TRIVIA_DATE, priority: 0.9 },
    { url: `${baseUrl}/how-many-authors-wrote-the-bible`, lastModified: READER_DATE, priority: 0.9 },
    ...["fruit-of-the-spirit", "armor-of-god", "twelve-tribes-of-israel", "ten-plagues-of-egypt"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: LISTS_DATE, priority: 0.9 })),
    ...["women-of-the-bible", "names-of-jesus", "parables-of-jesus", "miracles-of-jesus"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: LISTS2_DATE, priority: 0.9 })),
    ...["gifts-of-the-spirit", "major-and-minor-prophets", "how-many-wives-did-solomon-have"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: LISTS3_DATE, priority: 0.9 })),
    ...["twelve-apostles", "kings-of-israel-and-judah", "seven-churches-of-revelation", "how-old-was-methuselah", "613-commandments"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: LISTS4_DATE, priority: 0.9 })),
    ...["how-many-books-are-in-the-catholic-bible", "judges-of-israel", "how-many-children-did-david-have", "names-of-the-holy-spirit"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: LISTS5_DATE, priority: 0.9 })),
    ...["seven-deadly-sins-in-the-bible", "biblical-numbers", "how-many-years-did-noah-build-the-ark"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: LISTS6_DATE, priority: 0.9 })),
    ...["how-old-was-jesus-when-he-died", "pentateuch", "how-tall-was-goliath", "names-of-angels-in-the-bible", "days-of-creation"].map((slug) => ({ url: `${baseUrl}/${slug}`, lastModified: LISTS7_DATE, priority: 0.9 })),
    { url: `${baseUrl}/random-bible-verse`, lastModified: VERSE_TOOL_DATE, priority: 0.9 },
    // the verse changes at midnight New York time, so its lastmod is the date of the verse the page shows today (the page's dateModified)
    { url: `${baseUrl}/bible-verse-of-the-day`, lastModified: todayKey(), priority: 0.9 },
    { url: `${baseUrl}/about`, lastModified: PAGE_DATES.about, priority: 0.5 },
    { url: `${baseUrl}/privacy`, lastModified: PAGE_DATES.privacy, priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: PAGE_DATES.terms, priority: 0.3 },
  ];

  const categoryPages = Object.keys(topicCategories).map((category) => ({
    url: `${baseUrl}/topics/${category}`,
    lastModified: newestTopic,
    priority: 0.85,
  }));

  const topicPages = getAllTopics().map((slug, i) => ({
    url: `${baseUrl}/verses/${slug}`,
    lastModified: topics[i].dateModified,
    priority: 0.8,
  }));

  const bookPages = books.map((b) => ({
    url: `${baseUrl}/books/${b.slug}`,
    lastModified: b.slug === "psalms" ? READER_DATE : DATA_DATE,
    priority: 0.7,
  }));

  const wordPages = words.map((w) => ({
    url: `${baseUrl}/words/${w.slug}`,
    lastModified: [babyNames[w.word] ? babyDate : null, READER_DATE, getPageMeaning(w.slug) ? getPageMeaning(w.slug).date || NAMES_DATE : w.added || DATA_DATE, w.modified].filter(Boolean).sort().at(-1),
    priority: 0.7,
  }));

  const planPages = PLANS.map((p) => ({
    url: `${baseUrl}/bible-reading-plan/${p.slug}`,
    lastModified: PLAN_DATE,
    priority: 0.7,
  }));

  const godNamePages = GOD_NAMES.map((n) => ({
    url: `${baseUrl}/names-of-god/${n.slug}`,
    lastModified: NAMES_OF_GOD_DATE,
    priority: 0.8,
  }));

  return [...staticPages, ...categoryPages, ...topicPages, ...bookPages, ...wordPages, ...planPages, ...godNamePages];
}
