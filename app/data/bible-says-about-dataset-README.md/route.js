import { evidence, love } from "../loveEvidence";
import { words, WORDS_DATE } from "@/lib/bibleData";

export const dynamic = "force-static";
export function GET() {
  return new Response(`# Bible Says About: word counts in the KJV and World English Bible for ${words.length} words, names and phrases

This dataset has one row for each of the ${words.length} words, names and phrases we publish a count page for on Bible Says About. For each we give how often it appears in the King James Version and in the World English Bible, how many verses contain it, how the counts split between the Old and New Testaments, and the number of books it appears in. The counts are ours; the two Bible texts are in the public domain.

- **Source:** Our counts from the full text of the King James Version (1769) and the World English Bible, both public domain, from the open-bibles project (https://github.com/seven1m/open-bibles). Pages: https://www.biblesaysabout.com/words#dataset.
- **Published by:** Bible Says About, https://www.biblesaysabout.com
- **Rows:** ${words.length} (one header line, comma-separated, UTF-8)
- **License:** CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Reuse with attribution.
- **Source counts updated:** ${WORDS_DATE}
- **File:** bible-says-about-dataset.csv

## Why two counts of “love” can both be right

The King James Version has ${love.kjv.exact} uses of the word “love” in ${evidence.kjvVerses} verses. Include ${love.kjvForms.slice(1).join(", ")} and the count rises to ${love.kjv.total} uses in ${love.kjv.verses} verses. For example, Genesis 22:2 has “lovest” in the KJV and “love” in the WEB.

In the WEB, the exact word occurs ${love.web.exact} times in ${evidence.webVerses} verses. Both editions use the exact word at ${evidence.both} of the same verse addresses. The KJV alone uses it at ${evidence.kjvVerses-evidence.both} addresses and the WEB alone at ${evidence.webVerses-evidence.both}. This compares English wording, not how often the idea appears.

[Download the verse evidence](https://www.biblesaysabout.com/data/love-by-verse.csv) or [read the verses](https://www.biblesaysabout.com/words/love). Each row is a book, chapter and verse with a counted form in either edition. Sum an exact column for occurrences or count its positive rows for verses. Total columns include related forms. The forms columns group matches by spelling, separated by vertical bars. Their order can differ from the verse. Zero means no recorded match at that address. Internal apostrophes stay inside words, so “love’s” in Philemon 1:9 is separate. We exclude “loving kindness” because the KJV uses the single word “lovingkindness”. The rule applies to the exact phrase only. The plural “loving kindnesses” still counts as a use of “loving” in the WEB.

## Column dictionary

| column | description |
|---|---|
| word | The word, name or phrase |
| kind | word, name or phrase |
| kjv_total | Total occurrences in the KJV, including listed variant forms |
| kjv_verses | KJV verses containing the word |
| kjv_old_testament | KJV occurrences in the Old Testament |
| kjv_new_testament | KJV occurrences in the New Testament |
| kjv_books | Number of KJV books containing the word |
| web_total | Total occurrences in the WEB, including listed variant forms |
| web_verses | WEB verses containing the word |
| web_old_testament | WEB occurrences in the Old Testament |
| web_new_testament | WEB occurrences in the New Testament |
| web_books | Number of WEB books containing the word |
| kjv_first_ref | First KJV verse containing the word (may be empty) |
| kjv_last_ref | Last KJV verse containing the word (may be empty) |
| kjv_most_in_one_verse_ref | A KJV verse with the most occurrences of the word (may be empty) |
| kjv_most_in_one_verse_count | Occurrences in that verse (blank unless a verse contains multiple matches) |
| url_path | Path of the matching page on the site |
| kjv_term, web_term | Search wording in each edition. The wording can differ. |
| kjv_exact, web_exact | Occurrences of that edition’s search term alone |
| headline_translation, headline_count | Answer shown on the linked page. For 666 this includes alternate written forms. |

## Notes

Totals and verse references include the listed related forms. Exact matches ignore case, retain internal apostrophes and stay within one verse. See each entry for exclusions. A zero for an English term does not mean the idea is absent.

Which spellings count toward a word differs by translation (for example the KJV's loveth); each word's page lists the forms counted. Names are counted by the forms listed on their pages.

## Citation

Bible Says About (https://www.biblesaysabout.com). "Bible Says About: word counts in the KJV and World English Bible for ${words.length} words, names and phrases." Source counts updated ${WORDS_DATE}. Licensed CC BY 4.0.
`, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
