/* Robots - Search engine crawling rules
 * Updated: Optimized for SEO with sitemap reference
 */

export default function robots() {
  const baseUrl = "https://www.biblesaysabout.com";

  // Retrieval bots need allow for AI citations; disallow parameterized studio/order URLs so crawlers never pollute funnel stats
  const disallowPaths = ["/api/", "/private/", "/admin/", "/order", "/thanks", "/watch/", "/create?", "/song?", "/study?"];
  const allowAll = {
    allow: "/",
    disallow: disallowPaths,
  };

  return {
    rules: [
      { userAgent: "*", ...allowAll },
      { userAgent: "Googlebot", allow: "/", disallow: disallowPaths },
      { userAgent: "Bingbot", allow: "/", disallow: disallowPaths },
      { userAgent: "OAI-SearchBot", allow: "/", disallow: disallowPaths },
      { userAgent: "ChatGPT-User", allow: "/", disallow: disallowPaths },
      { userAgent: "PerplexityBot", allow: "/", disallow: disallowPaths },
      { userAgent: "ClaudeBot", allow: "/", disallow: disallowPaths },
      { userAgent: "Applebot-Extended", allow: "/", disallow: disallowPaths },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
