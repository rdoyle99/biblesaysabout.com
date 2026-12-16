// Zero-COGS, 100% real-data printable PDF generators for the $9 Complete 66-Book Bible Study & Reading Binder
// and the +$17 Kids & Family Bible Activity, Memory Verse Flashcards & Trivia Pack.
// Uses only verified public-domain WEB & KJV text from lib/verses.js and computed counts from lib/bibleData.js.
import PDFDocument from 'pdfkit';
import { books, otBooks, ntBooks, totals, fmt, readingTime } from '@/lib/bibleData';
import { buildPlan, planStats, SCOPES, minutesLabel } from '@/lib/readingPlan';
import { getVersesByTopic } from '@/lib/verses';
import { getStudyGoalConfig } from '@/lib/studio/config';

const C = {
  cream: '#FAF6F0',
  tint: '#F2ECE1',
  navy: '#16213E',
  navySoft: '#2B3A55',
  mute: '#5E667A',
  gold: '#C88A18',
  pine: '#14533C',
  rule: '#DED6C6',
  white: '#FFFFFF',
};

const clean = (s) =>
  String(s ?? '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .trim();

function collect(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

function pageHeader(doc, title, subtitle, pageLabel) {
  const W = 612;
  doc.rect(0, 0, W, 62).fill(C.navy);
  doc.font('Times-Bold').fontSize(17).fillColor(C.white).text(clean(title), 42, 16, { width: 430 });
  if (subtitle) {
    doc.font('Helvetica').fontSize(9.5).fillColor('#E9C46A').text(clean(subtitle), 42, 39, { width: 430 });
  }
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#D6CFC2').text(clean(pageLabel), 480, 26, {
    width: 90,
    align: 'right',
  });
}

function pageFooter(doc, label) {
  const W = 612;
  const H = 792;
  doc.moveTo(42, H - 38).lineTo(W - 42, H - 38).lineWidth(0.7).stroke(C.rule);
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(C.mute)
    .text(
      `Bible Says About (biblesaysabout.com) · ${clean(label)} · Public-domain World English Bible & KJV text`,
      42,
      H - 29,
      { width: W - 84, align: 'center' }
    );
}

function pickVersesForGoal(goalId, translation = 'WEB', count = 10) {
  const goal = getStudyGoalConfig(goalId);
  const primary = getVersesByTopic(goal.topicSlug)?.verses || [];
  const backup = getVersesByTopic(goal.backupTopic)?.verses || [];
  const combined = [...primary, ...backup];
  const seen = new Set();
  const out = [];
  for (const v of combined) {
    if (!v?.reference || seen.has(v.reference)) continue;
    seen.add(v.reference);
    const body = translation === 'KJV' && v.kjv ? v.kjv : v.text;
    if (!body) continue;
    out.push({
      reference: clean(v.reference),
      text: clean(body),
      translation: translation === 'KJV' && v.kjv ? 'KJV' : 'WEB',
    });
    if (out.length >= count) break;
  }
  return out;
}

function renderBooksTablePage(doc, list, title, subtitle, pageLabel, startIndex = 1) {
  pageHeader(doc, title, subtitle, pageLabel);

  const left = 42;
  const colX = {
    chk: left,
    num: left + 22,
    name: left + 48,
    chap: left + 250,
    vers: left + 318,
    words: left + 392,
    time: left + 462,
  };

  let y = 78;
  doc.rect(left, y, 528, 22).fill(C.tint);
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(C.navy);
  doc.text('Done', colX.chk + 1, y + 7);
  doc.text('#', colX.num, y + 7);
  doc.text('Book of the Bible', colX.name, y + 7);
  doc.text('Chapters', colX.chap, y + 7, { width: 55, align: 'right' });
  doc.text('Verses', colX.vers, y + 7, { width: 60, align: 'right' });
  doc.text('Words', colX.words, y + 7, { width: 60, align: 'right' });
  doc.text('Read Time', colX.time, y + 7, { width: 64, align: 'right' });

  y += 24;
  const rowH = list.length > 32 ? 16.4 : 21.5;

  list.forEach((b, i) => {
    if (i % 2 === 1) {
      doc.rect(left, y, 528, rowH).fill('#FAF8F4');
    }
    // Printable checkbox
    doc.rect(colX.chk + 4, y + (rowH - 9) / 2, 9, 9).lineWidth(0.9).stroke(C.navySoft);
    doc.font('Helvetica').fontSize(8.5).fillColor(C.mute).text(String(startIndex + i), colX.num, y + (rowH - 9) / 2);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(C.navy).text(clean(b.name), colX.name, y + (rowH - 9) / 2);
    doc.font('Helvetica').fontSize(8.5).fillColor(C.navySoft);
    doc.text(fmt(b.chapters), colX.chap, y + (rowH - 9) / 2, { width: 55, align: 'right' });
    doc.text(fmt(b.verses.kjv), colX.vers, y + (rowH - 9) / 2, { width: 60, align: 'right' });
    doc.text(fmt(b.words.kjv), colX.words, y + (rowH - 9) / 2, { width: 60, align: 'right' });
    doc.text(clean(readingTime(b.readingMinutes)), colX.time, y + (rowH - 9) / 2, { width: 64, align: 'right' });
    y += rowH;
  });

  pageFooter(doc, title);
}

