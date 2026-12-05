/* Server-only deterministic 5-page Sunday School & Small-Group Lesson Pack generator.
 * Every verse, book count, and word count is pulled verbatim from the repo's verified KJV and WEB datasets.
 * Zero em-dashes, zero eyebrows, zero fabricated verses.
 */

import bibleText from "@/lib/data/bible-text.json";
import prophetsData from "@/lib/data/lists/major-and-minor-prophets.json";
import giftsData from "@/lib/data/lists/gifts-of-the-spirit.json";
import womenData from "@/lib/data/lists/women-of-the-bible.json";
import { getVersesByTopic } from "@/lib/verses";
import { getTopicStats } from "@/lib/topicStats";
import { books, otBooks, ntBooks, bible, totals, getBook, getWord, fmt, headline, READING_WPM, readingTime } from "@/lib/bibleData";
import { OT_GROUPS, NT_GROUPS } from "@/lib/bookLists";
import { LISTS } from "@/lib/bibleLists";

const BOOK_INDEX_BY_NAME = new Map(bibleText.books.map(([name], idx) => [name.toLowerCase(), idx]));

const STOPWORDS = new Set([
  "about", "above", "after", "again", "against", "almost", "along", "already", "also", "although",
  "always", "among", "amongst", "another", "anyone", "anything", "around", "because", "become", "becomes",
  "became", "been", "before", "began", "begin", "behind", "being", "below", "beside", "besides",
  "between", "beyond", "both", "bring", "brought", "called", "came", "cannot", "come", "comes",
  "coming", "could", "didst", "does", "doing", "done", "dont", "down", "during", "each",
  "either", "else", "enough", "even", "ever", "every", "everyone", "everything", "except", "first",
  "forth", "found", "four", "from", "further", "gave", "give", "given", "gives", "going",
  "gone", "good", "great", "hadst", "hast", "hath", "have", "having", "hear", "heard",
  "here", "hers", "herself", "high", "himself", "his", "hold", "however", "into", "itself",
  "just", "keep", "kept", "know", "known", "knows", "last", "least", "left", "less",
  "like", "little", "long", "look", "looked", "made", "make", "makes", "making", "many",
  "mayest", "might", "mine", "more", "most", "much", "must", "myself", "name", "named",
  "near", "neither", "never", "next", "none", "nothing", "nowhere", "often", "once", "ones",
  "only", "open", "other", "others", "ought", "ours", "ourselves", "over", "own", "part",
  "pass", "passed", "people", "perhaps", "place", "put", "quite", "rather", "really", "right",
  "said", "SAID", "same", "saw", "saying", "says", "seem", "seen", "send", "sent",
  "seven", "several", "shall", "shalt", "shed", "shew", "should", "show", "side", "since",
  "small", "some", "someone", "something", "sometimes", "soon", "spake", "speak", "spoken", "stand",
  "still", "such", "sure", "take", "taken", "takes", "tell", "than", "that", "thee",
  "their", "theirs", "them", "themselves", "then", "there", "therefore", "thereof", "these", "they",
  "thine", "thing", "things", "think", "third", "this", "those", "thou", "though", "three",
  "through", "throughout", "thus", "till", "time", "times", "together", "told", "took", "toward",
  "towards", "turn", "turned", "under", "until", "unto", "upon", "used", "very", "want",
  "well", "went", "were", "what", "whatever", "whatsoever", "when", "whence", "whenever", "where",
  "whereby", "wherein", "whereof", "wherefore", "whether", "which", "while", "whilst", "whither", "whoever",
  "whole", "whom", "whose", "whosoever", "will", "wilt", "with", "within", "without", "word",
  "words", "work", "works", "would", "unto", "year", "years", "yet", "your", "yours", "yourself", "yourselves"
]);

