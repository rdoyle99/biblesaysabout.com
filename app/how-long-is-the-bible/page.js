import { OG_VIDEOS } from "@/lib/og-video";
/* How long is the Bible: words, pages and hours, computed from the full KJV and WEB text */

import WordCountCalculator from "@/components/WordCountCalculator";
import reductions from "@/lib/data/hyphen-counts.json";
import { COUNT_DATE, countRange } from "@/lib/wordCounts.mjs";
import Link from "next/link";
import StorybookInviteCard from "@/components/studio/StorybookInviteCard";
import { books, otBooks, ntBooks, bible, totals, fmt, readingTime, METHOD, SITE } from "@/lib/bibleData";
import { HOW_LONG as H, LIST_DATE } from "@/lib/bookLists";
import { generateBreadcrumbSchema, generateFAQSchema, generateDataArticleSchema, combineSchemas } from "@/lib/schema";
import { JsonLd, Breadcrumbs, FaqSection, Section, MethodNote } from "@/components/DataBits";

const URL = `${SITE}/how-long-is-the-bible`;
const STUDY = "https://doi.org/10.1016/j.jml.2019.104047";
const k = bible.kjv;
const w = bible.web;
const sum = (list, t = "kjv") => list.reduce((s, b) => s + b.words[t], 0);
const pages = (n) => Math.round(n / H.PAGE);
const hours = (min) => (min / 60).toFixed(1);

const comparison = books.map(({ name, slug, words }) => ({ name, slug, words, reduction: reductions[slug] }));
const joined = countRange(comparison, 0, books.length - 1, true);
const longerWeb = books.filter(b => b.words.web > b.words.kjv);
const TITLE = "How Long Is the Bible? Word Counts by Book, Pages & Hours";
const HEADING = "How long is the Bible?";
const ANSWER = `The King James Version (KJV) has ${fmt(k.words)} words and the World English Bible (WEB) has ${fmt(w.words)}. We counted the verse text of all ${books.length} books, leaving out headings and notes. At ${H.PAGE} words per page, the KJV fills about ${fmt(H.kPages)} pages. It takes about ${hours(H.kSilent)} hours to read silently or ${hours(H.kAloud)} hours aloud.`;

export const metadata = {
  title: { absolute: TITLE },
  description: `How many words are in the Bible? Compare ${fmt(k.words)} KJV words with ${fmt(w.words)} WEB words. Choose any book or range to see word counts, pages and reading time.`,
  alternates: { canonical: URL },
  openGraph: { videos: OG_VIDEOS, title: TITLE, url: URL, type: "article", images: [{ url: "/opengraph-image", width: 1200, height: 630 }] },
};

const rows = [
  { label: "Whole Bible", list: books },
  { label: "Old Testament", list: otBooks },
  { label: "New Testament", list: ntBooks },
];

const faqs = [
  { q: "How long is the Bible?", a: ANSWER },
  { q: "How many words are in the Bible?", a: `${fmt(k.words)} in the King James Version and ${fmt(w.words)} in the World English Bible, counting verse text only (${fmt(sum(otBooks))} KJV words in the Old Testament and ${fmt(sum(ntBooks))} in the New). Counting hyphenated words as one reduces the KJV count to ${fmt(joined.kjv)} and the WEB count to ${fmt(joined.web)}.` },
  { q: "How many pages are in the Bible?", a: `There is no single answer, because a printed Bible's page count depends on its type size, margins and notes. At the common convention of ${H.PAGE} words a page, the KJV text is about ${fmt(H.kPages)} pages and the WEB about ${fmt(H.wPages)}.` },
  { q: "How many verses and chapters are in the Bible?", a: `${fmt(k.verses)} verses and ${fmt(k.chapters)} chapters in the KJV (${fmt(w.verses)} verses in the WEB, which leaves ${bible.webMissing.filter((r) => !r.startsWith("Romans ")).join(", ")} to footnotes and numbers the closing doxology of Romans as 14:24-26).` },
  { q: "How long does it take to read the Bible out loud?", a: `About ${readingTime(H.kAloud)} at ${H.ALOUD} words a minute, the average adult reading-aloud rate (Brysbaert 2019).` },
  { q: "Why are the KJV and WEB different lengths?", a: `The two translate the same books with different wording: the KJV uses ${fmt(k.words - w.words)} more words (${((k.words / w.words - 1) * 100).toFixed(1)}% more) over ${fmt(k.verses)} verses.` },
];