/**
 * Generates the $9 Complete 66-Book Bible Study & Custom Reading Binder (8-Page US Letter Printable PDF).
 */
export async function generateStudyBinderPdf({
  readerName = 'Reader',
  goalId = 'read_whole_bible',
  translation = 'WEB',
  scope = 'bible',
  days = 90,
}) {
  const goal = getStudyGoalConfig(goalId);
  const safeScope = SCOPES[scope] ? scope : goal.defaultScope || 'bible';
  const safeDays = Math.min(Math.max(Number(days) || goal.defaultDays || 90, 7), 365);
  const plan = buildPlan(safeScope, safeDays);
  const stats = planStats(plan);
  const verses = pickVersesForGoal(goal.id, translation, 10);
  const name = clean(readerName) || 'Reader';
  const transLabel = translation === 'KJV' ? 'King James Version (KJV)' : 'World English Bible (WEB)';

  const doc = new PDFDocument({
    size: 'LETTER',
    margin: 0,
    info: {
      Title: `${name}'s Complete 66-Book Bible Study & Reading Binder`,
      Author: 'Bible Says About',
    },
  });
  const done = collect(doc);

  // ===== PAGE 1: PERSONALIZED COVER & ROADMAP =====
  doc.rect(0, 0, 612, 792).fill(C.cream);
  doc.rect(26, 26, 560, 740).lineWidth(1.8).stroke(C.gold);
  doc.rect(34, 34, 544, 724).lineWidth(0.6).stroke(C.rule);

  doc.rect(34, 34, 544, 178).fill(C.navy);
  doc
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .fillColor('#E9C46A')
    .text(`PREPARED FOR ${name.toUpperCase()}`, 62, 62, { width: 488 });
  doc
    .font('Times-Bold')
    .fontSize(30)
    .fillColor(C.white)
    .text('Complete 66-Book Bible Study & Custom Reading Binder', 62, 84, { width: 488, lineGap: 4 });
  doc
    .font('Helvetica')
    .fontSize(11.5)
    .fillColor('#D6CFC2')
    .text(`Focus: ${goal.label}  ·  ${transLabel}`, 62, 168, { width: 488 });

  // 4 Personalized Roadmap Tiles
  const tiles = [
    { label: 'Reading Scope', val: SCOPES[safeScope].label },
    { label: 'Plan Length', val: `${stats.days} Days` },
    { label: 'Daily Reading', val: `${minutesLabel(stats.avgMinutes)}/day` },
    { label: 'Average Words', val: `${fmt(stats.avgWords)}/day` },
  ];
  tiles.forEach((t, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = 62 + col * 248;
    const ty = 236 + row * 72;
    doc.roundedRect(tx, ty, 236, 60, 8).fill(C.white).stroke(C.rule);
    doc.font('Helvetica').fontSize(9.5).fillColor(C.mute).text(t.label, tx + 14, ty + 12);
    doc.font('Helvetica-Bold').fontSize(15).fillColor(C.navy).text(clean(t.val), tx + 14, ty + 29, { width: 208 });
  });

  // Opening Anchor Verse Card
  if (verses[0]) {
    doc.roundedRect(62, 396, 484, 128, 10).fill(C.white).stroke(C.gold);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.pine).text('YOUR ANCHOR SCRIPTURE PROMISE', 80, 412);
    doc
      .font('Times-Italic')
      .fontSize(14)
      .fillColor(C.navy)
      .text(`"${verses[0].text}"`, 80, 432, { width: 448, lineGap: 4, height: 64, ellipsis: true });
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(C.gold)
      .text(`${verses[0].reference} (${verses[0].translation})`, 80, 502);
  }

  // What's Inside Table of Contents
  doc.roundedRect(62, 544, 484, 174, 10).fill(C.tint);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(C.navy).text('WHAT IS INSIDE THIS PRINTABLE BINDER', 80, 560);
  const toc = [
    'Page 2: All 39 Old Testament Books in Order (Chapters, Verses, Read Time & Checkboxes)',
    'Page 3: All 27 New Testament Books in Order (Chapters, Verses, Read Time & Checkboxes)',
    `Pages 4 to 5: Your Custom ${stats.days}-Day ${SCOPES[safeScope].label} Day-by-Day Checklist`,
    `Pages 6 to 7: 10 Curated Verses for ${goal.shortLabel} + SOAP Verse-Mapping Study Lines`,
    'Page 8: 30-Day Daily Prayer, Gratitude & Scripture Habit Tracker',
  ];
  let ty = 584;
  for (const item of toc) {
    doc.font('Helvetica').fontSize(10).fillColor(C.navySoft).text(`•  ${item}`, 80, ty, { width: 448 });
    ty += 24;
  }
  pageFooter(doc, `Prepared for ${name}`);

  // ===== PAGE 2: OLD TESTAMENT 39 BOOKS =====
  doc.addPage();
  renderBooksTablePage(
    doc,
    otBooks,
    'Old Testament Books in Order (39 Books)',
    `${fmt(totals.otChapters)} chapters · ${fmt(totals.otVerses)} verses · ${fmt(totals.otWords)} words (Genesis to Malachi)`,
    'Page 2 of 8',
    1
  );

  // ===== PAGE 3: NEW TESTAMENT 27 BOOKS =====
  doc.addPage();
  renderBooksTablePage(
    doc,
    ntBooks,
    'New Testament Books in Order (27 Books)',
    `${fmt(totals.ntChapters)} chapters · ${fmt(totals.ntVerses)} verses · ${fmt(totals.ntWords)} words (Matthew to Revelation)`,
    'Page 3 of 8',
    40
  );

  // ===== PAGES 4 & 5: CUSTOM READING SCHEDULE CHECKLIST =====
  const maxScheduleRows = Math.min(plan.length, 104);
  const half = Math.ceil(maxScheduleRows / 2);
  const scheduleSlices = [
    { rows: plan.slice(0, half), pageNum: 4, startDay: 1 },
    { rows: plan.slice(half, maxScheduleRows), pageNum: 5, startDay: half + 1 },
  ];

  for (const slice of scheduleSlices) {
    doc.addPage();
    pageHeader(
      doc,
      `Your ${stats.days}-Day ${SCOPES[safeScope].label} Schedule`,
      `Days ${slice.startDay} to ${Math.min(maxScheduleRows, slice.startDay + slice.rows.length - 1)} · Balanced by word count (~${minutesLabel(stats.avgMinutes)}/day)`,
      `Page ${slice.pageNum} of 8`
    );

    if (slice.rows.length === 0) {
      doc
        .font('Times-Italic')
        .fontSize(13)
        .fillColor(C.navySoft)
        .text(
          `Your ${stats.days}-day reading plan fits completely on Page 4. Use this page to jot down favorite verses, answered prayers, and notes from your reading.`,
          48,
          92,
          { width: 516 }
        );
      for (let ln = 0; ln < 22; ln++) {
        const ly = 152 + ln * 26;
        doc.moveTo(48, ly).lineTo(564, ly).lineWidth(0.6).stroke(C.rule);
      }
    } else {
      const perCol = Math.ceil(slice.rows.length / 2);
      slice.rows.forEach((p, idx) => {
        const col = idx < perCol ? 0 : 1;
        const row = idx < perCol ? idx : idx - perCol;
        const x = 42 + col * 272;
        const y = 78 + row * 24.5;
        doc.rect(x, y + 3, 10, 10).lineWidth(0.9).stroke(C.navySoft);
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor(C.pine).text(`Day ${p.day}`, x + 16, y + 3, { width: 42 });
        doc.font('Helvetica').fontSize(8.5).fillColor(C.navy).text(clean(p.ref), x + 58, y + 3, {
          width: 196,
          ellipsis: true,
        });
        doc.moveTo(x, y + 20).lineTo(x + 254, y + 20).lineWidth(0.4).stroke(C.rule);
      });
    }

    if (slice.pageNum === 5 && plan.length > maxScheduleRows) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(8.5)
        .fillColor(C.mute)
        .text(
          `Full ${stats.days}-day schedule continues online anytime at biblesaysabout.com/bible-reading-plan`,
          42,
          730,
          { width: 528, align: 'center' }
        );
    }
    pageFooter(doc, `Custom ${stats.days}-Day Reading Schedule`);
  }

  // ===== PAGES 6 & 7: CURATED SCRIPTURE PROMISES & SOAP VERSE MAPPING =====
  for (let pg = 0; pg < 2; pg++) {
    doc.addPage();
    pageHeader(
      doc,
      `Scripture Promises & SOAP Study (${goal.shortLabel})`,
      `Read each passage, underline a phrase that stands out, and write 1 Observation, Application, and Prayer.`,
      `Page ${6 + pg} of 8`
    );

    const chunk = verses.slice(pg * 5, pg * 5 + 5);
    let y = 76;
    for (const v of chunk) {
      doc.roundedRect(42, y, 528, 126, 8).fill(C.white).stroke(C.rule);
      doc.rect(42, y, 4, 126).fill(C.pine);
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.pine).text(`${v.reference} (${v.translation})`, 56, y + 10);
      doc
        .font('Times-Roman')
        .fontSize(10.5)
        .fillColor(C.navy)
        .text(`"${v.text}"`, 56, y + 25, { width: 500, height: 42, ellipsis: true, lineGap: 1.5 });

      // SOAP guided write-in lines
      doc.font('Helvetica-Bold').fontSize(8).fillColor(C.mute).text('Observation & Application:', 56, y + 76);
      doc.moveTo(164, y + 85).lineTo(556, y + 85).lineWidth(0.6).stroke(C.rule);
      doc.moveTo(56, y + 101).lineTo(556, y + 101).lineWidth(0.6).stroke(C.rule);
      doc.font('Helvetica-Bold').fontSize(8).fillColor(C.mute).text('Short Prayer:', 56, y + 109);
      doc.moveTo(116, y + 118).lineTo(556, y + 118).lineWidth(0.6).stroke(C.rule);

      y += 134;
    }
    pageFooter(doc, `SOAP Scripture Study · ${goal.shortLabel}`);
  }

  // ===== PAGE 8: 30-DAY PRAYER & HABIT TRACKER =====
  doc.addPage();
  pageHeader(
    doc,
    `30-Day Scripture & Prayer Habit Tracker`,
    `Check off each day ${name} spends ${minutesLabel(stats.avgMinutes)} in God's Word and note one gratitude or answered prayer.`,
    'Page 8 of 8'
  );

  for (let i = 0; i < 30; i++) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = 42 + col * 107;
    const y = 84 + row * 72;
    doc.roundedRect(x, y, 99, 64, 8).fill(C.white).stroke(C.rule);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.navy).text(`Day ${i + 1}`, x + 10, y + 9);
    doc.rect(x + 76, y + 8, 12, 12).lineWidth(0.9).stroke(C.pine);
    doc.moveTo(x + 10, y + 36).lineTo(x + 89, y + 36).lineWidth(0.5).stroke(C.rule);
    doc.moveTo(x + 10, y + 51).lineTo(x + 89, y + 51).lineWidth(0.5).stroke(C.rule);
  }

  // Answered Prayers Box at bottom
  doc.roundedRect(42, 530, 528, 206, 10).fill(C.tint);
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(C.navy).text('PRAYER REQUESTS & ANSWERED PRAYERS THIS MONTH', 58, 546);
  for (let ln = 0; ln < 6; ln++) {
    const ly = 578 + ln * 24;
    doc.moveTo(58, ly).lineTo(554, ly).lineWidth(0.7).stroke(C.rule);
  }
  pageFooter(doc, `30-Day Habit Tracker · Prepared for ${name}`);

  doc.end();
  return done;
}