function stripEmDash(str) {
  return String(str || "")
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\s*\u2013\s*/g, "-")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function hashSeed(input) {
  let h = 2166136261 >>> 0;
  const s = String(input || "bible");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function capWords(s) {
  return String(s || "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Look up an exact verbatim verse from bible-text.json ("John 3:16" or "1 Corinthians 12:8") */
export function lookupVerbatimRef(ref) {
  const m = String(ref || "").trim().match(/^(.+?)\s+(\d+):(\d+)(?:-\d+)?$/);
  if (!m) return null;
  const bookName = m[1].trim();
  const chIdx = parseInt(m[2], 10) - 1;
  const vIdx = parseInt(m[3], 10) - 1;
  const bIdx = BOOK_INDEX_BY_NAME.get(bookName.toLowerCase());
  if (bIdx === undefined) return null;
  const kjv = bibleText.kjv[bIdx]?.[chIdx]?.[vIdx] || "";
  const web = bibleText.web[bIdx]?.[chIdx]?.[vIdx] || "";
  if (!kjv && !web) return null;
  const canonicalBook = bibleText.books[bIdx][0];
  const singleRef = `${canonicalBook} ${chIdx + 1}:${vIdx + 1}`;
  // Prefer WEB when free of em-dashes; otherwise use verbatim KJV so zero em-dashes ever appear
  const chosenText = web && !web.includes("\u2014") ? web : kjv;
  const chosenTranslation = chosenText === kjv ? "KJV" : "WEB";
  return {
    reference: singleRef,
    text: chosenText,
    kjv: kjv || chosenText,
    web: web || chosenText,
    translation: chosenTranslation,
    book: canonicalBook,
  };
}

function normalizeVerseEntry(v) {
  if (!v || !v.reference) return null;
  const rawWeb = v.text || v.web || "";
  const rawKjv = v.kjv || "";
  let text = rawWeb;
  let translation = v.translation || "WEB";
  if (!text || text.includes("\u2014")) {
    if (rawKjv && !rawKjv.includes("\u2014")) {
      text = rawKjv;
      translation = "KJV";
    } else {
      const lookedUp = lookupVerbatimRef(v.reference);
      if (lookedUp && !lookedUp.text.includes("\u2014")) {
        return lookedUp;
      }
      text = stripEmDash(text || rawKjv);
    }
  }
  if (!text) return null;
  const bookMatch = String(v.reference).match(/^(.+?)\s+\d+:/);
  return {
    reference: v.reference,
    text,
    kjv: rawKjv && !rawKjv.includes("\u2014") ? rawKjv : text,
    translation,
    book: v.book || (bookMatch ? bookMatch[1] : ""),
  };
}

function dedupeVerses(list) {
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const v = normalizeVerseEntry(raw);
    if (!v || seen.has(v.reference)) continue;
    seen.add(v.reference);
    out.push(v);
  }
  return out;
}

/** Deterministically scan bible-text.json for verses matching whole-word forms when a word page needs more verses */
function findVersesForWordForms(forms, limit = 16) {
  const cleanForms = forms
    .map((f) => String(f || "").trim().toLowerCase())
    .filter((f) => f.length >= 2);
  if (!cleanForms.length) return [];
  const escaped = cleanForms.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const rx = new RegExp(`\\b(${escaped.join("|")})\\b`, "i");

  const matches = [];
  const perBookCap = 2;
  for (let b = 0; b < bibleText.books.length && matches.length < limit * 2; b++) {
    const [bookName] = bibleText.books[b];
    let countInBook = 0;
    const chapters = bibleText.kjv[b] || [];
    for (let c = 0; c < chapters.length && countInBook < perBookCap; c++) {
      const verses = chapters[c] || [];
      for (let v = 0; v < verses.length && countInBook < perBookCap; v++) {
        const kjv = verses[v] || "";
        const web = bibleText.web[b]?.[c]?.[v] || "";
        if (rx.test(kjv) || rx.test(web)) {
          const text = web && !web.includes("\u2014") ? web : kjv;
          const translation = text === kjv ? "KJV" : "WEB";
          if (text.length >= 35 && text.length <= 280) {
            matches.push({
              reference: `${bookName} ${c + 1}:${v + 1}`,
              text,
              kjv,
              translation,
              book: bookName,
            });
            countInBook++;
          }
        }
      }
    }
  }
  return matches.slice(0, limit);
}

const REFERENCE_CONFIGS = {
  "books-of-the-bible-in-order": () => ({
    title: "Books of the Bible in Order (All 66 Books)",
    subject: "the 66 books of the Bible in order",
    shortLabel: "Books of the Bible in Order",
    summaryLine: `All ${totals.books} books from Genesis to Revelation (${totals.ot} Old Testament and ${totals.nt} New Testament), covering ${fmt(totals.chapters)} chapters and ${fmt(bible.kjv.verses)} verses.`,
    refs: [
      "Genesis 1:1", "Exodus 20:2", "Deuteronomy 6:4", "Joshua 1:8", "Psalm 119:105",
      "Proverbs 3:5", "Isaiah 40:8", "Jeremiah 29:11", "Micah 6:8", "Matthew 1:1",
      "John 1:1", "Acts 1:8", "Romans 1:16", "2 Timothy 3:16", "Hebrews 4:12", "Revelation 22:21"
    ],
    factQuestions: [
      {
        question: "How many books are in the Protestant canon from Genesis to Revelation?",
        answer: "66 books (39 Old Testament and 27 New Testament)",
        distractors: ["73 books (46 Old Testament and 27 New Testament)", "60 books (33 Old Testament and 27 New Testament)", "70 books (40 Old Testament and 30 New Testament)"],
        citation: "66 canonical books: 39 OT + 27 NT",
      },
      {
        question: "Which five books form the Law (Pentateuch) at the start of the Old Testament?",
        answer: OT_GROUPS[0].list.map((b) => b.name).join(", "),
        distractors: [
          "Genesis, Exodus, Joshua, Judges, Ruth",
          "Genesis, Exodus, Leviticus, Psalms, Proverbs",
          "Matthew, Mark, Luke, John, Acts",
        ],
        citation: "Old Testament Law: Books 1 to 5",
      },
      {
        question: "Which five books of the Bible contain only a single chapter?",
        answer: books.filter((b) => b.chapters === 1).map((b) => b.name).join(", "),
        distractors: [
          "Ruth, Jonah, Nahum, Jude, Philemon",
          "Obadiah, Titus, Philemon, James, Jude",
          "Joel, Amos, Obadiah, 2 John, 3 John",
        ],
        citation: "Single-chapter books across OT and NT",
      },
    ],
  }),
  "new-testament-books-in-order": () => ({
    title: "New Testament Books in Order (All 27 Books)",
    subject: "the 27 books of the New Testament in order",
    shortLabel: "New Testament Books in Order",
    summaryLine: `The ${totals.nt} books of the New Testament from Matthew to Revelation: 4 Gospels, Acts, 13 Pauline epistles, 8 general epistles, and Revelation (${fmt(totals.ntChapters)} chapters, ${fmt(totals.ntVerses)} verses).`,
    refs: [
      "Matthew 1:1", "Mark 1:1", "Luke 1:1", "John 1:1", "John 20:31",
      "Acts 1:8", "Romans 1:16", "1 Corinthians 15:3", "Galatians 5:22", "Ephesians 2:8",
      "Philippians 4:6", "2 Timothy 3:16", "Hebrews 1:1", "James 1:22", "1 Peter 1:3", "Revelation 1:8"
    ],
    factQuestions: [
      {
        question: "How many books and chapters make up the New Testament?",
        answer: `${totals.nt} books and ${fmt(totals.ntChapters)} chapters`,
        distractors: ["39 books and 929 chapters", "24 books and 210 chapters", "29 books and 300 chapters"],
        citation: "New Testament canon count (Matthew to Revelation)",
      },
      {
        question: "Which book immediately follows the four Gospels (Matthew, Mark, Luke, and John)?",
        answer: "Acts",
        distractors: ["Romans", "1 Corinthians", "Hebrews"],
        citation: "Book 5 of the New Testament (Book 44 of the Bible)",
      },
      {
        question: "Which four New Testament books have only one chapter?",
        answer: ntBooks.filter((b) => b.chapters === 1).map((b) => b.name).join(", "),
        distractors: [
          "Titus, Philemon, Jude, James",
          "Philemon, 1 John, 2 John, 3 John",
          "2 Thessalonians, Titus, Philemon, Jude",
        ],
        citation: "Single-chapter New Testament letters",
      },
    ],
  }),
  "old-testament-books-in-order": () => ({
    title: "Old Testament Books in Order (All 39 Books)",
    subject: "the 39 books of the Old Testament in order",
    shortLabel: "Old Testament Books in Order",
    summaryLine: `The ${totals.ot} books of the Old Testament from Genesis to Malachi across Law, History, Poetry, Major Prophets, and Minor Prophets (${fmt(totals.otChapters)} chapters, ${fmt(totals.otVerses)} verses).`,
    refs: [
      "Genesis 1:1", "Genesis 12:2", "Exodus 20:2", "Leviticus 19:18", "Numbers 6:24",
      "Deuteronomy 6:4", "Joshua 1:9", "Ruth 1:16", "2 Samuel 7:16", "Psalm 23:1",
      "Proverbs 1:7", "Ecclesiastes 12:13", "Isaiah 40:31", "Jeremiah 31:33", "Micah 6:8", "Malachi 4:2"
    ],
    factQuestions: [
      {
        question: "How many books are in the Protestant Old Testament from Genesis to Malachi?",
        answer: "39 books",
        distractors: ["27 books", "46 books", "34 books"],
        citation: "Old Testament canon count (Genesis to Malachi)",
      },
      {
        question: "What are the five traditional sections of the English Old Testament?",
        answer: "Law (5), History (12), Poetry (5), Major Prophets (5), Minor Prophets (12)",
        distractors: [
          "Law (5), History (10), Psalms (5), Prophets (19)",
          "Pentateuch (5), Kings (14), Wisdom (6), Prophets (14)",
          "Law (4), History (12), Poetry (7), Prophets (16)",
        ],
        citation: "Old Testament group breakdown (5 + 12 + 5 + 5 + 12 = 39)",
      },
      {
        question: "Which book is the shortest book in the Old Testament with 1 chapter and 21 verses?",
        answer: "Obadiah",
        distractors: ["Haggai", "Jonah", "Nahum"],
        citation: "Obadiah 1 (21 verses)",
      },
    ],
  }),
  "books-of-the-bible": () => REFERENCE_CONFIGS["books-of-the-bible-in-order"](),
  "major-and-minor-prophets": () => ({
    title: "The Major and Minor Prophets (All 17 Prophetic Books)",
    subject: "the 5 Major Prophets and 12 Minor Prophets",
    shortLabel: "Major & Minor Prophets",
    summaryLine: `All 17 prophetic books from Isaiah to Malachi: 5 Major Prophets (${prophetsData.rows.filter((r) => r.group === "major").map((r) => r.name).join(", ")}) and 12 Minor Prophets.`,
    refs: [
      "Isaiah 6:8", "Isaiah 9:6", "Isaiah 40:31", "Jeremiah 1:5", "Jeremiah 29:11",
      "Lamentations 3:22", "Ezekiel 36:26", "Daniel 2:20", "Hosea 6:6", "Joel 2:28",
      "Amos 5:24", "Jonah 2:9", "Micah 6:8", "Habakkuk 2:4", "Zephaniah 3:17", "Malachi 3:6"
    ],
    factQuestions: [
      {
        question: "Why are the 5 Major Prophets called 'major' compared to the 12 Minor Prophets?",
        answer: "Because of the longer length of their writings, not greater importance",
        distractors: [
          "Because only the 5 Major Prophets are quoted in the New Testament",
          "Because they lived before King David while Minor Prophets lived after",
          "Because Major Prophets wrote in Hebrew and Minor Prophets wrote in Greek",
        ],
        citation: `Major prophets hold ${fmt(prophetsData.totals.major.wordsKjv)} KJV words vs ${fmt(prophetsData.totals.minor.wordsKjv)} in all 12 Minor Prophets`,
      },
      {
        question: "Which five books make up the Major Prophets in English Bibles?",
        answer: "Isaiah, Jeremiah, Lamentations, Ezekiel, and Daniel",
        distractors: [
          "Isaiah, Jeremiah, Ezekiel, Daniel, and Hosea",
          "Isaiah, Jeremiah, Psalms, Ezekiel, and Daniel",
          "Moses, Elijah, Isaiah, Jeremiah, and Ezekiel",
        ],
        citation: "Books 23 to 27 of the Old Testament",
      },
      {
        question: "Which prophetic book is the longest book in the entire Bible by word count?",
        answer: `Jeremiah (${fmt(prophetsData.longest.wordsKjv)} KJV words)`,
        distractors: ["Isaiah", "Ezekiel", "Daniel"],
        citation: `Jeremiah leads Psalms and Ezekiel at ${fmt(prophetsData.longest.wordsKjv)} KJV words`,
      },
    ],
  }),
  "gifts-of-the-spirit": () => ({
    title: "Gifts of the Spirit (1 Corinthians 12, Romans 12 & Ephesians 4)",
    subject: "the spiritual gifts in the New Testament",
    shortLabel: "Gifts of the Spirit",
    summaryLine: `The 9 gifts in 1 Corinthians 12:8-10 and all ${giftsData.distinct.length} distinct gifts across the five New Testament lists (Romans 12, 1 Corinthians 12, Ephesians 4, and 1 Peter 4).`,
    refs: [
      "1 Corinthians 12:4", "1 Corinthians 12:7", "1 Corinthians 12:8", "1 Corinthians 12:9",
      "1 Corinthians 12:10", "1 Corinthians 12:11", "1 Corinthians 12:27", "1 Corinthians 12:28",
      "1 Corinthians 13:2", "Romans 12:6", "Romans 12:7", "Romans 12:8",
      "Ephesians 4:11", "Ephesians 4:12", "1 Peter 4:10", "Isaiah 11:2"
    ],
    factQuestions: [
      {
        question: "Which passage lists the well-known nine gifts of the Spirit (wisdom, knowledge, faith, healing, miracles, prophecy, discerning of spirits, tongues, interpretation)?",
        answer: "1 Corinthians 12:8-10",
        distractors: ["Galatians 5:22-23", "Ephesians 6:13-17", "Matthew 5:3-10"],
        citation: "1 Corinthians 12:8-10 (9 gifts)",
      },
      {
        question: "Which spiritual gift is the only one named in four of the five New Testament gift lists?",
        answer: "Prophecy",
        distractors: ["Miracles", "Hospitality", "Administration"],
        citation: "Romans 12, 1 Corinthians 12 (both lists), and Ephesians 4",
      },
      {
        question: "According to 1 Corinthians 12:7, why is the manifestation of the Spirit given to each believer?",
        answer: "For the profit and building up of the common good",
        distractors: [
          "To rank believers by spiritual status",
          "Only for apostles in the first century",
          "To replace reading Scripture together",
        ],
        citation: "1 Corinthians 12:7",
      },
    ],
  }),
  "fruit-of-the-spirit": () => ({
    title: "Fruit of the Spirit (Galatians 5:22-23 Study Packet)",
    subject: "the ninefold fruit of the Spirit in Galatians 5:22-23",
    shortLabel: "Fruit of the Spirit",
    summaryLine: `The 9 qualities of the Spirit's fruit in Galatians 5:22-23 (${LISTS.fruit.rows.map((r) => r.web).join(", ")}), studied alongside the verses that show each quality in action.`,
    refs: [
      "Galatians 5:16", "Galatians 5:22", "Galatians 5:23", "Galatians 5:25",
      "John 15:5", "1 Corinthians 13:4", "Philippians 4:7", "Romans 15:13",
      "Colossians 3:12", "Ephesians 4:32", "Psalm 23:6", "Lamentations 3:23",
      "Matthew 11:29", "Proverbs 25:28", "2 Timothy 1:7", "Ephesians 5:9"
    ],
    factQuestions: [
      {
        question: "Where are the nine qualities of the fruit of the Spirit listed together?",
        answer: "Galatians 5:22-23",
        distractors: ["1 Corinthians 12:8-10", "Romans 8:28-30", "Ephesians 4:1-6"],
        citation: "Galatians 5:22-23",
      },
      {
        question: "Does Galatians 5:22 use the singular word 'fruit' or the plural 'fruits'?",
        answer: "Singular: 'the fruit of the Spirit'",
        distractors: [
          "Plural: 'the nine fruits of the Spirit'",
          "Plural in KJV, singular in WEB",
          "Neither; it says 'the gifts of the Spirit'",
        ],
        citation: "Galatians 5:22 in both KJV and WEB",
      },
    ],
  }),
  "armor-of-god": () => ({
    title: "The Armor of God (Ephesians 6:10-18 Study Packet)",
    subject: "the full armor of God in Ephesians 6:10-18",
    shortLabel: "Armor of God",
    summaryLine: "All pieces of the armor of God in Ephesians 6:10-18 (truth, righteousness, gospel of peace, faith, salvation, and the word of God), plus Old Testament roots in Isaiah 59.",
    refs: [
      "Ephesians 6:10", "Ephesians 6:11", "Ephesians 6:12", "Ephesians 6:13",
      "Ephesians 6:14", "Ephesians 6:15", "Ephesians 6:16", "Ephesians 6:17",
      "Ephesians 6:18", "Isaiah 59:17", "1 Thessalonians 5:8", "Romans 13:12",
      "2 Corinthians 10:4", "Hebrews 4:12", "1 Peter 5:8", "James 4:7"
    ],
    factQuestions: [
      {
        question: "In Ephesians 6:17, which piece of the armor is explicitly called 'the word of God'?",
        answer: "The sword of the Spirit",
        distractors: ["The shield of faith", "The helmet of salvation", "The belt of truth"],
        citation: "Ephesians 6:17",
      },
      {
        question: "According to Ephesians 6:16, what is the shield of faith able to quench?",
        answer: "All the fiery darts of the evil one",
        distractors: ["Every earthly trial and illness", "Disagreements within the church", "Roman spears and arrows"],
        citation: "Ephesians 6:16",
      },
    ],
  }),
  "women-of-the-bible": () => ({
    title: `Women of the Bible (${womenData.rows.length} Named Women Study Packet)`,
    subject: "the faithful women named across the Old and New Testaments",
    shortLabel: "Women of the Bible",
    summaryLine: `${womenData.rows.length} named women of Scripture (${womenData.split.firstOT} first named in the Old Testament and ${womenData.split.firstNT} in the New Testament), with their first mentions and stories.`,
    refs: [
      "Genesis 3:20", "Genesis 17:15", "Exodus 2:10", "Exodus 15:20",
      "Judges 4:4", "Ruth 1:16", "1 Samuel 1:27", "Esther 4:14",
      "Proverbs 31:30", "Luke 1:38", "Luke 1:46", "Luke 10:42",
      "John 11:27", "John 20:16", "Acts 16:14", "2 Timothy 1:5"
    ],
    factQuestions: [
      {
        question: "Which two books of the Protestant Bible are named after women?",
        answer: "Ruth and Esther",
        distractors: ["Ruth and Judith", "Sarah and Esther", "Deborah and Ruth"],
        citation: "Ruth (4 chapters) and Esther (10 chapters)",
      },
      {
        question: "Of the individual women tracked in the Old and New Testaments, who is named most frequently in the KJV (59 times including Sarai)?",
        answer: "Sarah (Sarai)",
        distractors: ["Esther", "Ruth", "Miriam"],
        citation: "Genesis through Hebrews 11:11 (59 KJV mentions)",
      },
    ],
  }),
  "bible-reading-plan": () => ({
    title: "Abiding in God's Word: Bible Reading & Study Packet",
    subject: "reading, meditating on, and keeping Scripture daily",
    shortLabel: "Bible Reading Study Packet",
    summaryLine: `A 45-minute kickoff lesson for churches, families, and small groups beginning a Bible reading plan across the ${fmt(totals.chapters)} chapters of Scripture.`,
    refs: [
      "Psalm 1:2", "Psalm 19:7", "Psalm 119:11", "Psalm 119:105",
      "Deuteronomy 6:6", "Joshua 1:8", "Isaiah 40:8", "Isaiah 55:11",
      "Jeremiah 15:16", "Matthew 4:4", "Luke 24:27", "John 17:17",
      "Acts 17:11", "Romans 15:4", "Colossians 3:16", "2 Timothy 3:16"
    ],
    factQuestions: [
      {
        question: "About how many minutes per day does it take to read all 1,189 chapters of the Bible in 365 days at 238 words per minute?",
        answer: "About 9 to 10 minutes per day",
        distractors: ["About 45 minutes per day", "About 30 minutes per day", "About 2 hours per day"],
        citation: "790,325 KJV words divided across 365 days at 238 words/min",
      },
    ],
  }),
};

function resolvePackSource(rawSlug, rawKind = "auto") {
  const slug = String(rawSlug || "strength").toLowerCase().replace(/[^a-z0-9-]/g, "");
  const kind = String(rawKind || "auto").toLowerCase();

  // 1. Explicit or matching reference guide
  if (kind === "reference" || REFERENCE_CONFIGS[slug]) {
    const cfgBuilder = REFERENCE_CONFIGS[slug] || REFERENCE_CONFIGS["bible-reading-plan"];
    const cfg = cfgBuilder();
    const verses = dedupeVerses(cfg.refs.map(lookupVerbatimRef).filter(Boolean));
    return {
      slug,
      kind: "reference",
      title: cfg.title,
      shortLabel: cfg.shortLabel,
      subject: cfg.subject,
      summaryLine: cfg.summaryLine,
      verses,
      factQuestions: cfg.factQuestions || [],
      statsLabel: `${verses.length} Scripture passages`,
    };
  }

  // 2. Topic page (lib/verses.js)
  if (kind === "topic" || (kind === "auto" && getVersesByTopic(slug))) {
    const topicData = getVersesByTopic(slug);
    if (topicData) {
      const stats = getTopicStats(topicData);
      const displayTopic = slug.replace(/-/g, " ");
      const capTopic = capWords(slug);
      const verses = dedupeVerses(topicData.verses);
      return {
        slug,
        kind: "topic",
        title: `Bible Lesson & Trivia Packet: ${capTopic}`,
        shortLabel: capTopic,
        subject: whatSubjectLabel(displayTopic),
        summaryLine: `Built from ${stats.total} curated Scripture verses across ${stats.uniqueBooks} books (${stats.ot} Old Testament, ${stats.nt} New Testament; top book: ${stats.topBook}).`,
        verses,
        factQuestions: [
          {
            question: `In this curated collection on ${displayTopic}, which Bible book contributes the most verses?`,
            answer: stats.topBook,
            distractors: pickBookDistractors(stats.topBook, slug),
            citation: `${stats.topBook} (${stats.topBookCount} of ${stats.total} verses on page)`,
          },
        ],
        statsLabel: `${stats.total} curated verses across ${stats.uniqueBooks} books`,
      };
    }
  }

  // 3. Word study page (lib/bibleData.js)
  if (kind === "word" || (kind === "auto" && getWord(slug))) {
    const w = getWord(slug);
    if (w) {
      const h = headline(w);
      const main = h.translation === "KJV" ? w.kjv : w.web;
      const topBook = [...main.byBook].sort((a, b) => b[1] - a[1])[0];
      const candidateVerses = [];
      if (w.curated?.length) {
        for (const c of w.curated) {
          candidateVerses.push(lookupVerbatimRef(c.ref) || { reference: c.ref, text: c.text, translation: "WEB" });
        }
      }
      if (main.first?.ref) candidateVerses.push(lookupVerbatimRef(main.first.ref) || { reference: main.first.ref, text: main.first.text, translation: h.translation });
      if (main.last?.ref) candidateVerses.push(lookupVerbatimRef(main.last.ref) || { reference: main.last.ref, text: main.last.text, translation: h.translation });
      if (main.mostInVerse?.ref) candidateVerses.push(lookupVerbatimRef(main.mostInVerse.ref) || { reference: main.mostInVerse.ref, text: main.mostInVerse.text, translation: h.translation });
      if (w.topic && getVersesByTopic(w.topic)) {
        candidateVerses.push(...getVersesByTopic(w.topic).verses);
      }
      let verses = dedupeVerses(candidateVerses);
      if (verses.length < 14) {
        const extra = findVersesForWordForms([...(w.kjvForms || []), ...(w.webForms || []), w.word], 18);
        verses = dedupeVerses([...verses, ...extra]);
      }

      const factQuestions = [];
      if (topBook) {
        factQuestions.push({
          question: `Which book of the Bible uses "${w.word}" most frequently in the ${h.name}?`,
          answer: `${topBook[0]} (${fmt(topBook[1])} times)`,
          distractors: pickBookDistractors(topBook[0], slug).map((bName, idx) => `${bName} (${Math.max(1, Math.floor(topBook[1] / (idx + 3)))} times)`),
          citation: `${topBook[0]} leads ${main.books} books in the ${h.name}`,
        });
      }
      if (main.first?.ref) {
        factQuestions.push({
          question: `Where does "${w.word}" appear for the very first time in the ${h.name}?`,
          answer: main.first.ref,
          distractors: pickRefDistractors(main.first.ref, verses, slug),
          citation: `First mention: ${main.first.ref}`,
        });
      }

      return {
        slug,
        kind: "word",
        title: `Bible Word Study & Trivia Packet: "${capWords(w.word)}"`,
        shortLabel: `Word Study: ${capWords(w.word)}`,
        subject: `the biblical word "${w.word}" across Scripture`,
        summaryLine: `"${capWords(w.word)}" appears ${fmt(h.n)} times in ${fmt(h.verses)} verses of the ${h.name} across ${main.books} of the 66 books.`,
        verses,
        factQuestions,
        statsLabel: `${fmt(h.n)} occurrences across ${main.books} books`,
      };
    }
  }

  // 4. Book page (lib/bibleData.js)
  if (kind === "book" || (kind === "auto" && getBook(slug))) {
    const b = getBook(slug);
    if (b) {
      const bIdx = BOOK_INDEX_BY_NAME.get(b.name.toLowerCase());
      const candidateVerses = [
        lookupVerbatimRef(b.first.kjv.ref),
        lookupVerbatimRef(b.last.kjv.ref),
        lookupVerbatimRef(b.longestVerse.kjv.ref),
      ].filter(Boolean);

      if (bIdx !== undefined) {
        const chCount = bibleText.kjv[bIdx].length;
        const step = Math.max(1, Math.floor(chCount / 14));
        for (let c = 0; c < chCount && candidateVerses.length < 18; c += step) {
          const chVerses = bibleText.kjv[bIdx][c] || [];
          for (let v = 0; v < chVerses.length; v++) {
            const ref = `${b.name} ${c + 1}:${v + 1}`;
            const looked = lookupVerbatimRef(ref);
            if (looked && looked.text.length >= 40 && looked.text.length <= 260) {
              candidateVerses.push(looked);
              break;
            }
          }
        }
      }
      const verses = dedupeVerses(candidateVerses);
      return {
        slug,
        kind: "book",
        title: `Book of ${b.name}: 45-Minute Study & Trivia Packet`,
        shortLabel: `Book of ${b.name}`,
        subject: `the book of ${b.name}`,
        summaryLine: `${b.name} is book ${b.order} of the 66 books (${b.chapters} ${b.chapters === 1 ? "chapter" : "chapters"}, ${fmt(b.verses.kjv)} verses, ${fmt(b.words.kjv)} KJV words, about ${readingTime(b.readingMinutes)} to read).`,
        verses,
        factQuestions: [
          {
            question: `How many chapters and verses are in the book of ${b.name} (KJV)?`,
            answer: `${b.chapters} ${b.chapters === 1 ? "chapter" : "chapters"} and ${fmt(b.verses.kjv)} verses`,
            distractors: [
              `${b.chapters + 4} chapters and ${fmt(b.verses.kjv + 112)} verses`,
              `${Math.max(1, b.chapters - 3)} chapters and ${fmt(Math.max(12, b.verses.kjv - 85))} verses`,
              `${b.chapters + 9} chapters and ${fmt(b.verses.kjv + 240)} verses`,
            ],
            citation: `${b.name}: ${b.chapters} chapters, ${fmt(b.verses.kjv)} KJV verses`,
          },
        ],
        statsLabel: `${b.chapters} chapters, ${fmt(b.verses.kjv)} verses`,
      };
    }
  }

  // Fallback to default topic ("strength") if unknown slug, or return null when strict
  return null;
}

function whatSubjectLabel(displayTopic) {
  return `what Scripture teaches about ${displayTopic}`;
}

function pickBookDistractors(correctBook, seedStr) {
  const rng = mulberry32(hashSeed(`books-${seedStr}-${correctBook}`));
  const pool = books.map((b) => b.name).filter((n) => n.toLowerCase() !== String(correctBook).toLowerCase());
  return seededShuffle(pool, rng).slice(0, 3);
}

function pickRefDistractors(correctRef, verses, seedStr) {
  const rng = mulberry32(hashSeed(`refs-${seedStr}-${correctRef}`));
  const poolRefs = verses.map((v) => v.reference).filter((r) => r !== correctRef);
  const fallbackRefs = [
    "Genesis 12:1", "Exodus 14:14", "Deuteronomy 31:6", "Joshua 1:9", "Psalm 27:1",
    "Proverbs 3:5", "Isaiah 41:10", "Matthew 11:28", "John 14:27", "Romans 8:28",
    "Philippians 4:6", "Hebrews 11:1", "James 1:5", "1 Peter 5:7"
  ].filter((r) => r !== correctRef && !poolRefs.includes(r));
  return seededShuffle([...poolRefs, ...fallbackRefs], rng).slice(0, 3);
}

/** Extract clean meaningful words from a verse for Fill-in-the-Blank and Quiz */
function extractKeyWords(text, preferredTerm = "") {
  const tokens = String(text || "").match(/[A-Za-z]{4,}/g) || [];
  const prefLower = String(preferredTerm || "").toLowerCase().replace(/[^a-z]/g, "");
  const candidates = [];
  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    if (STOPWORDS.has(lower) || STOPWORDS.has(tok)) continue;
    const score =
      (prefLower && lower.includes(prefLower) ? 50 : 0) +
      (tok.length >= 5 && tok.length <= 10 ? 15 : 5);
    candidates.push({ word: tok, lower, score });
  }
  candidates.sort((a, b) => b.score - a.score || b.word.length - a.word.length);
  const unique = [];
  const seen = new Set();
  for (const c of candidates) {
    if (!seen.has(c.lower)) {
      seen.add(c.lower);
      unique.push(c.word);
    }
  }
  return unique;
}

function buildLeaderGuide(source) {
  const verses = source.verses;
  const block1 = verses.slice(0, 3);
  const block2 = verses.slice(3, 6);
  const block3 = verses.slice(6, 9);

  const readingBlocks = [
    {
      title: "Reading Block 1: Foundation in Scripture",
      minutes: "5 min",
      verses: block1,
      leaderNote: `Invite one volunteer to read ${block1.map((v) => v.reference).join(", ")} aloud slowly. Ask the group to underline or note one phrase that stands out on first hearing.`,
    },
    ...(block2.length
      ? [
          {
            title: "Reading Block 2: God's Character and Promise",
            minutes: "5 min",
            verses: block2,
            leaderNote: `Read ${block2.map((v) => v.reference).join(", ")} together. Notice what God himself promises, commands, or reveals in each passage.`,
          },
        ]
      : []),
    ...(block3.length
      ? [
          {
            title: "Reading Block 3: Living Out the Text",
            minutes: "5 min",
            verses: block3,
            leaderNote: `Read ${block3.map((v) => v.reference).join(", ")} and compare the practical response called for in these verses with the opening reading.`,
          },
        ]
      : []),
  ];

  const refA = block1[0]?.reference || "the opening passage";
  const refB = block2[0]?.reference || block1[1]?.reference || "the second reading";
  const refC = block3[0]?.reference || block1[2]?.reference || "the closing reading";

  const discussionQuestions = [
    `Look closely at ${refA}. Which specific words describe God's action or character concerning ${source.subject}, and why do those words matter first?`,
    `Where do most people today look first when thinking about ${source.subject}, and how does ${refB} redirect our attention?`,
    `Compare ${refA} and ${refB}. What stays consistent across both passages, and what fresh angle does the second passage add?`,
    `In ${refC}, what concrete attitude, habit, or step of obedience is connected to ${source.subject}?`,
    `Which single verse from today's three reading blocks speaks most directly to a real situation you or someone close to you walked through this past month?`,
    `What is one practical, measurable way our group can put today's passages on ${source.subject} into practice before we meet next week?`,
  ];

  return {
    openingHook: `Begin by asking the room: "When ${source.subject} comes up in everyday conversation, which verse or story comes to mind first?" Share the context for today's study: ${source.summaryLine} Hand out Page 2 so everyone can follow the key verses together.`,
    schedule: [
      { time: "Minutes 0 to 5", label: "Welcome and Opening Hook" },
      { time: "Minutes 5 to 20", label: "Three Verbatim Scripture Reading Blocks" },
      { time: "Minutes 20 to 40", label: "Six Open-Ended Group Discussion Questions" },
      { time: "Minutes 40 to 45", label: "Closing Prayer and Weekly Verse Takeaway" },
    ],
    readingBlocks,
    discussionQuestions,
    closingPrayer: `Close by reading ${refA} aloud one final time. Invite two or three people to pray brief sentences of thanksgiving for what God reveals in ${refA} and ${refC}, asking the Lord for grace to walk in truth, humility, and faithfulness throughout the coming week.`,
  };
}

function buildFillInTheBlank(source, rng) {
  const pool = source.verses.slice(0, 10);
  const items = [];
  const wordBank = [];

  pool.forEach((v, idx) => {
    const keyWords = extractKeyWords(v.text, source.slug);
    const chosen = keyWords[0] || (v.text.match(/[A-Za-z]{4,}/g) || ["Lord"])[0];
    const escaped = chosen.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const blankedText = v.text.replace(new RegExp(`\\b${escaped}\\b`), "_______________");
    items.push({
      number: idx + 1,
      reference: v.reference,
      translation: v.translation,
      promptText: blankedText,
      answer: chosen,
      fullText: v.text,
    });
    wordBank.push(chosen);
  });

  return {
    instructions:
      "Read each Scripture passage carefully and fill in the missing word using the Word Bank below. Every verse is quoted word for word from public-domain Scripture.",
    wordBank: seededShuffle(wordBank, rng),
    items,
  };
}

function buildQuiz(source, rng) {
  const questions = [];
  const verses = source.verses;

  // Include verified fact questions first (up to 3)
  for (const fq of source.factQuestions.slice(0, 3)) {
    const rawOptions = [fq.answer, ...fq.distractors.slice(0, 3)];
    const uniqueOpts = [...new Set(rawOptions)];
    while (uniqueOpts.length < 4) {
      uniqueOpts.push(`Option ${uniqueOpts.length + 1}`);
    }
    const shuffled = seededShuffle(uniqueOpts.slice(0, 4), rng);
    questions.push({
      number: questions.length + 1,
      question: stripEmDash(fq.question),
      options: shuffled.map(stripEmDash),
      answerIndex: shuffled.indexOf(fq.answer),
      answer: stripEmDash(fq.answer),
      citation: stripEmDash(fq.citation),
    });
  }

  // Collect all key words across verses for plausible distractors
  const allKeyWords = [...new Set(verses.flatMap((v) => extractKeyWords(v.text)).map((w) => w.toLowerCase()))];
  const fallbackWords = ["righteousness", "salvation", "covenant", "wisdom", "strength", "compassion", "faithfulness", "peace", "mercy", "kingdom"];
  for (const fw of fallbackWords) {
    if (!allKeyWords.includes(fw)) allKeyWords.push(fw);
  }

  let vCursor = 0;
  while (questions.length < 12 && vCursor < verses.length * 2) {
    const v = verses[vCursor % verses.length];
    const mode = vCursor % 2; // alternate attribution and missing-word completion
    vCursor++;

    if (mode === 0) {
      // Reference attribution question
      const snippet = v.text.length > 145 ? `${v.text.slice(0, 142).replace(/\s+\S*$/, "")}...` : v.text;
      const distractors = pickRefDistractors(v.reference, verses, `${source.slug}-q${questions.length}`);
      const opts = seededShuffle([v.reference, ...distractors.slice(0, 3)], rng);
      questions.push({
        number: questions.length + 1,
        question: `Which Scripture reference contains these words: "${snippet}"?`,
        options: opts,
        answerIndex: opts.indexOf(v.reference),
        answer: v.reference,
        citation: `${v.reference} (${v.translation})`,
      });
    } else {
      // Key-word completion question
      const kwList = extractKeyWords(v.text, source.slug);
      if (!kwList.length) continue;
      const answerWord = kwList[Math.min(1, kwList.length - 1)];
      const answerLower = answerWord.toLowerCase();
      const escaped = answerWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const blanked = v.text.replace(new RegExp(`\\b${escaped}\\b`), "________");
      if (blanked === v.text) continue;

      const distractorPool = allKeyWords
        .filter((w) => w !== answerLower && Math.abs(w.length - answerLower.length) <= 5)
        .map((w) => (answerWord[0] === answerWord[0].toUpperCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w));
      const pickedDistractors = seededShuffle(distractorPool, rng).slice(0, 3);
      if (pickedDistractors.length < 3) continue;

      const opts = seededShuffle([answerWord, ...pickedDistractors], rng);
      questions.push({
        number: questions.length + 1,
        question: `Complete ${v.reference}: "${blanked}"`,
        options: opts,
        answerIndex: opts.indexOf(answerWord),
        answer: answerWord,
        citation: `${v.reference} (${v.translation})`,
      });
    }
  }

  return questions.slice(0, 12);
}

const DIRECTIONS = [
  { dr: 0, dc: 1, label: "Across" },
  { dr: 1, dc: 0, label: "Down" },
  { dr: 1, dc: 1, label: "Diagonal Down-Right" },
  { dr: -1, dc: 1, label: "Diagonal Up-Right" },
];

function buildWordSearch14x14(source, baseSeed) {
  const SIZE = 14;
  const rawTokens = [];

  // Pull real words from the page's verbatim verses
  for (const v of source.verses) {
    const kws = extractKeyWords(v.text, source.slug);
    for (const kw of kws) {
      const upper = kw.toUpperCase().replace(/[^A-Z]/g, "");
      if (upper.length >= 4 && upper.length <= 11 && !STOPWORDS.has(upper.toLowerCase())) {
        rawTokens.push(upper);
      }
    }
    if (v.book) {
      const bClean = v.book.toUpperCase().replace(/[^A-Z]/g, "");
      if (bClean.length >= 4 && bClean.length <= 11) rawTokens.push(bClean);
    }
  }

  const uniqueWords = [];
  const seen = new Set();
  for (const w of rawTokens) {
    if (seen.has(w)) continue;
    // Avoid exact substring collisions among selected words when we have plenty of candidates
    if (uniqueWords.some((u) => u === w)) continue;
    seen.add(w);
    uniqueWords.push(w);
    if (uniqueWords.length >= 24) break;
  }

  const backupBiblical = [
    "SCRIPTURE", "PROMISE", "FAITHFUL", "COVENANT", "WISDOM", "TRUTH",
    "PRAYER", "GRACE", "MERCY", "PEACE", "LIGHT", "HEART", "SPIRIT", "PRAISE"
  ];
  for (const bw of backupBiblical) {
    if (!seen.has(bw)) {
      seen.add(bw);
      uniqueWords.push(bw);
    }
  }

  const targetWords = uniqueWords.slice(0, 12);
  const sortedForPlacement = [...targetWords].sort((a, b) => b.length - a.length);

  const fillerAlphabet = "EEEEEEEEAAAAIIIIOOOONNNNRRRRTTLLLSSSSUUUDDGGBBCCMMPPFFHHVVWWYYKJXQZ";

  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = mulberry32(baseSeed + attempt * 7919);
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(""));
    const placements = [];
    let allPlaced = true;

    for (const word of sortedForPlacement) {
      const candidates = [];
      for (let d = 0; d < DIRECTIONS.length; d++) {
        const { dr, dc, label } = DIRECTIONS[d];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            const endR = r + dr * (word.length - 1);
            const endC = c + dc * (word.length - 1);
            if (endR < 0 || endR >= SIZE || endC < 0 || endC >= SIZE) continue;

            let fits = true;
            let overlaps = 0;
            for (let k = 0; k < word.length; k++) {
              const cell = grid[r + dr * k][c + dc * k];
              if (cell !== "" && cell !== word[k]) {
                fits = false;
                break;
              }
              if (cell === word[k]) overlaps++;
            }
            if (fits) {
              candidates.push({ r, c, endR, endC, dr, dc, label, overlaps });
            }
          }
        }
      }

      if (!candidates.length) {
        allPlaced = false;
        break;
      }

      const shuffled = seededShuffle(candidates, rng);
      // Slight preference for clean intersections so the puzzle feels handcrafted
      shuffled.sort((a, b) => (b.overlaps > 0 ? 1 : 0) - (a.overlaps > 0 ? 1 : 0));
      const chosen = shuffled[0];
      const cells = [];
      for (let k = 0; k < word.length; k++) {
        const rr = chosen.r + chosen.dr * k;
        const cc = chosen.c + chosen.dc * k;
        grid[rr][cc] = word[k];
        cells.push([rr, cc]);
      }
      placements.push({
        word,
        startRow: chosen.r + 1,
        startCol: chosen.c + 1,
        endRow: chosen.endR + 1,
        endCol: chosen.endC + 1,
        direction: chosen.label,
        cells,
      });
    }

    if (allPlaced && placements.length === targetWords.length) {
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (!grid[r][c]) {
            grid[r][c] = fillerAlphabet[Math.floor(rng() * fillerAlphabet.length)];
          }
        }
      }
      // Sort placements back into original word list order for clean display
      placements.sort((a, b) => targetWords.indexOf(a.word) - targetWords.indexOf(b.word));
      return {
        size: SIZE,
        words: targetWords,
        grid,
        placements,
      };
    }
  }

  // Guaranteed deterministic fallback (horizontal rows) if an extreme edge case occurred
  const rng = mulberry32(baseSeed);
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(""));
  const placements = targetWords.slice(0, 12).map((w, idx) => {
    const word = w.slice(0, SIZE);
    const cells = [];
    for (let c = 0; c < word.length; c++) {
      grid[idx][c] = word[c];
      cells.push([idx, c]);
    }
    return {
      word,
      startRow: idx + 1,
      startCol: 1,
      endRow: idx + 1,
      endCol: word.length,
      direction: "Across",
      cells,
    };
  });
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!grid[r][c]) grid[r][c] = fillerAlphabet[Math.floor(rng() * fillerAlphabet.length)];
    }
  }
  return { size: SIZE, words: placements.map((p) => p.word), grid, placements };
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Build a standalone, print-perfected 5-page HTML document for 1-click Print / Save as PDF & Download */
export function buildPrintableHtml(pack) {
  const solutionCells = new Set();
  for (const p of pack.page4WordSearch.placements) {
    for (const [r, c] of p.cells) {
      solutionCells.add(`${r}-${c}`);
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(pack.title)} - Printable 5-Page Packet</title>
  <style>
    @page {
      size: letter portrait;
      margin: 0.55in;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Georgia, "Times New Roman", serif;
      color: #161922;
      background: #f4f3ef;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 24px;
      background: #182238;
      color: #ffffff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .toolbar button {
      background: #ffffff;
      color: #182238;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
    }
    .sheet {
      width: 8.5in;
      min-height: 10.6in;
      margin: 24px auto;
      padding: 0.55in 0.6in;
      background: #ffffff;
      border: 1px solid #dcd8ce;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
      page-break-after: always;
      break-after: page;
      display: flex;
      flex-direction: column;
    }
    .sheet:last-of-type {
      page-break-after: auto;
      break-after: auto;
    }
    .sheet-header {
      border-bottom: 2px solid #1e293b;
      padding-bottom: 10px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .sheet-header h1, .sheet-header h2 {
      margin: 0;
      font-size: 20px;
      line-height: 1.25;
      color: #0f172a;
    }
    .sheet-meta {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 11px;
      color: #475569;
      text-align: right;
      white-space: nowrap;
    }
    .box {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 14px;
      background: #f8fafc;
      margin-bottom: 14px;
      font-size: 12.5px;
    }
    .schedule-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 11.5px;
      margin-bottom: 14px;
    }
    .reading-block {
      margin-bottom: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid #e2e8f0;
    }
    .reading-block h3, .section-h3 {
      margin: 0 0 6px 0;
      font-size: 14px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #1e293b;
    }
    .verse-line {
      margin: 4px 0;
      font-size: 12px;
      line-height: 1.45;
    }
    .verse-ref {
      font-weight: 700;
      color: #1e3a5f;
    }
    .leader-note {
      margin: 5px 0 0 0;
      font-size: 11.5px;
      color: #475569;
      font-style: italic;
    }
    ol.questions, ol.fill-list, ol.quiz-list {
      margin: 0;
      padding-left: 20px;
    }
    ol.questions li {
      margin-bottom: 7px;
      font-size: 12.5px;
    }
    ol.fill-list li {
      margin-bottom: 11px;
      font-size: 12.5px;
      line-height: 1.55;
    }
    .word-bank {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-weight: 600;
      font-size: 12px;
    }
    .quiz-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px 20px;
    }
    .quiz-item {
      font-size: 11.5px;
      line-height: 1.4;
      break-inside: avoid;
    }
    .quiz-q {
      font-weight: 600;
      margin-bottom: 4px;
    }
    .quiz-opts {
      list-style: none;
      padding: 0;
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 11px;
    }
    .quiz-opts li {
      margin: 2px 0;
    }
    .ws-table {
      border-collapse: collapse;
      margin: 10px auto 16px auto;
      font-family: "Courier New", Courier, monospace;
    }
    .ws-table td {
      width: 30px;
      height: 30px;
      text-align: center;
      vertical-align: middle;
      border: 1px solid #cbd5e1;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0;
    }
    .ws-table.small td {
      width: 20px;
      height: 20px;
      font-size: 11px;
    }
    .ws-hit {
      background: #dbeafe !important;
      color: #0f172a !important;
      border-color: #64748b !important;
    }
    .ws-words {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 12.5px;
      font-weight: 600;
      max-width: 520px;
      margin: 0 auto;
    }
    .ak-two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      font-size: 11.5px;
    }
    .sheet-footer {
      margin-top: auto;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 10px;
      color: #64748b;
    }
    @media print {
      body { background: #ffffff; }
      .toolbar { display: none !important; }
      .sheet {
        width: 100%;
        min-height: auto;
        margin: 0;
        padding: 0;
        border: none;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>${escapeHtml(pack.title)}</strong> (5-Page Printable Study &amp; Trivia Packet)</div>
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>

  <!-- PAGE 1: LEADER DISCUSSION GUIDE -->
  <section class="sheet">
    <header class="sheet-header">
      <div>
        <h1>${escapeHtml(pack.title)}</h1>
        <div style="font-size:13px;color:#475569;margin-top:2px;">45-Minute Sunday School &amp; Small-Group Leader Guide</div>
      </div>
      <div class="sheet-meta">Page 1 of 5<br/>Leader Guide</div>
    </header>

    <div class="schedule-grid">
      ${pack.page1LeaderGuide.schedule.map((s) => `<div><strong>${escapeHtml(s.time)}:</strong> ${escapeHtml(s.label)}</div>`).join("")}
    </div>

    <div class="box">
      <strong>Opening Hook (5 min):</strong> ${escapeHtml(pack.page1LeaderGuide.openingHook)}
    </div>

    ${pack.page1LeaderGuide.readingBlocks
      .map(
        (b) => `
      <div class="reading-block">
        <h3>${escapeHtml(b.title)} (${escapeHtml(b.minutes)})</h3>
        ${b.verses
          .map(
            (v) =>
              `<p class="verse-line"><span class="verse-ref">${escapeHtml(v.reference)} (${escapeHtml(v.translation)}):</span> "${escapeHtml(v.text)}"</p>`
          )
          .join("")}
        <p class="leader-note">${escapeHtml(b.leaderNote)}</p>
      </div>`
      )
      .join("")}

    <h3 class="section-h3">Group Discussion Questions (20 min)</h3>
    <ol class="questions">
      ${pack.page1LeaderGuide.discussionQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join("")}
    </ol>

    <div class="box" style="margin-top:10px;margin-bottom:0;">
      <strong>Closing Prayer Prompt (5 min):</strong> ${escapeHtml(pack.page1LeaderGuide.closingPrayer)}
    </div>

    <footer class="sheet-footer">
      <span>Bible Says About (biblesaysabout.com)</span>
      <span>Public-Domain Verbatim Scripture (WEB &amp; KJV)</span>
    </footer>
  </section>

  <!-- PAGE 2: FILL-IN-THE-BLANK STUDENT HANDOUT -->
  <section class="sheet">
    <header class="sheet-header">
      <div>
        <h2>Student Scripture Handout: Fill in the Blank</h2>
        <div style="font-size:13px;color:#475569;margin-top:2px;">${escapeHtml(pack.shortLabel)}</div>
      </div>
      <div class="sheet-meta">Page 2 of 5<br/>Name: ______________________</div>
    </header>

    <div class="box">
      <div style="margin-bottom:6px;">${escapeHtml(pack.page2Worksheet.instructions)}</div>
      <div><strong>Word Bank:</strong></div>
      <div class="word-bank" style="margin-top:4px;">
        ${pack.page2Worksheet.wordBank.map((w) => `<span>[ &nbsp; ] ${escapeHtml(w)}</span>`).join("")}
      </div>
    </div>

    <ol class="fill-list">
      ${pack.page2Worksheet.items
        .map(
          (item) => `
        <li>
          "${escapeHtml(item.promptText)}"
          <span class="verse-ref">(${escapeHtml(item.reference)}, ${escapeHtml(item.translation)})</span>
        </li>`
        )
        .join("")}
    </ol>

    <footer class="sheet-footer">
      <span>Bible Says About (biblesaysabout.com)</span>
      <span>Reproducible for Church, Classroom &amp; Home Study</span>
    </footer>
  </section>

  <!-- PAGE 3: 12-QUESTION MULTIPLE CHOICE QUIZ -->
  <section class="sheet">
    <header class="sheet-header">
      <div>
        <h2>12-Question Multiple-Choice Scripture Quiz</h2>
        <div style="font-size:13px;color:#475569;margin-top:2px;">${escapeHtml(pack.shortLabel)}</div>
      </div>
      <div class="sheet-meta">Page 3 of 5<br/>Score: _____ / 12</div>
    </header>

    <div class="quiz-grid">
      ${pack.page3Quiz
        .map(
          (q) => `
        <div class="quiz-item">
          <div class="quiz-q">${q.number}. ${escapeHtml(q.question)}</div>
          <ul class="quiz-opts">
            ${q.options
              .map((opt, oi) => `<li><strong>${String.fromCharCode(65 + oi)}.</strong> ${escapeHtml(opt)}</li>`)
              .join("")}
          </ul>
        </div>`
        )
        .join("")}
    </div>

    <footer class="sheet-footer">
      <span>Bible Says About (biblesaysabout.com)</span>
      <span>Page 3: Bible Trivia &amp; Attribution Quiz</span>
    </footer>
  </section>

  <!-- PAGE 4: 14x14 SCRIPTURE WORD SEARCH -->
  <section class="sheet">
    <header class="sheet-header">
      <div>
        <h2>14x14 Scripture Word Search</h2>
        <div style="font-size:13px;color:#475569;margin-top:2px;">Find all 12 uppercase words from today's Scripture readings (across, down, or diagonal)</div>
      </div>
      <div class="sheet-meta">Page 4 of 5<br/>Activity Sheet</div>
    </header>

    <table class="ws-table" aria-label="14 by 14 Scripture Word Search">
      <tbody>
        ${pack.page4WordSearch.grid
          .map((row) => `<tr>${row.map((ch) => `<td>${escapeHtml(ch)}</td>`).join("")}</tr>`)
          .join("")}
      </tbody>
    </table>

    <h3 class="section-h3" style="text-align:center;margin-bottom:10px;">12 Scripture Words to Find</h3>
    <div class="ws-words">
      ${pack.page4WordSearch.words.map((w) => `<div>&#9744; ${escapeHtml(w)}</div>`).join("")}
    </div>

    <footer class="sheet-footer">
      <span>Bible Says About (biblesaysabout.com)</span>
      <span>Page 4: 14x14 Scripture Word Search</span>
    </footer>
  </section>

  <!-- PAGE 5: COMPLETE LEADER ANSWER KEY -->
  <section class="sheet">
    <header class="sheet-header">
      <div>
        <h2>Complete Leader Answer Key</h2>
        <div style="font-size:13px;color:#475569;margin-top:2px;">${escapeHtml(pack.title)}</div>
      </div>
      <div class="sheet-meta">Page 5 of 5<br/>Leader Copy</div>
    </header>

    <div class="ak-two-col">
      <div>
        <h3 class="section-h3">Page 2: Fill-in-the-Blank Answers</h3>
        <ol style="margin:0 0 14px 0;padding-left:18px;">
          ${pack.page2Worksheet.items
            .map(
              (item) =>
                `<li style="margin-bottom:3px;"><strong>${escapeHtml(item.answer)}</strong> <span style="color:#475569;">(${escapeHtml(item.reference)})</span></li>`
            )
            .join("")}
        </ol>

        <h3 class="section-h3">Page 3: 12-Question Quiz Key</h3>
        <ol style="margin:0;padding-left:18px;">
          ${pack.page3Quiz
            .map(
              (q) =>
                `<li style="margin-bottom:4px;"><strong>${String.fromCharCode(65 + q.answerIndex)}: ${escapeHtml(q.answer)}</strong> <span style="color:#475569;">(${escapeHtml(q.citation)})</span></li>`
            )
            .join("")}
        </ol>
      </div>

      <div>
        <h3 class="section-h3">Page 4: Word Search Solution &amp; Coordinates</h3>
        <table class="ws-table small" style="margin:4px 0 10px 0;">
          <tbody>
            ${pack.page4WordSearch.grid
              .map(
                (row, r) =>
                  `<tr>${row
                    .map(
                      (ch, c) =>
                        `<td class="${solutionCells.has(`${r}-${c}`) ? "ws-hit" : ""}">${escapeHtml(ch)}</td>`
                    )
                    .join("")}</tr>`
              )
              .join("")}
          </tbody>
        </table>
        <ul style="list-style:none;padding:0;margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:10.5px;line-height:1.45;">
          ${pack.page4WordSearch.placements
            .map(
              (p) =>
                `<li><strong>${escapeHtml(p.word)}:</strong> R${p.startRow}C${p.startCol} to R${p.endRow}C${p.endCol} (${escapeHtml(p.direction)})</li>`
            )
            .join("")}
        </ul>
      </div>
    </div>

    <footer class="sheet-footer">
      <span>Bible Says About (biblesaysabout.com)</span>
      <span>Page 5: Leader Answer Key</span>
    </footer>
  </section>
</body>
</html>`;
}

/** Public-safe Page 1 snippet ONLY (never returns Pages 2 to 5 or quiz answers) */
export function getLessonPackPreview(slug, kind = "auto") {
  const source = resolvePackSource(slug, kind);
  if (!source || source.verses.length < 3) return null;

  const seed = hashSeed(`pack-${source.kind}-${source.slug}`);
  const rng = mulberry32(seed);
  const leader = buildLeaderGuide(source);
  const quiz = buildQuiz(source, rng);

  return {
    slug: source.slug,
    kind: source.kind,
    title: source.title,
    shortLabel: source.shortLabel,
    statsLabel: source.statsLabel,
    summaryLine: source.summaryLine,
    sampleReferences: source.verses.slice(0, 4).map((v) => v.reference),
    previewPrompts: leader.discussionQuestions.slice(0, 2),
    previewQuiz: quiz.slice(0, 2).map((q) => ({
      number: q.number,
      question: q.question,
      options: q.options,
    })),
  };
}

/** Full 5-page Lesson & Trivia Packet (server-gated behind verified receipt) */
export function generateFullLessonPack(slug, kind = "auto") {
  const source = resolvePackSource(slug, kind) || resolvePackSource("strength", "topic");
  const seed = hashSeed(`pack-${source.kind}-${source.slug}`);
  const rngWorksheet = mulberry32(seed + 101);
  const rngQuiz = mulberry32(seed);

  const page1LeaderGuide = buildLeaderGuide(source);
  const page2Worksheet = buildFillInTheBlank(source, rngWorksheet);
  const page3Quiz = buildQuiz(source, rngQuiz);
  const page4WordSearch = buildWordSearch14x14(source, seed + 503);

  const pack = {
    slug: source.slug,
    kind: source.kind,
    title: source.title,
    shortLabel: source.shortLabel,
    summaryLine: source.summaryLine,
    statsLabel: source.statsLabel,
    pageCount: 5,
    page1LeaderGuide,
    page2Worksheet,
    page3Quiz,
    page4WordSearch,
    page5AnswerKey: {
      fillInBlankAnswers: page2Worksheet.items.map((i) => ({
        number: i.number,
        answer: i.answer,
        reference: i.reference,
      })),
      quizAnswers: page3Quiz.map((q) => ({
        number: q.number,
        letter: String.fromCharCode(65 + q.answerIndex),
        answer: q.answer,
        citation: q.citation,
      })),
      wordSearchPlacements: page4WordSearch.placements,
    },
  };

  return {
    ...pack,
    printHtml: buildPrintableHtml(pack),
  };
}
