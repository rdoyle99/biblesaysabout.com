import { OG_VIDEOS } from "@/lib/og-video";
/* Topic Page - Individual Bible verse topic page
 * Updated: Enhanced SEO with schema markup, modern design, and engagement features
 */

import { notFound } from "next/navigation";
import Link from "next/link";
import { getVersesByTopic, getAllTopics, getTopicMetadata, getRelatedTopics } from "@/lib/verses";
import { getTopicStats, formatTopicSummary } from "@/lib/topicStats";
import { 
  generateArticleSchema, 
  generateBreadcrumbSchema, 
  generateFAQSchema,
  generateCollectionSchema,
  combineSchemas 
} from "@/lib/schema";
import { getWordForTopic, fmt, headline } from "@/lib/bibleData";
import VerseCard from "@/components/VerseCard";
import TranslationToggle from "@/components/TranslationToggle";
import AmazonPicks from "@/components/AmazonPicks";
import LessonPackSection from "@/components/LessonPackSection";
import WallArtStudioCard from "@/components/WallArtStudioCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Generate static params for all topics
// Every topic is prerendered; any other slug is a real 404 (loading.js streams a 200 before notFound() can run)
export const dynamicParams = false;

export async function generateStaticParams() {
  const topics = getAllTopics();
  return topics.map((topic) => ({
    topic: topic,
  }));
}

// Generate metadata for SEO
export async function generateMetadata({ params }) {
  const { topic } = await params;
  const topicData = getVersesByTopic(topic);

  if (!topicData) {
    return {
      title: "Topic Not Found - Bible Says About",
      description: "The requested Bible verse topic was not found.",
    };
  }

  const canonicalUrl = `https://www.biblesaysabout.com/verses/${topic}`;
  const capitalizedTopic = topic.charAt(0).toUpperCase() + topic.slice(1);

  return {
    title: topicData.title,
    description: topicData.description,
    keywords: topicData.keywords?.join(", "),
    openGraph: { videos: OG_VIDEOS,
      title: topicData.title,
      description: topicData.description,
      type: "article",
      url: canonicalUrl,
      siteName: "Bible Says About",
      publishedTime: topicData.datePublished,
      modifiedTime: topicData.dateModified,
    },
    twitter: {
      card: "summary_large_image",
      title: topicData.title,
      description: topicData.description,
    },
    alternates: {
      canonical: canonicalUrl,
    },
    other: {
      "article:section": "Bible Verses",
      "article:tag": topicData.keywords?.slice(0, 5).join(", "),
    },
  };
}

