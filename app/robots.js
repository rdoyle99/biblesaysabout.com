/* Robots - Search engine crawling rules
 * Updated: Optimized for SEO with sitemap reference
 */

export default function robots() {
  const baseUrl = "https://www.biblesaysabout.com";

  // Retrieval bots need allow for AI citations; disallow parameterized studio/order URLs so crawlers never pollute funnel stats
  const disallowPaths = ["/api/", "/private/", "/admin/", "/order", "/thanks", "/watch/", "/create?", "/song?", "/study?"];
  // Let search engines read noindex on public verse links. Other studio queries stay blocked.
  const verseLink = "/create?story=*&verse=*&from=";
  // Keep links with a fourth parameter blocked, wherever it appears.
  disallowPaths.push(verseLink + "*&", "/create?story=*&*&verse=*&from=", "/create?story=*&verse=*&*&from=");
  const allowAll = {
    allow: ["/", verseLink],
    disallow: disallowPaths,
  };

  return {
    rules: [
      { userAgent: "*", ...allowAll },
      { userAgent: "Googlebot", ...allowAll },
      { userAgent: "Bingbot", ...allowAll },
      { userAgent: "OAI-SearchBot", ...allowAll },
      { userAgent: "ChatGPT-User", ...allowAll },
      { userAgent: "PerplexityBot", ...allowAll },
      { userAgent: "ClaudeBot", ...allowAll },
      { userAgent: "Applebot-Extended", ...allowAll },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
