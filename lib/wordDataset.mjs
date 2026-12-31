/*
 * WHY
 * The public download used to be a snapshot of the first 253 entries.
 * A static route lets each release include the same rows as the word index.
 * Preserve the first 17 columns for people who import the existing file.
 * The original totals include related forms and sometimes alternate wording.
 * Headline counts usually measure a single form, which can differ by version.
 * Export each version's actual search term beside its exact count.
 * Export the page answer separately for readers checking the number 666.
 * Keep zero counts distinct from unavailable verse addresses.
 * Check the totals before a broken row reaches the public file.
 * CSV quoting matters for phrases containing commas.
 * Only compare translations directly when both search terms match.
 * Our selection is curated, so the denominator must travel with the result.
 * A missing English expression says nothing about a missing idea.
 */
import { headline } from "./wordMatches.mjs";

export const file = "/data/bible-says-about-dataset.csv";
export const guide = "/data/bible-says-about-dataset-README.md";

export function contrast(words) {
  const comparable = words.filter(w => w.kjv.headPhrase === w.web.headPhrase);
  const onlyKjv = comparable.filter(w => w.kjv.exact > 0 && w.web.exact === 0)
    .sort((a,b) => b.kjv.exact - a.kjv.exact);
  return { comparable, onlyKjv };
}

function counts(t) {
  if (!t.headPhrase || t.byForm[t.headPhrase] !== t.exact ||
      t.ot + t.nt !== t.total || Object.values(t.byForm).reduce((a,b) => a+b, 0) !== t.total)
    throw Error("Inconsistent word counts for " + t.headPhrase);
  return [t.total, t.verses, t.ot, t.nt, t.books];
}

function cell(value) {
  const s = String(value ?? "");
  if (/^[=+@-]/.test(s)) throw Error("Unsafe spreadsheet cell");
  return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"','""') + '"' : s;
}

export function wordCsv(words) {
  const lines = ["word,kind,kjv_total,kjv_verses,kjv_old_testament,kjv_new_testament,kjv_books,web_total,web_verses,web_old_testament,web_new_testament,web_books,kjv_first_ref,kjv_last_ref,kjv_most_in_one_verse_ref,kjv_most_in_one_verse_count,url_path,kjv_term,kjv_exact,web_term,web_exact,headline_translation,headline_count"];
  for (const w of words) {
    const { kjv: k, web } = w;
    const h = headline(w);
    lines.push([w.word, w.kind, ...counts(k), ...counts(web), k.first?.ref, k.last?.ref,
      k.mostInVerse?.ref, k.mostInVerse?.n, "/words/" + w.slug, k.headPhrase, k.exact,
      web.headPhrase, web.exact, h.translation, h.n].map(cell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

// Reuse the published index so every occurrence can be checked against the reader.
// Include a verse once even when the word occurs several times or in both editions.
export function loveEvidence(word, index, books) {
  const rows = new Map();
  for (const version of ["kjv", "web"]) {
    const counts = {};
    const forms = word[version + "Forms"];
    for (const [book, chapter, verse, ...ids] of index[version]) {
      const key = book * 1e6 + chapter * 1000 + verse;
      const row = rows.get(key) || { ref: [books[book].name, chapter, verse], kjv: [], web: [] };
      if (row[version].length || !ids.length) throw Error("Invalid verse row");
      for (const id of ids) {
        const form = forms[id];
        if (!form) throw Error("Unknown form");
        counts[form] = (counts[form] || 0) + 1;
        row[version].push(form);
      }
      rows.set(key, row);
    }
    if (index[version].length !== word[version].verses ||
        forms.some(f => (counts[f] || 0) !== (word[version].byForm[f] || 0))) throw Error("Verse totals disagree");
  }
  const lines = ["book,chapter,verse,kjv_exact,web_exact,kjv_total,web_total,kjv_forms,web_forms"];
  let kjvVerses = 0, webVerses = 0, both = 0;
  for (const [, {ref, kjv, web}] of [...rows].sort(([a], [b]) => a - b)) {
    const [k, w] = [kjv, web].map(forms => forms.filter(f => f === "love").length);
    if (k) kjvVerses++;
    if (w) webVerses++;
    if (k && w) both++;
    lines.push([...ref, k, w, kjv.length, web.length, kjv.join("|"), web.join("|")].map(cell).join(","));
  }
  return { csv: lines.join("\r\n") + "\r\n", kjvVerses, webVerses, both };
}
