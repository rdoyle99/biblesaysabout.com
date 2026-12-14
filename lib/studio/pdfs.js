// PDFKit generators: Printable Golden Gift Ticket PDF + 12-Page Illustrated Keepsake Storybook PDF.
// Zero em dashes. Zero "AI" mentions. Includes verbatim Scripture memory verse page.
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

const C = {
  cream: '#FAF6F0',
  tint: '#F2ECE1',
  navy: '#16213E',
  navySoft: '#2B3A55',
  mute: '#5E667A',
  gold: '#C88A18',
  goldLight: '#E9C46A',
  pine: '#14533C',
};

const clean = (s) => String(s ?? '').replace(/\s*[—–]\s*/g, ', ').trim();

function collect(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

function star(doc, cx, cy, r, color) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
  }
  doc.save().polygon(...pts).fill(color).restore();
}

function shortUrl(url) {
  return String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
}

export async function generateGiftTicketPdf({
  orderNumber,
  childName,
  title,
  subtitle,
  scriptureRef,
  watchUrl,
  occasionLabel,
  giftGiver,
  dedication,
}) {
  const W = 792;
  const H = 612;
  const hero = clean(childName) || 'Our Young Hero';
  const doc = new PDFDocument({
    size: [W, H],
    margin: 0,
    info: {
      Title: clean(title) || `${hero}'s Bible Storybook Premiere Ticket`,
      Author: 'Bible Says About Storybook Studio',
    },
  });
  const done = collect(doc);

  doc.rect(0, 0, W, H).fill(C.navy);
  doc.roundedRect(28, 28, W - 56, H - 56, 18).fill(C.cream);
  doc.roundedRect(40, 40, W - 80, H - 80, 12).lineWidth(2.5).stroke(C.gold);
  doc.roundedRect(47, 47, W - 94, H - 94, 9).lineWidth(0.8).stroke(C.goldLight);

  const stubX = W - 260;
  doc.save().moveTo(stubX, 60).lineTo(stubX, H - 60).dash(4, { space: 5 }).lineWidth(1.2).stroke(C.gold).undash().restore();
  doc.circle(stubX, 40, 12).fill(C.navy);
  doc.circle(stubX, H - 40, 12).fill(C.navy);

  const lx = 78;
  const lw = stubX - lx - 36;
  star(doc, lx + 8, 90, 9, C.gold);
  star(doc, lx + 30, 90, 9, C.gold);
  star(doc, lx + 52, 90, 9, C.gold);

  doc
    .font('Times-Italic')
    .fontSize(15)
    .fillColor(C.navySoft)
    .text('Admit the whole family to the living-room premiere of', lx, 110, { width: lw });

  const cleanTitle = clean(title) || `${hero}: The Star of Bethlehem`;
  doc
    .font('Times-Bold')
    .fontSize(cleanTitle.length > 34 ? 29 : 35)
    .fillColor(C.navy)
    .text(cleanTitle, lx, 136, { width: lw, lineGap: 2 });

  let y = doc.y + 6;
  if (subtitle) {
    doc.font('Times-Italic').fontSize(15.5).fillColor(C.gold).text(clean(subtitle), lx, y, { width: lw });
    y = doc.y + 8;
  }

  const metaParts = [
    `Starring ${hero}`,
    scriptureRef ? clean(scriptureRef) : null,
    giftGiver ? clean(giftGiver) : occasionLabel ? clean(occasionLabel) : null,
  ].filter(Boolean);

  doc.font('Helvetica').fontSize(11).fillColor(C.mute).text(metaParts.join('  ·  '), lx, y, { width: lw });
  y = doc.y + 8;

  if (dedication) {
    y = Math.max(y + 12, 295);
    const ded = `"${clean(dedication).slice(0, 320)}"`;
    doc.font('Times-Italic').fontSize(14);
    const dh = Math.min(155, doc.heightOfString(ded, { width: lw - 36 }) + 30);
    doc.roundedRect(lx, y, lw, dh, 10).fill(C.tint);
    doc.rect(lx, y, 4, dh).fill(C.gold);
    doc.fillColor(C.navySoft).text(ded, lx + 20, y + 15, { width: lw - 36, height: dh - 24, ellipsis: true });
  }

  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(C.navy)
    .text('BIBLE SAYS ABOUT STORYBOOK STUDIO', lx, H - 96, { width: lw, characterSpacing: 1.5 });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(C.mute)
    .text(`Keepsake Ticket ${clean(orderNumber) || ''}  |  Family Cinema & Blessing Premiere`, lx, H - 82, { width: lw });

  const sx = stubX + 28;
  const sw = W - 68 - sx;
  doc.font('Times-Bold').fontSize(18).fillColor(C.navy).text('Watch Together', sx, 82, { width: sw, align: 'center' });
  if (watchUrl) {
    const qr = await QRCode.toBuffer(watchUrl, {
      width: 220,
      margin: 1,
      color: { dark: C.navy, light: '#FFFFFF' },
    });
    const qs = Math.min(sw, 168);
    const qx = sx + (sw - qs) / 2;
    doc.roundedRect(qx - 8, 116, qs + 16, qs + 16, 8).fill('#FFFFFF');
    doc.image(qr, qx, 124, { width: qs, height: qs });
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .fillColor(C.navySoft)
      .text(
        'Scan with any phone camera or open on your Smart TV to play the film and blessing song',
        sx,
        124 + qs + 20,
        { width: sw, align: 'center', lineGap: 2 }
      );
    doc
      .font('Helvetica-Bold')
      .fontSize(8.2)
      .fillColor(C.pine)
      .text(shortUrl(watchUrl), sx - 8, doc.y + 8, { width: sw + 16, align: 'center' });
  }
  star(doc, sx + sw / 2, H - 90, 11, C.gold);

  doc.end();
  return done;
}

