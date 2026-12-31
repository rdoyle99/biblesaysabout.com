/*
 * WHY
 * Reading Scripture is free. The Club and personalized gifts are optional.
 * The previous AI access file described only the library and implied that
 * every offer on the site was free.
 * Use the same standalone plans used by Club checkout.
 * A trial with an introductory charge is a paid introduction.
 * Show both the initial payment and the recurring interval.
 * No member-specific promotions or checkout state belong in this feed.
 * Do not publish prices for one-off gifts from a subscription config.
 * Keep the public Club URL canonical, even for campaign links.
 * Return links are for customers and must stay out of search results.
 * Query values are never interpolated into metadata.
 * The source of plan amounts is cents in lib/studio/config.js.
 * Reject incomplete terms instead of advertising an invented price.
 */
export const site = "https://www.biblesaysabout.com";
export const accessDate = "2026-12-31";
export const summary = "Bible Says About offers free Bible verses, reading plans and word counts. The Scripture Songs Club and personalized Bible films and songs are optional paid products.";

export function clubMetadata(params = {}) {
  const personal = Object.hasOwn(params, "member") || Object.hasOwn(params, "session_id");
  return {
    title: { absolute: "Scripture Songs Club & Animated Bible Stories | Bible Says About" },
    description: "Listen to Scripture songs and watch animated Bible stories. Preview the Club and compare introductory, annual and monthly membership options.",
    alternates: { canonical: site + "/club" },
    ...(personal ? { robots: { index: false, follow: false } } : {}),
  };
}

export function accessGuide(plans) {
  if (!plans.length) throw Error("Missing Club plans");
  return {
    canonicalSource: site + "/.well-known/biblesays-plans.json",
    name: "Bible Says About", lastUpdated: accessDate, description: summary,
    pricingPage: site + "/club",
    personalizedGifts: { paid: true, url: site + "/create" },
    plans: [
      { id: "free", name: "Free Bible reference library", price: 0, currency: "USD", unit: "no charge",
        terms: "Free to read, no account needed", includes: ["Bible verses by topic", "Bible word counts and book facts", "Reading plans", "Verse of the day"] },
      ...plans.map(({ id, label, amountCents, interval, introCents, trialDays }) => {
        if (!id || !label || !["month", "year"].includes(interval) ||
            !Number.isSafeInteger(amountCents) || amountCents <= 0 ||
            !Number.isSafeInteger(trialDays) || trialDays < 0 ||
            !Number.isSafeInteger(introCents) || introCents < 0 || Boolean(introCents) !== Boolean(trialDays))
          throw Error("Invalid Club terms");
        return { id, name: label, price: amountCents / 100, currency: "USD", unit: interval,
          ...(trialDays ? { introductoryPrice: introCents / 100, introductoryDays: trialDays } : {}),
          terms: (trialDays ? `$${introCents / 100} for ${trialDays} days, then ` : "") + `$${amountCents / 100} per ${interval} until canceled.` };
      }),
    ],
  };
}