export default async function TopicPage({ params }) {
  const { topic } = await params;
  const topicData = getVersesByTopic(topic);

  if (!topicData) {
    notFound();
  }

  const topicMeta = getTopicMetadata(topic);
  const relatedTopics = getRelatedTopics(topic, 6);
  const stats = getTopicStats(topicData);
  const summary = topicData.summary || formatTopicSummary(topic, topicData, stats);
  const displayTopic = topic.replace(/-/g, " ");
  const capitalizedTopic = displayTopic.charAt(0).toUpperCase() + displayTopic.slice(1);
  const topVerses = topicData.verses.slice(0, 3);

  // Generate structured data
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.biblesaysabout.com" },
    { name: "Topics", url: "https://www.biblesaysabout.com/#topics" },
    { name: `${capitalizedTopic} Verses`, url: `https://www.biblesaysabout.com/verses/${topic}` },
  ]);

  const wordData = getWordForTopic(topic);
  const faqs = topicData.faqs || [
    {
      q: `What does the Bible say about ${displayTopic}?`,
      a: `${summary} ${topicData.description}`,
    },
    {
      q: `What are the best Bible verses about ${displayTopic}?`,
      a: `${topVerses.map((v) => `${v.reference}: "${v.text}"`).join(" ")} Full collection: ${stats.total} verses on this page (${stats.otPercent}% Old Testament, ${stats.ntPercent}% New Testament).`,
    },
    {
      q: `How many Bible verses talk about ${displayTopic}?`,
      a: `This page collects ${stats.total} verses about ${displayTopic} from ${stats.uniqueBooks} books. ${stats.topBook} is the most frequent source (${stats.topBookCount} verses). Scripture touches the theme in many places; these are the ones readers look up most often for study and encouragement.`,
    },
    {
      q: `How can I memorize Bible verses about ${displayTopic}?`,
      a: "Start with one short verse from the list above. Save it with the heart icon, read it aloud once a day for a week, then add a second. Share a verse you are learning so it sticks.",
    },
  ];
  const articleSchema = generateArticleSchema(topicData, topic);
  const faqSchema = generateFAQSchema(faqs);
  const collectionSchema = generateCollectionSchema(topicData, topic);

  const combinedSchema = combineSchemas(
    breadcrumbSchema,
    articleSchema,
    faqSchema,
    collectionSchema
  );

  return (
    <>
      {/* JSON-LD Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(combinedSchema) }}
      />

      <div className="min-h-screen">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-muted/50 via-background to-background py-12 md:py-20">
          {/* Background decoration */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30">
            <div className={`absolute top-20 right-20 w-72 h-72 rounded-full bg-gradient-to-br ${topicMeta.color} blur-3xl`} />
            <div className={`absolute bottom-20 left-20 w-64 h-64 rounded-full bg-gradient-to-br ${topicMeta.color} blur-3xl`} />
          </div>

          <div className="relative max-w-4xl mx-auto px-4">
            {/* Breadcrumb */}
            <nav className="flex items-center space-x-2 text-sm text-muted-foreground mb-6">
              <Link href="/" className="hover:text-foreground transition-colors">
                Home
              </Link>
              <span>/</span>
              <Link href="/#topics" className="hover:text-foreground transition-colors">
                Topics
              </Link>
              <span>/</span>
              <span className="text-foreground capitalize">{topic}</span>
            </nav>

            {topicData.notice ? (
              <div role="note" className="mb-8 rounded-xl border-2 border-primary/40 bg-card p-5 md:p-6 text-left">
                <p className="text-lg font-semibold mb-2">{topicData.notice.title}</p>
                {topicData.notice.lines.map((line) => (
                  <p key={line} className="text-base leading-relaxed mb-1">
                    {line}
                  </p>
                ))}
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {topicData.notice.links.map((l) => (
                    <a
                      key={l.href}
                      href={l.href}
                      className="font-medium underline underline-offset-2 py-1"
                      {...(l.href.startsWith("http") ? { rel: "noopener", target: "_blank" } : {})}
                    >
                      {l.label}
                    </a>
                  ))}
                </p>
              </div>
            ) : null}

            <div className="text-center">
              {/* Topic icon */}
              <div className={`inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br ${topicMeta.color} text-white text-4xl mb-6 shadow-lg`}>
                {topicMeta.icon}
              </div>

              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4 leading-tight">
                {topicData.title}
              </h1>

              {/* Answer-first extractable summary */}
              <p className="tldr text-lg md:text-xl text-foreground/90 max-w-3xl mx-auto mb-4 leading-relaxed font-medium">
                {summary}
              </p>
              {topicData.summary ? null : (
                <p className="text-base md:text-lg text-muted-foreground max-w-3xl mx-auto mb-6 leading-relaxed">
                  {topicData.description}
                </p>
              )}

              {/* First-party stats (unique data per page) */}
              <div className="flex flex-wrap items-center justify-center gap-3 mb-2">
                <Badge variant="secondary" className="text-sm">
                  {stats.total} verses
                </Badge>
                <Badge variant="outline" className="text-sm">
                  {stats.ot} OT · {stats.nt} NT
                </Badge>
                <Badge variant="outline" className="text-sm">
                  Top book: {stats.topBook}
                </Badge>
                <Badge variant="outline" className="text-sm capitalize">
                  {topicMeta.category.replace("-", " ")}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Counts from this page&apos;s curated collection ({stats.uniqueBooks} books of Scripture).
              </p>
            </div>
          </div>
        </section>

        {/* Verses Grid Section */}
        <section className="py-12 md:py-16">
          <div className="max-w-6xl mx-auto px-4">
            <h2 className="text-2xl md:text-3xl font-bold mb-4 text-center">
              {topicData.versesHeading || `${stats.total} Bible Verses About ${capitalizedTopic}`}
            </h2>
            <TranslationToggle />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {topicData.verses.slice(0, 6).map((verse, index) => (
                <div
                  key={`${verse.reference}-${index}`}
                  className="animate-fade-in-up"
                  style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
                >
                  <VerseCard
                    verse={{ ...verse, theme: topic }}
                    showAnimation={true}
                    currentTopic={topic}
                    hidePrintAction={Boolean(topicData.sensitive)}
                  />
                </div>
              ))}
            </div>

            {!topicData.sensitive ? (
              <div className="my-10">
                <LessonPackSection
                  slug={topic}
                  kind="topic"
                  returnPath={`/verses/${topic}`}
                  className=""
                />
              </div>
            ) : null}

            {topicData.verses.length > 6 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                {topicData.verses.slice(6).map((verse, index) => (
                  <div
                    key={`${verse.reference}-${index + 6}`}
                    className="animate-fade-in-up"
                    style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                  >
                    <VerseCard
                      verse={{ ...verse, theme: topic }}
                      showAnimation={true}
                      currentTopic={topic}
                      hidePrintAction={Boolean(topicData.sensitive)}
                    />
                  </div>
                ))}
              </div>
            ) : null}

            {!topicData.sensitive ? (
              <div className="mt-10">
                <WallArtStudioCard
                  verses={topicData.verses.slice(0, 24)}
                  slug={topic}
                  returnPath={`/verses/${topic}`}
                  label={capitalizedTopic}
                />
              </div>
            ) : null}
            <p className="mt-8 text-sm text-muted-foreground text-center">
              Scripture quotations are from the World English Bible and the King James Version (both public domain),
              checked word for word against the full text. Updated{" "}
              {new Date(`${topicData.dateModified}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}.
            </p>
            {wordData ? (
              <div className="mt-6 rounded-xl border bg-card p-5 text-center">
                <p className="text-base">
                  {wordData.kind === "phrase" ? "The phrase" : "The word"} {wordData.word} appears{" "}
                  {fmt(headline(wordData).n)} times in the {headline(wordData).name}.{" "}
                  <Link href={`/words/${wordData.slug}`} className="font-medium underline underline-offset-2 hover:text-primary">
                    See where {wordData.word} appears, book by book
                  </Link>
                </p>
              </div>
            ) : null}
          </div>
        </section>

        {/* Related Topics Section */}
        <section className="py-12 md:py-16 bg-muted/30">
          <div className="max-w-6xl mx-auto px-4">
            <div className="text-center mb-8">
              <h2 className="text-2xl md:text-3xl font-bold mb-2">
                Related Topics
              </h2>
              <p className="text-muted-foreground">
                Continue exploring similar Bible verse collections
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {relatedTopics.map((relatedTopic) => {
                const meta = getTopicMetadata(relatedTopic);
                return (
                  <Link
                    key={relatedTopic}
                    href={`/verses/${relatedTopic}`}
                    className="group"
                  >
                    <Card className="h-full text-center transition-all duration-200 hover:shadow-md hover:-translate-y-1 hover:border-primary/50">
                      <CardContent className="p-4">
                        <div className="text-2xl mb-2 transition-transform group-hover:scale-110">
                          {meta.icon}
                        </div>
                        <span className="text-sm font-medium capitalize group-hover:text-primary transition-colors">
                          {relatedTopic}
                        </span>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ Section for SEO */}
        <section className="py-12 md:py-16">
          <div className="max-w-4xl mx-auto px-4">
            <h2 className="text-2xl md:text-3xl font-bold text-center mb-8">
              Frequently Asked Questions About {capitalizedTopic}
            </h2>

            <div className="space-y-4">
              {faqs.map((faq) => (
                <Card key={faq.q}>
                  <CardHeader>
                    <CardTitle className="text-lg">{faq.q}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">{faq.a}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {topicData.sensitive ? null : (
          <AmazonPicks
            title={`Go deeper on ${displayTopic}`}
            items={[
              { label: `Christian books on ${displayTopic}`, query: `christian books on ${displayTopic}`, note: "Devotionals and studies" },
              { label: "KJV study Bibles", query: "KJV study Bible", note: "Notes, cross references and maps" },
              { label: "Bible verse journals", query: "bible verse journal", note: "Write out and keep the verses you are learning" },
            ]}
          />
        )}

        {/* CTA Section */}
        <section className="py-12 md:py-16 bg-primary text-primary-foreground">
          <div className="max-w-4xl mx-auto px-4 text-center">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              Find More Encouragement in Scripture
            </h2>
            <p className="text-lg mb-6 opacity-90">
              Explore more topics and discover God's Word for every season of life.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/#topics">Browse All Topics</Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary"
                asChild
              >
                <Link href="/bible-verse-of-the-day">Verse of the Day</Link>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