/**
 * Generates the +$17 Kids & Family Bible Activity, Memory Verse Flashcards & Trivia Pack (6-Page US Letter PDF).
 */
export async function generateKidsFamilyPackPdf({ readerName = 'Family', translation = 'WEB' }) {
  const name = clean(readerName) || 'Family';
  const doc = new PDFDocument({
    size: 'LETTER',
    margin: 0,
    info: {
      Title: `${name} Kids & Family Bible Activity, Memory Cards & Trivia Pack`,
      Author: 'Bible Says About',
    },
  });
  const done = collect(doc);

  // Collect 12 verified kid-friendly memory verses across real topics
  const topics = ['courage', 'strength', 'love', 'peace', 'faith', 'joy'];
  const cards = [];
  const seen = new Set();
  for (const t of topics) {
    const list = getVersesByTopic(t)?.verses || [];
    for (const v of list) {
      if (!v?.reference || seen.has(v.reference)) continue;
      const body = clean(translation === 'KJV' && v.kjv ? v.kjv : v.text);
      if (!body || body.length > 185) continue;
      seen.add(v.reference);
      cards.push({
        theme: t.charAt(0).toUpperCase() + t.slice(1),
        reference: clean(v.reference),
        text: body,
        translation: translation === 'KJV' && v.kjv ? 'KJV' : 'WEB',
      });
      if (cards.length >= 12) break;
    }
    if (cards.length >= 12) break;
  }

  // ===== PAGE 1: FAMILY DINNER & BEDTIME DISCUSSION PROMPTS =====
  pageHeader(
    doc,
    'Kids & Family Bible Activity & Discussion Pack',
    `Prepared for ${name} · 12 Faithful Dinner-Table & Bedtime Bible Story Conversations`,
    'Page 1 of 6'
  );

  const prompts = [
    ['1. Creation & Wonder (Genesis 1)', 'What is your favorite animal or part of nature God made, and why?'],
    ['2. Noah and God’s Promise (Genesis 9:13)', 'When we see a rainbow after a storm, what promise of God does it remind us of?'],
    ['3. Young David’s Courage (1 Samuel 17)', 'What is one "giant" worry or hard thing we can hand to God this week?'],
    ['4. The Good Shepherd (Psalm 23)', 'How does a gentle shepherd care for sheep, and how does God care for our family?'],
    ['5. Daniel’s Brave Prayers (Daniel 6)', 'Daniel prayed three times every day even when it was hard. When is our favorite time to pray together?'],
    ['6. The Star of Bethlehem (Luke 2:1-20)', 'Why did God announce Jesus’ birth to humble shepherds out on the hills first?'],
    ['7. Five Loaves and Two Fish (John 6:1-14)', 'How can God use even a small gift we share to bless lots of other people?'],
    ['8. Calming the Storm (Mark 4:35-41)', 'When you feel scared at night or in a storm, what short Bible verse helps you feel calm?'],
    ['9. The Good Samaritan (Luke 10:25-37)', 'Who is one neighbor, classmate, or friend we can show kindness to tomorrow?'],
    ['10. The Lost Sheep (Luke 15:1-7)', 'What does the shepherd searching for one single lost sheep teach us about how much God loves you?'],
    ['11. Fruit of the Spirit (Galatians 5:22-23)', 'Which fruit of the Spirit (love, joy, peace, patience, kindness) do you want to practice today?'],
    ['12. The Aaronic Blessing (Numbers 6:24-26)', 'Take turns speaking this blessing over each person at the table tonight using their name.'],
  ];

  let y = 78;
  for (const [heading, q] of prompts) {
    doc.roundedRect(42, y, 528, 50, 7).fill(C.white).stroke(C.rule);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.navy).text(clean(heading), 54, y + 9, { width: 504 });
    doc.font('Helvetica').fontSize(9).fillColor(C.navySoft).text(clean(q), 54, y + 24, { width: 504 });
    y += 55;
  }
  pageFooter(doc, 'Family Bible Discussion Guide');

  // ===== PAGES 2 & 3: 12 CUT-OUT SCRIPTURE MEMORY VERSE FLASHCARDS =====
  for (let pg = 0; pg < 2; pg++) {
    doc.addPage();
    pageHeader(
      doc,
      'Printable Cut-Out Scripture Memory Verse Cards',
      'Print on cardstock or plain paper, cut along dashed lines, and slip into lunchboxes or beside beds.',
      `Page ${2 + pg} of 6`
    );

    const slice = cards.slice(pg * 6, pg * 6 + 6);
    slice.forEach((c, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 42 + col * 270;
      const cy = 84 + row * 218;
      doc.save().roundedRect(x, cy, 256, 202, 10).dash(4, { space: 4 }).lineWidth(1).stroke(C.gold).undash().restore();
      doc.roundedRect(x + 8, cy + 8, 240, 186, 8).fill(C.cream);
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(C.pine).text(c.theme.toUpperCase(), x + 22, cy + 20);
      doc
        .font('Times-Bold')
        .fontSize(12)
        .fillColor(C.navy)
        .text(`"${c.text}"`, x + 22, cy + 40, { width: 212, height: 112, ellipsis: true, lineGap: 3 });
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(C.gold)
        .text(`${c.reference} (${c.translation})`, x + 22, cy + 168, { width: 212 });
    });
    pageFooter(doc, 'Cut-Out Scripture Memory Flashcards');
  }

  // ===== PAGE 4: KIDS 66-BOOK BIBLE BOOKSHELF TREASURE CHECKLIST =====
  doc.addPage();
  pageHeader(
    doc,
    'Kids 66-Book Bible Treasure Hunt Checklist',
    'Color or check off each circle as you read or learn a story from every book of the Bible!',
    'Page 4 of 6'
  );
  books.forEach((b, idx) => {
    const col = Math.floor(idx / 22);
    const row = idx % 22;
    const x = 42 + col * 180;
    const by = 82 + row * 29.5;
    doc.circle(x + 8, by + 8, 6.5).lineWidth(1.1).stroke(b.testament === 'OT' ? C.gold : C.pine);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(C.navy).text(`${idx + 1}. ${clean(b.name)}`, x + 20, by + 3, {
      width: 152,
      ellipsis: true,
    });
  });
  pageFooter(doc, 'Kids 66-Book Treasure Checklist');

  // ===== PAGES 5 & 6: VERIFIED BIBLE TRIVIA NIGHT PACK + ANSWER KEY =====
  const longestBook = [...books].sort((a, b) => b.words.kjv - a.words.kjv)[0];
  const shortestBook = [...books].sort((a, b) => a.words.kjv - b.words.kjv)[0];
  const mostChapters = [...books].sort((a, b) => b.chapters - a.chapters)[0];
  const oneChapterBooks = books.filter((b) => b.chapters === 1).map((b) => b.name).join(', ');

  const trivia = [
    ['How many total books are in the Protestant Bible?', `${totals.books} books (${totals.ot} Old Testament and ${totals.nt} New Testament).`],
    ['How many total chapters are in the entire Bible?', `${fmt(totals.chapters)} chapters.`],
    ['Which book of the Bible has the most chapters?', `${mostChapters.name} (${mostChapters.chapters} chapters).`],
    ['Which book of the Bible has the most words (KJV)?', `${longestBook.name} (${fmt(longestBook.words.kjv)} words).`],
    ['Which book of the Bible is the shortest by word count?', `${shortestBook.name} (${fmt(shortestBook.words.kjv)} words, ${shortestBook.verses.kjv} verses).`],
    ['Which books of the Bible have only 1 chapter?', `${oneChapterBooks}.`],
    ['What is the very first book of the Old Testament and the very last?', `${otBooks[0].name} is first and ${otBooks[otBooks.length - 1].name} is last.`],
    ['What is the very first book of the New Testament and the very last?', `${ntBooks[0].name} is first and ${ntBooks[ntBooks.length - 1].name} is last.`],
    ['How many books are in the Old Testament?', `${totals.ot} books (${fmt(totals.otChapters)} chapters).`],
    ['How many books are in the New Testament?', `${totals.nt} books (${fmt(totals.ntChapters)} chapters).`],
    ['Name the four Gospels in order.', 'Matthew, Mark, Luke, and John.'],
    ['Name the first five books of the Bible (the Pentateuch) in order.', 'Genesis, Exodus, Leviticus, Numbers, and Deuteronomy.'],
  ];

  doc.addPage();
  pageHeader(
    doc,
    'Family Bible Trivia Night (Questions)',
    'Every answer is verified directly from the full Bible text. Answer Key is on Page 6!',
    'Page 5 of 6'
  );
  let qy = 84;
  trivia.forEach(([q], idx) => {
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(C.navy).text(`${idx + 1}. ${clean(q)}`, 46, qy, { width: 520 });
    doc.moveTo(64, qy + 32).lineTo(560, qy + 32).lineWidth(0.6).stroke(C.rule);
    qy += 52;
  });
  pageFooter(doc, 'Family Bible Trivia Questions');

  doc.addPage();
  pageHeader(
    doc,
    'Family Bible Trivia Night (Answer Key)',
    'Verified from the full public-domain King James Version and World English Bible counts.',
    'Page 6 of 6'
  );
  let ay = 84;
  trivia.forEach(([q, a], idx) => {
    doc.roundedRect(42, ay, 528, 46, 6).fill(idx % 2 === 0 ? C.white : C.cream).stroke(C.rule);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(C.mute).text(`${idx + 1}. ${clean(q)}`, 54, ay + 8, { width: 504 });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.pine).text(`Answer: ${clean(a)}`, 54, ay + 24, { width: 504 });
    ay += 52;
  });
  pageFooter(doc, 'Family Bible Trivia Answer Key');

  doc.end();
  return done;
}
