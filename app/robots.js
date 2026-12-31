/* Robots - Search engine crawling rules
 * Updated: Optimized for SEO with sitemap reference
 */

export default function robots() {
  const baseUrl = "https://www.biblesaysabout.com";

  // Retrieval bots need allow for AI citations; disallow parameterized studio/order URLs so crawlers never pollute funnel stats
  const disallowPaths = ["/api/", "/private/", "/admin/", "/order", "/thanks", "/watch/", "/create?", "/song?", "/study?"];
  // Let search engines read noindex on public verse links. Other studio queries stay blocked.
  const allowAll = {
    allow: ["/", "/create?story=*&verse=*&from="],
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
