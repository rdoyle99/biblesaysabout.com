/*
 * WHY
 * Readers need to check the references behind a count.
 * A search through rendered strings would count names inside compounds
 * and miss spelling and phrase exclusions in the original tally.
 * The builder records each accepted match once in canonical order.
 * A row stores book index, chapter, verse and one form index per use.
 * Repeated indexes matter: occurrences and verses are different units.
 * Book indexes start at zero. Chapters and verses start at one.
 * Keep the full index and text on the server and send one page on demand.
 * Read from the selected translation at the exact verse address.
 * Never substitute another translation for a missing verse.
 * The book menu follows the selected form across the entire corpus.
 * The result count follows both filters, before pagination.
 * Reject unknown filters instead of silently serving a different count.
 */
export function lookup(word, index, bible, params) {
  const version = params.get("version");
  if (!word || !["kjv", "web"].includes(version)) return null;
  const forms = word[version + "Forms"];
  const integer = (key, fallback) => {
    const value = params.get(key);
    return value === null ? fallback : /^(0|[1-9]\d*)$/.test(value) ? Number(value) : NaN;
  };
  const form = integer("form", -1);
  const book = integer("book", -1);
  const page = integer("page", 0);
  if (!(form < forms.length && book < bible.books.length && Number.isSafeInteger(page))) return null;

  const books = {};
  const rows = [];
  const size = 8;
  let uses = 0, verses = 0;
  for (const [bi, ch, v, ...ids] of index[word.slug][version]) {
    const selected = form === -1 ? ids : ids.filter(i => i === form);
    if (!selected.length) continue;
    books[bi] = bible.books[bi][0];
    if (book !== -1 && bi !== book) continue;
    uses += selected.length;
    if (Math.floor(verses++ / size) !== page) continue;
    rows.push({
      ref: (books[bi] === "Psalms" ? "Psalm" : books[bi]) + " " + ch + ":" + v,
      matches: selected.map(i => word[version].display[forms[i]] || forms[i]),
      text: bible[version][bi][ch - 1][v - 1],
    });
  }
  if ((page && !rows.length) || (book !== -1 && !books[book])) return null;
  return { books, uses, verses, rows, size };
}

// Separate literal wording from related forms in both the visible FAQ and JSON-LD.
export function mentionAnswer(word, version, rows, books) {
  const counts = word[version];
  if (!counts?.first || !rows?.length) return null;
  const name = version === "kjv" ? "King James Version" : "World English Bible";
  const forms = word[version + "Forms"];
  const label = i => counts.display[forms[i]] || forms[i];
  const ref = ([bi, ch, v]) => (books[bi].name === "Psalms" ? "Psalm" : books[bi].name) + " " + ch + ":" + v;
  const first = rows.find(row => row.includes(0, 3));
  const last = rows.findLast(row => row.includes(0, 3));
  const parts = [];
  if (first) {
    parts.push(first === last
      ? `In the ${name}, the exact wording “${label(0)}” occurs only in ${ref(first)}.`
      : `In the ${name}, “${label(0)}” first appears in ${ref(first)} and last appears in ${ref(last)}.`);
  }
  if (!first || first !== rows[0] || last !== rows.at(-1)) {
    const edge = row => `${ref(row)} (“${label(row[3])}”)`;
    parts.push(`Counting all listed forms in the ${name}, the first match is ${edge(rows[0])} and the last is ${edge(rows.at(-1))}.`);
  }
  return parts.join(" ");
}

// Stable split for a description-only test. Everyone gets the corrected answers.
export function readerSnippet(slug) {
  return Array.from(slug).reduce((n, c) => n + c.charCodeAt(0), 0) % 2 === 0;
}

export function matchLabel(matches) {
  const counts = new Map();
  for (const name of matches) counts.set(name, (counts.get(name) || 0) + 1);
  return [...counts].map(([name, n]) => n === 1 ? name : `${name} ×${n}`).join(", ");
}

// The first configured form can be a translation equivalent, even for a single
// word. Only label it as exact when it matches the wording in the question.
export function sameWording(word, id) {
  const normalize = text => text.toLowerCase().replace(/,/g, "");
  return normalize(word.word) === normalize(word[id + "Forms"][0]);
}

export function headline(word) {
  const exact = word.slug !== "666"; // The number is written out three ways.
  const id = !exact || (sameWording(word, "kjv") && word.kjv.exact) ? "kjv" : "web";
  if (exact && (!sameWording(word, id) || !word[id].exact)) throw Error("No matching headline for " + word.slug);
  const counts = word[id];
  return {
    exact,
    n: exact ? counts.exact : counts.total,
    verses: exact ? counts.exactVerses : counts.verses,
    translation: id.toUpperCase(),
    name: id === "kjv" ? "King James Version" : "World English Bible",
  };
}

export function formSummary(word, id) {
  const t = word[id];
  return Object.entries(t.byForm).filter(([, n]) => n)
    .map(([f, n]) => `“${t.display[f] || f}” (${n.toLocaleString("en-US")})`).join(", ");
}

// Page zero can be an open, a filter reset or a return from page two.
export function readerChange(selection, change) {
  if ("page" in change) return { ...selection, page: change.page, event: "word_reader_page" };
  const book = "form" in change ? "" : change.book;
  return { ...selection, ...change, book, page: 0, event: "word_reader_filter" };
}