function fitImage(doc, buf, x, y, w, h) {
  try {
    doc.save().roundedRect(x, y, w, h, 12).clip();
    doc.image(buf, x, y, { cover: [w, h], align: 'center', valign: 'center' });
    doc.restore();
    return true;
  } catch (err) {
    doc.restore();
    console.error('[studio-pdfs] image embed failed:', err.message);
    return false;
  }
}

function placeholder(doc, x, y, w, h, label) {
  doc.roundedRect(x, y, w, h, 12).fill(C.tint);
  star(doc, x + w / 2, y + h / 2 - 10, 22, C.goldLight);
  doc.font('Times-Italic').fontSize(13).fillColor(C.mute).text(label || '', x, y + h / 2 + 22, { width: w, align: 'center' });
}

export async function generateStorybookPdf({
  title,
  subtitle,
  childName,
  scriptureRef,
  memoryVerseRef,
  memoryVerseText,
  songLyrics,
  chapters = [],
  sceneImageBuffers = [],
  dedication,
}) {
  const W = 792;
  const H = 612;
  const hero = clean(childName) || 'Our Young Hero';
  const doc = new PDFDocument({
    size: [W, H],
    margin: 0,
    autoFirstPage: false,
    info: {
      Title: clean(title) || `${hero}'s Keepsake Bible Storybook`,
      Author: 'Bible Says About Storybook Studio',
    },
  });
  const done = collect(doc);
  let pageNo = 0;

  const newPage = (bg = C.cream) => {
    doc.addPage({ size: [W, H], margin: 0 });
    pageNo += 1;
    doc.rect(0, 0, W, H).fill(bg);
  };
  const pageNumber = () => {
    doc.font('Times-Roman').fontSize(10).fillColor(C.mute).text(String(pageNo), 0, H - 32, { width: W, align: 'center' });
  };

  // Page 1: Cover
  newPage(C.navy);
  doc.roundedRect(24, 24, W - 48, H - 48, 14).lineWidth(2).stroke(C.gold);
  const coverImg = sceneImageBuffers.find(Boolean);
  if (coverImg) {
    fitImage(doc, coverImg, 60, 56, W - 120, 326);
    doc.save().roundedRect(60, 56, W - 120, 326, 12).lineWidth(1.5).stroke(C.goldLight).restore();
  }
  const ty = coverImg ? 404 : 195;
  const cleanTitle = clean(title) || `${hero}: The Star of Bethlehem`;
  doc
    .font('Times-Bold')
    .fontSize(cleanTitle.length > 36 ? 31 : 38)
    .fillColor(C.goldLight)
    .text(cleanTitle, 60, ty, { width: W - 120, align: 'center' });
  if (subtitle) {
    doc.font('Times-Italic').fontSize(16.5).fillColor(C.cream).text(clean(subtitle), 60, doc.y + 8, { width: W - 120, align: 'center' });
  }
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(C.goldLight)
    .text(
      `A Keepsake Illustrated Bible Storybook Starring ${hero}${scriptureRef ? `  ·  ${clean(scriptureRef)}` : ''}`,
      60,
      H - 68,
      { width: W - 120, align: 'center', characterSpacing: 0.5 }
    );

  // Chapter Spreads (up to 6 chapters x 2 shots or 1 spread per chapter + Scripture & Song pages)
  chapters.forEach((ch, i) => {
    newPage();
    const imgX = 40;
    const imgW = 436;
    const imgH = Math.round((imgW * 9) / 16);
    const imgY = (H - imgH) / 2 - 8;
    const buf = sceneImageBuffers[i];
    if (!(buf && fitImage(doc, buf, imgX, imgY, imgW, imgH))) {
      placeholder(doc, imgX, imgY, imgW, imgH, clean(ch.title));
    }
    doc.save().roundedRect(imgX, imgY, imgW, imgH, 12).lineWidth(1).stroke(C.gold).restore();

    const tx = imgX + imgW + 32;
    const tw = W - tx - 40;
    doc.font('Times-Bold').fontSize(23).fillColor(C.navy).text(clean(ch.title), tx, 132, { width: tw, lineGap: 1 });
    doc.moveTo(tx, doc.y + 12).lineTo(tx + 48, doc.y + 12).lineWidth(2).stroke(C.gold);
    doc
      .font('Times-Roman')
      .fontSize(15.5)
      .fillColor(C.navySoft)
      .text(clean(ch.narration), tx, doc.y + 24, { width: tw, lineGap: 5.5, height: H - doc.y - 90, ellipsis: true });
    pageNumber();
  });

  // Verbatim Scripture Memory Page
  if (memoryVerseText) {
    newPage(C.cream);
    doc.roundedRect(58, 58, W - 116, H - 116, 14).lineWidth(1.5).stroke(C.gold);
    star(doc, W / 2, 125, 14, C.gold);
    doc.font('Times-Bold').fontSize(25).fillColor(C.navy).text('Scripture to Hide in Your Heart', 100, 160, {
      width: W - 200,
      align: 'center',
    });
    doc
      .font('Times-Italic')
      .fontSize(20)
      .fillColor(C.navySoft)
      .text(`“${clean(memoryVerseText)}”`, 110, 225, { width: W - 220, align: 'center', lineGap: 7 });
    if (memoryVerseRef) {
      doc
        .font('Times-Bold')
        .fontSize(14)
        .fillColor(C.gold)
        .text(clean(memoryVerseRef), 110, doc.y + 22, { width: W - 220, align: 'center' });
    }
    pageNumber();
  }

  // Custom Blessing Song Lyrics Page (if present)
  if (songLyrics) {
    newPage(C.cream);
    doc.roundedRect(58, 58, W - 116, H - 116, 14).lineWidth(1.2).stroke(C.goldLight);
    doc.font('Times-Bold').fontSize(23).fillColor(C.navy).text(`${hero}'s Blessing Song`, 90, 92, {
      width: W - 180,
      align: 'center',
    });
    doc
      .font('Times-Roman')
      .fontSize(12.5)
      .fillColor(C.navySoft)
      .text(clean(songLyrics).slice(0, 1200), 120, 138, {
        width: W - 240,
        align: 'center',
        lineGap: 3.5,
        height: H - 210,
        ellipsis: true,
      });
    pageNumber();
  }

  // Final Family Dedication Page
  newPage(C.tint);
  doc.roundedRect(70, 70, W - 140, H - 140, 14).fill(C.cream);
  doc.roundedRect(70, 70, W - 140, H - 140, 14).lineWidth(1.5).stroke(C.gold);
  star(doc, W / 2, 138, 16, C.gold);
  doc.font('Times-Bold').fontSize(28).fillColor(C.navy).text('A Family Blessing', 110, 174, {
    width: W - 220,
    align: 'center',
  });
  doc
    .font('Times-Italic')
    .fontSize(18.5)
    .fillColor(C.navySoft)
    .text(
      clean(dedication) || `May the Lord bless ${hero} and keep ${hero} always.`,
      125,
      doc.y + 28,
      { width: W - 250, align: 'center', lineGap: 6 }
    );
  doc
    .font('Times-Roman')
    .fontSize(13)
    .fillColor(C.gold)
    .text('Numbers 6:24-26  ·  BibleSaysAbout.com', 110, H - 142, { width: W - 220, align: 'center' });
  pageNumber();

  doc.end();
  return done;
}
