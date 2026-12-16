// Bot, crawler & Meta ad-review scanner filter + per-IP preview rate limiter.
// Prevents crawlers, prefetchers, and ad-review bots from burning paid OpenAI/treg calls or polluting conversion metrics.

const BOT_UA_RE =
  /facebookexternalhit|Facebot|meta-externalagent|MetaInspector|AdsBot-Google|Googlebot|GoogleOther|Google-InspectionTool|Bingbot|bingpreview|Bytespider|GPTBot|ClaudeBot|PerplexityBot|OAI-SearchBot|Applebot|Amazonbot|Yandex|Baiduspider|DuckDuckBot|Slurp|Twitterbot|Slackbot|Discordbot|WhatsApp|TelegramBot|LinkedInBot|AhrefsBot|SemrushBot|MJ12bot|DotBot|PetalBot|DataForSeoBot|BLEXBot|SeznamBot|Sogou|Exabot|HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|Lighthouse|PageSpeed|GTmetrix|Pingdom|UptimeRobot|StatusCake|Datadog|python-requests|Go-http-client|curl\/|wget\/|axios\/|undici|node-fetch|okhttp|scrapy|libwww|bot\b|crawler|spider|scraper/i;

const ipBuckets = new Map();
const IP_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_PREVIEWS_PER_IP_HOUR = 8;

export function isBotRequest(request) {
  const h = request?.headers;
  if (!h?.get) return true;

  // Explicit E2E bypass header for our own Playwright verification walk
  if (h.get('x-bsa-e2e') === '1') return false;

  const purpose = (h.get('purpose') || '').toLowerCase();
  const secPurpose = (h.get('sec-purpose') || '').toLowerCase();
  if (
    purpose.includes('prefetch') ||
    purpose.includes('preview') ||
    secPurpose.includes('prefetch') ||
    secPurpose.includes('prerender') ||
    h.get('next-router-prefetch') !== null ||
    h.get('x-middleware-prefetch') !== null
  ) {
    return true;
  }

  const ua = h.get('user-agent') || '';
  if (!ua || ua.length < 18) return true;
  if (BOT_UA_RE.test(ua)) return true;

  // Headless Chromium / automated browser client hints
  const chUa = h.get('sec-ch-ua') || '';
  if (/headless/i.test(chUa)) return true;

  // Real browsers always send Accept-Language
  const acceptLang = h.get('accept-language') || '';
  if (!acceptLang.trim()) return true;

  // Outdated desktop Chrome bot farms (e.g. Chrome/80..109 headless Linux crawlers)
  const chromeMatch = ua.match(/Chrome\/(\d+)\./);
  if (chromeMatch && Number(chromeMatch[1]) < 110 && !/CriOS|Android/i.test(ua)) {
    return true;
  }

  return false;
}

export function getClientIp(request) {
  const xff = request?.headers?.get?.('x-forwarded-for') || '';
  if (xff) return xff.split(',')[0].trim();
  return request?.headers?.get?.('x-real-ip') || '0.0.0.0';
}

export function checkPreviewRateLimit(request) {
  if (request?.headers?.get?.('x-bsa-e2e') === '1') return { allowed: true, remaining: 99 };
  const ip = getClientIp(request);
  const now = Date.now();
  const entry = ipBuckets.get(ip);
  if (!entry || now - entry.windowStart > IP_WINDOW_MS) {
    ipBuckets.set(ip, { windowStart: now, count: 1 });
    return { allowed: true, remaining: MAX_PREVIEWS_PER_IP_HOUR - 1 };
  }
  if (entry.count >= MAX_PREVIEWS_PER_IP_HOUR) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return { allowed: true, remaining: MAX_PREVIEWS_PER_IP_HOUR - entry.count };
}

const DOMAIN_TYPOS = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gnail.com': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
};

export function validateEmailAddress(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { valid: false, email, suggestion: null, error: 'Please enter a valid email address.' };
  }
  const [local, domain] = email.split('@');
  if (DOMAIN_TYPOS[domain]) {
    return {
      valid: true,
      email,
      suggestion: `${local}@${DOMAIN_TYPOS[domain]}`,
      error: null,
    };
  }
  return { valid: true, email, suggestion: null, error: null };
}
