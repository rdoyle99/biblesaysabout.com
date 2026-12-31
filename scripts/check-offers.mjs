/* WHY: on December 31, 2026 the top reference pages each showed two child movie forms,
 * most of them above the answer, with Christmas copy after Christmas and a timed bar on top.
 * This reads the HTML that next build produced and fails the build if any of that returns:
 * - more than one movie form, or one inside <main> (the answer lives in <main>)
 * - an ordinary page that lost its one offer, or a sensitive topic that gained one
 * - Christmas gift copy anywhere except a page about Christmas
 * - a promo ribbon above <main>, or anything pinned over the page
 * The timed bar never appears in prerendered HTML, so its tracking names are banned in the
 * built browser files instead. Pages rendered on request are not covered.
 * Run after a build: node scripts/check-offers.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const COMMERCE = /^\/(create|song|study|studio|club|thanks|order|watch|admin|privacy|terms|about)(\/|$)/;
const SYSTEM = /^\/_/;
const CHRISTMAS_PAGE = /christmas|nativity|bethlehem|advent/;
const SEASONAL = /christmas (morning|gift|keepsake|shipping)|golden gift ticket|occ=christmas/i;
const RIBBON = /personal faith keepsake|custom bible song:|free 30|3d (kids )?(bible )?(movie )?poster/i;
const PINNED = /class="(?:[^"]*\s)?fixed(?:\s[^"]*)?"/;
const AUTO_OPEN = ['engagement_bar', 'exit_intent', 'teaser_pill', 'bsa_conv_bar_shown_session'];

export function auditPage(rawHtml, path, { sensitive = false } = {}) {
  if (COMMERCE.test(path) || SYSTEM.test(path)) return [];
  const html = rawHtml.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/&amp;/g, '&');
  const start = html.search(/<main\b/);
  const end = html.lastIndexOf('</main>');
  if (start < 0 || end < start) return ['no <main> element'];

  const errors = [];
  // Found by the child name field, so a copy without the data-offer marker still counts
  const forms = [...html.matchAll(/<form\b[\s\S]*?<\/form>/gi)].filter((m) => /child/i.test(m[0]));
  const expected = sensitive ? 0 : 1;
  if (forms.length !== expected) errors.push(`${forms.length} movie forms, expected ${expected}`);
  if (forms.some((m) => m.index < end)) errors.push('movie form appears before the end of the content');
  if (!CHRISTMAS_PAGE.test(path) && SEASONAL.test(html)) {
    errors.push(`Christmas gift copy: "${html.match(SEASONAL)[0]}"`);
  }
  if (RIBBON.test(html.slice(0, start))) errors.push('promo ribbon above the content');
  if (PINNED.test(html)) errors.push('element pinned over the page');
  return errors;
}

export function auditBundle(js) {
  return AUTO_OPEN.filter((name) => js.includes(name)).map((name) => `automatic popup code: ${name}`);
}

function walk(dir, ext) {
  return readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(ext)).map((f) => join(dir, f));
}

async function main() {
  const appDir = '.next/server/app';
  const chunkDir = '.next/static/chunks';
  if (!existsSync(appDir) || !existsSync(chunkDir)) throw new Error('No build found. Run next build first.');
  const { getAllTopics, getVersesByTopic } = await import('../lib/verses.js');
  const sensitive = new Set(getAllTopics().filter((s) => getVersesByTopic(s)?.sensitive).map((s) => `/verses/${s}`));

  const failures = [];
  const pages = walk(appDir, '.html');
  for (const file of pages) {
    const path = `/${relative(appDir, file).replace(/\.html$/, '')}`.replace(/^\/index$/, '/');
    for (const e of auditPage(readFileSync(file, 'utf8'), path, { sensitive: sensitive.has(path) })) failures.push(`${path}: ${e}`);
  }
  const chunks = walk(chunkDir, '.js');
  for (const file of chunks) for (const e of auditBundle(readFileSync(file, 'utf8'))) failures.push(`${file}: ${e}`);
  if (pages.length < 500) failures.push(`only ${pages.length} prerendered pages found, expected at least 500`);
  if (!chunks.length) failures.push('no browser files found');

  if (failures.length) {
    console.error(`Offer check failed, ${failures.length} problems:\n${failures.slice(0, 40).join('\n')}`);
    process.exit(1);
  }
  console.log(`Offer check passed: ${pages.length} pages, ${sensitive.size} sensitive topics, ${chunks.length} browser files.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