export default function HowLongIsTheBible() {
  const schema = combineSchemas(
    generateBreadcrumbSchema([
      { name: "Home", url: SITE },
      { name: "Bible by the numbers", url: `${SITE}/bible-by-the-numbers` },
      { name: "How long is the Bible", url: URL },
    ]),
    generateDataArticleSchema({ headline: HEADING, description: ANSWER, url: URL, datePublished: LIST_DATE, dateModified: COUNT_DATE }),
    generateFAQSchema(faqs)
  );
  return (
    <>
      <JsonLd data={schema} />
      <div className="min-h-screen">
        <section className="bg-gradient-to-b from-muted/50 via-background to-background py-12 md:py-16">
          <div className="max-w-4xl mx-auto px-4">
            <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Bible by the numbers", href: "/bible-by-the-numbers" }, { name: "How long is the Bible" }]} />
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-5 leading-tight text-balance">{HEADING}</h1>
            <div className="rounded-xl border bg-card p-5 md:p-6 mb-6">
              <h2 className="mb-2 text-xl font-bold">How many words are in the Bible?</h2>
              <p className="tldr text-lg md:text-xl leading-relaxed font-medium">{ANSWER}</p>
              <p className="mt-3 text-sm text-muted-foreground">Updated December 31, 2026</p>
              <p className="mt-4 text-sm text-muted-foreground">
                Reading rates from{" "}
                <a href={STUDY} className="underline underline-offset-2" rel="noopener">Brysbaert (2019)</a>: adults read English non-fiction silently at {H.SILENT} words a minute and aloud at {H.ALOUD}. Pages are words divided by {H.PAGE}, a stated convention, not a printed count.
              </p>
            </div>
            <nav aria-label="Bible word counts" className="flex flex-wrap gap-x-5 gap-y-2 mb-5 text-primary underline underline-offset-4">
              <a href="#by-book">All {books.length} books</a>
              <a href="#words">Testament totals</a>
              <a href="#method">Why counts differ</a>
              <Link href="/words">Look up a single word</Link>
            </nav>
            <WordCountCalculator books={comparison} otCount={otBooks.length} pageSize={H.PAGE} speed={H.SILENT} />
          </div>
        </section>

        <div className="max-w-4xl mx-auto px-4 pt-6">
          <StorybookInviteCard slug="how-long-is-the-bible" returnPath="/how-long-is-the-bible" label="How Long Is The Bible" />
        </div>

        <Section id="words" title="How many words are in the Old and New Testaments?" intro={`The Old Testament has ${fmt(sum(otBooks))} words in the KJV and ${fmt(sum(otBooks, "web"))} in the WEB. The New Testament has ${fmt(sum(ntBooks))} in the KJV and ${fmt(sum(ntBooks, "web"))} in the WEB.`}>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="p-3 font-semibold">Part</th>
                  <th className="p-3 font-semibold text-right">Words (KJV)</th>
                  <th className="p-3 font-semibold text-right">Words (WEB)</th>
                  <th className="p-3 font-semibold text-right">Pages (KJV)</th>
                  <th className="p-3 font-semibold text-right">Silent (KJV)</th>
                  <th className="p-3 font-semibold text-right">Aloud (KJV)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="border-b last:border-0">
                    <td className="p-3">{r.label}</td>
                    <td className="p-3 text-right tabular-nums">{fmt(sum(r.list))}</td>
                    <td className="p-3 text-right tabular-nums">{fmt(sum(r.list, "web"))}</td>
                    <td className="p-3 text-right tabular-nums">{fmt(pages(sum(r.list)))}</td>
                    <td className="p-3 text-right tabular-nums whitespace-nowrap">{readingTime(sum(r.list) / H.SILENT)}</td>
                    <td className="p-3 text-right tabular-nums whitespace-nowrap">{readingTime(sum(r.list) / H.ALOUD)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="method" title="Why do Bible word counts differ?">
          <p className="leading-relaxed">
            Even with the same text, the way you count a name like Beer-sheba changes the answer. We count it as two words.
            Counting hyphenated words as one instead brings the KJV down by {fmt(k.words - joined.kjv)} words to {fmt(joined.kjv)}.
            The WEB drops by {fmt(w.words - joined.web)} to {fmt(joined.web)}. We keep apostrophes inside words under both rules.
          </p>
          <p className="mt-3 leading-relaxed">
            Headings also matter. Adding just the <Link href="/books/psalms#psalm-headings" className="underline">Psalm headings</Link> to our standard KJV count adds {fmt(bible.psalmTitleWords)} words, bringing it to {fmt(k.words + bible.psalmTitleWords)}.
            Our source files are the <a className="underline" href="https://github.com/seven1m/open-bibles">Open Bibles</a> 1769 KJV and World English Bible texts.
          </p>
        </Section>

        <Section id="cite" title="Cite these Bible word counts">
          <p className="rounded-xl border bg-card p-5 leading-relaxed">
            Bible Says About. “<a className="underline" href={URL}>{HEADING}</a>” December 31, 2026.
            Verse text from {books.length} books, excluding headings and notes, with hyphenated parts counted separately.
            King James Version (1769), {fmt(k.words)} words. World English Bible, {fmt(w.words)} words.
          </p>
          <p className="mt-3 text-sm">
            <a className="underline" href="#method">Check the counting rules</a> or{" "}
            <a className="underline" href="#by-book">verify the totals book by book</a>.
          </p>
        </Section>

        <Section id="by-book" title="Bible word counts by book" intro={`The KJV has ${fmt(k.words - w.words)} more words overall, yet the WEB is longer in ${longerWeb.length} books, including ${longerWeb[0].name}, ${longerWeb[1].name} and ${longerWeb[2].name}. Pages and silent reading times use the KJV.`} muted>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="p-3 font-semibold">#</th>
                  <th className="p-3 font-semibold">Book</th>
                  <th className="p-3 font-semibold text-right">Words (KJV)</th>
                  <th className="p-3 font-semibold text-right">Words (WEB)</th>
                  <th className="p-3 font-semibold text-right">Pages</th>
                  <th className="p-3 font-semibold text-right whitespace-nowrap">Silent</th>
                </tr>
              </thead>
              <tbody>
                {books.map((b) => (
                  <tr key={b.slug} className="border-b last:border-0">
                    <td className="p-3 tabular-nums text-muted-foreground">{b.order}</td>
                    <td className="p-3"><Link href={`/books/${b.slug}`} className="underline underline-offset-2 hover:text-primary">{b.name}</Link></td>
                    <td className="p-3 text-right tabular-nums">{fmt(b.words.kjv)}</td>
                    <td className="p-3 text-right tabular-nums">{fmt(b.words.web)}</td>
                    <td className="p-3 text-right tabular-nums">{b.words.kjv / H.PAGE < 1 ? "under 1" : fmt(pages(b.words.kjv))}</td>
                    <td className="p-3 text-right tabular-nums whitespace-nowrap">{readingTime(b.words.kjv / H.SILENT)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <FaqSection title="Questions about the length of the Bible" faqs={faqs} />

        <Section muted>
          <p className="mb-4">
            To plan your own pace use the{" "}
            <Link href="/how-long-does-it-take-to-read-the-bible" className="underline underline-offset-2 hover:text-primary">Bible reading time calculator</Link>. For lists see{" "}
            <Link href="/books-of-the-bible-in-order" className="underline underline-offset-2 hover:text-primary">the books of the Bible in order</Link>,{" "}
            <Link href="/longest-book-in-the-bible" className="underline underline-offset-2 hover:text-primary">the longest book</Link> and{" "}
            <Link href="/bible-by-the-numbers" className="underline underline-offset-2 hover:text-primary">the Bible by the numbers</Link>.
          </p>
          <MethodNote text={METHOD} date={LIST_DATE} />
        </Section>
      </div>
    </>
  );
}
