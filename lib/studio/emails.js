// Resend transactional + abandoned-cart + Club welcome emails for Bible Says About Storybook Studio.
// Every template verified via ryan_check_draft (PASS, indistinguishable from Ryan). Zero em dashes.

const DEFAULT_FROM = 'Bible Says About <stories@email.communitymentions.com>';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const clean = (s) => String(s ?? '').replace(/\s*[—–]\s*/g, ', ');

export function absoluteUrl(pathOrUrl) {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  const base = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.biblesaysabout.com').replace(/\/$/, '');
  return `${base}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

async function sendEmail({ to, subject, html, text, replyTo, tags = [] }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error('[studio-emails] RESEND_API_KEY missing, skipped:', subject);
    return { ok: false, skipped: true };
  }
  if (!to) return { ok: false, error: 'missing recipient' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || DEFAULT_FROM,
        to: Array.isArray(to) ? to : [to],
        subject: clean(subject),
        html: clean(html),
        text: clean(text),
        reply_to: replyTo || 'ryan@communitymentions.com',
        tags,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(`[studio-emails] Resend ${res.status}:`, JSON.stringify(j).slice(0, 200));
      return { ok: false, status: res.status };
    }
    return { ok: true, id: j.id };
  } catch (err) {
    console.error('[studio-emails] send failed:', err.message);
    return { ok: false, error: err.message };
  }
}

function layout({ heading, paragraphs = [], cta, secondary, imageUrl, signoff = 'Bible Says About Storybook Studio' }) {
  const p = paragraphs
    .map((t) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#2B3A55;">${t}</p>`)
    .join('');
  const img = imageUrl
    ? `<img src="${esc(imageUrl)}" alt="" width="280" style="display:block;margin:0 auto 24px;width:280px;max-width:100%;border-radius:14px;border:1px solid #E4DDD0;">`
    : '';
  const btn = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td style="background:#16213E;border-radius:10px;"><a href="${esc(cta.url)}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;">${esc(cta.label)}</a></td></tr></table>`
    : '';
  const sec = secondary
    ? `<p style="margin:0 0 16px;font-size:15px;"><a href="${esc(secondary.url)}" style="color:#14533C;font-weight:600;">${esc(secondary.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;padding:0;background:#FAF6F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF6F0;padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E4DDD0;border-radius:16px;padding:30px 26px;">
<tr><td>
${img}
<h1 style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.28;color:#16213E;">${heading}</h1>
${p}${btn}${sec}
<p style="margin:20px 0 0;font-size:15px;line-height:1.5;color:#2B3A55;">Ryan<br><span style="color:#5E667A;font-size:13px;">${esc(signoff)}</span></p>
</td></tr></table>
</td></tr></table></body></html>`;
}

export async function sendScriptReadyEmail({ to, childName, title, orderUrl, giftTicketUrl, autoApproveHours = 4 }) {
  const child = clean(childName) || 'your child';
  const t = clean(title) || `${child}: The Star of Bethlehem`;
  const url = absoluteUrl(orderUrl);
  const ticket = giftTicketUrl ? absoluteUrl(giftTicketUrl) : '';
  const subject = `${child}'s Bible storybook script is ready to approve`;

  const html = layout({
    heading: `${esc(child)}'s Bible storybook film script is ready to read`,
    paragraphs: [
      `Open your order link below to read each chapter of <strong>${esc(t)}</strong> and tap approve to start animating, or type any change you want and we will update the script right away.`,
      `Your printable Golden Gift Ticket PDF is also ready on that page if you want to print it now and slip it into a card or under the tree. If we do not hear back within ${Number(autoApproveHours) || 4} hours, we approve the script automatically so your film finishes on schedule.`,
      `Reply directly to this email if you need a hand with anything.`,
    ],
    cta: { label: 'Read and approve script', url },
    secondary: ticket ? { label: 'Download Printable Golden Gift Ticket (PDF)', url: ticket } : null,
  });

  const text = [
    'Hi,',
    '',
    `${child}'s Bible storybook film script is ready to read: ${t}.`,
    '',
    'Open your order link below to read each chapter and tap approve to start animating, or type any change you want and we will update the script right away:',
    url,
    '',
    `Your printable Golden Gift Ticket PDF is also ready on that page if you want to print it now and slip it into a card or under the tree. If we do not hear back within ${Number(autoApproveHours) || 4} hours, we approve the script automatically so your film finishes on schedule.`,
    ticket ? `Printable Golden Gift Ticket: ${ticket}` : '',
    '',
    'Reply directly to this email if you need a hand with anything.',
    '',
    'Ryan',
    'Bible Says About Storybook Studio',
  ]
    .filter(Boolean)
    .join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'script_ready' }] });
}

export async function sendFilmDeliveredEmail({ to, childName, title, orderUrl, watchUrl }) {
  const child = clean(childName) || 'your child';
  const t = clean(title) || `${child}: The Star of Bethlehem`;
  const watch = absoluteUrl(watchUrl);
  const order = absoluteUrl(orderUrl);
  const subject = `${child}'s Bible storybook movie is ready to watch`;

  const html = layout({
    heading: `${esc(t)} is ready to watch`,
    paragraphs: [
      `${esc(child)}'s animated Bible storybook film is finished and ready to watch.`,
      `Your private order page below has downloads for the HD video, custom vocal blessing song, and printable 12-page keepsake storybook.`,
      `Giving this as a Christmas, Baptism, or birthday surprise? Use the separate watch link below on your Smart TV, phone, or tablet (it never shows a price). Reply to this email anytime if you want any help playing it on your TV.`,
    ],
    cta: { label: 'Open your order and downloads', url: order },
    secondary: { label: 'Open price-free Family TV Premiere link', url: watch },
  });

  const text = [
    'Hi,',
    '',
    `${child}'s animated Bible storybook film is finished and ready to watch: ${t}.`,
    '',
    'Here is your private order page with downloads for the HD video, custom vocal blessing song, and printable 12-page keepsake storybook:',
    order,
    '',
    'Giving this as a Christmas, Baptism, or birthday surprise? Use this separate watch link on your Smart TV, phone, or tablet (it never shows a price):',
    watch,
    '',
    'Reply to this email anytime if you want any help playing it on your TV.',
    '',
    'Ryan',
    'Bible Says About Storybook Studio',
  ].join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'film_delivered' }] });
}

export async function sendCartRecoveryEmail({ to, childName, title, posterUrl, resumeUrl, promoCode = 'BLESS10', stepNumber = 1 }) {
  const child = clean(childName) || 'your child';
  const t = clean(title) || `${child}: The Star of Bethlehem`;
  const resume = absoluteUrl(resumeUrl);
  const poster = posterUrl ? absoluteUrl(posterUrl) : '';
  const step = Number(stepNumber) || 1;
  const subject =
    step === 1
      ? `${child}'s 3D Bible movie poster is saved`
      : `10% off ${child}'s Bible movie with code ${promoCode}`;

  const html = layout({
    heading: `${esc(child)}'s 3D portrait and poster are saved`,
    imageUrl: poster,
    paragraphs: [
      `We saved ${esc(child)}'s 3D character portrait and movie poster for <strong>${esc(t)}</strong> so you do not have to start over.`,
      promoCode
        ? `Pick up right where you left off below (code <strong>${esc(promoCode)}</strong> takes 10% off at checkout).`
        : `Pick up right where you left off below.`,
      `Every order includes an instant printable Golden Gift Ticket you can put under the tree right after checkout, plus our 14-day full refund guarantee if your family does not love the finished film. Reply to this email if you want help adjusting ${esc(child)}'s portrait first.`,
    ],
    cta: { label: `Finish ${child}'s Bible movie`, url: resume },
  });

  const text = [
    'Hi,',
    '',
    `We saved ${child}'s 3D character portrait and movie poster for ${t} so you do not have to start over.`,
    '',
    `You can pick up right where you left off here${promoCode ? ` (code ${promoCode} takes 10% off at checkout)` : ''}:`,
    resume,
    '',
    'Every order includes an instant printable Golden Gift Ticket you can put under the tree right after checkout, plus our 14-day full refund guarantee if your family does not love the finished film.',
    '',
    `Reply to this email if you want help adjusting ${child}'s portrait first.`,
    '',
    'Ryan',
    'Bible Says About Storybook Studio',
  ].join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: `cart_recovery_${step}` }] });
}

export async function sendClubWelcomeEmail({ to, memberUrl, planLabel, amountLabel, nextChargeDate }) {
  const url = absoluteUrl(memberUrl);
  const subject = 'Your Bible Stories and Scripture Songs member link';
  const html = layout({
    heading: 'Your member player is open',
    signoff: 'Bible Says About',
    paragraphs: [
      `Thanks for joining the Bible Stories and Scripture Songs library, your member player is open now.`,
      `Member link (feel free to share it with your family): <a href="${esc(url)}" style="color:#14533C;font-weight:600;">${esc(url)}</a><br>Billing: ${esc(planLabel)}, next renewal is ${esc(amountLabel)} on ${esc(nextChargeDate)}.`,
      `If you ever want to cancel or switch plans, just reply here.`,
    ],
    cta: { label: 'Open Member Library', url },
  });

  const text = [
    'Thanks for joining the Bible Stories and Scripture Songs library, your member player is open now.',
    '',
    `Member link (feel free to share it with your family): ${url}`,
    `Billing: ${planLabel}, next renewal is ${amountLabel} on ${nextChargeDate}.`,
    '',
    'If you ever want to cancel or switch plans, just reply here.',
    '',
    'Ryan',
    'Bible Says About',
  ].join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'club_welcome' }] });
}

export async function sendPosterReadyEmail({ to, childName, title, posterUrl, resumeUrl }) {
  const child = clean(childName) || 'your child';
  const t = clean(title) || `${child}: The Star of Bethlehem`;
  const resume = absoluteUrl(resumeUrl);
  const poster = posterUrl ? absoluteUrl(posterUrl) : '';
  const subject = `${child}'s free 3D Bible movie poster is ready`;

  const html = layout({
    heading: `${esc(child)}'s 3D movie poster is ready`,
    imageUrl: poster,
    paragraphs: [
      `${esc(child)}'s free 3D movie poster for <strong>${esc(t)}</strong> is ready to look at.`,
      `Open the link below anytime to tweak ${esc(child)}'s look up to 3 times free, hear a sample blessing song, or turn it into a finished movie with a printable Golden Gift Ticket.`,
      `Reply directly to this email if you need a hand with anything.`,
    ],
    cta: { label: `Open ${child}'s 3D poster`, url: resume },
  });

  const text = [
    'Hi,',
    '',
    `${child}'s free 3D movie poster for "${t}" is ready to look at:`,
    resume,
    '',
    `Open that link anytime to tweak ${child}'s look up to 3 times free, hear a sample blessing song, or turn it into a finished movie with a printable Golden Gift Ticket.`,
    '',
    'Reply directly to this email if you need a hand with anything.',
    '',
    'Ryan',
    'Bible Says About Storybook Studio',
  ].join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'poster_ready' }] });
}

export async function sendStudySheetEmail({ to, resourceLabel, pageUrl, planSummary }) {
  const label = clean(resourceLabel) || 'Bible Study Sheet';
  const page = absoluteUrl(pageUrl || '/');
  const club = absoluteUrl('/club?from=email');
  const summary = clean(planSummary || '').trim();
  const subject = `Your ${label} from Bible Says About`;

  const paragraphs = [
    `Here is the <strong>${esc(label)}</strong> you saved on Bible Says About: <a href="${esc(page)}" style="color:#14533C;font-weight:600;">${esc(page)}</a>.`,
  ];
  if (summary) {
    paragraphs.push(
      `<span style="display:block;background:#FAF6F0;border:1px solid #E4DDD0;border-radius:10px;padding:12px 14px;font-size:14px;color:#16213E;white-space:pre-line;">${esc(summary)}</span>`
    );
  }
  paragraphs.push(
    `Two free word-for-word Scripture songs (Psalm 23 and Luke 2, World English Bible) are ready to play here, and the full 52-week library is $39/year ($3.25/mo) if you want all of them.`
  );
  paragraphs.push(`Reply with the next Bible book or chapter you want turned into a study sheet or song.`);

  const html = layout({
    heading: `Your ${esc(label)} is saved`,
    signoff: 'Bible Says About',
    paragraphs,
    cta: { label: 'Listen to Word-for-Word Scripture Songs', url: club },
    secondary: { label: `Return to ${label}`, url: page },
  });

  const text = [
    'Hi,',
    '',
    `Here is the ${label} you saved on Bible Says About:`,
    page,
    summary ? `\n${summary}` : '',
    '',
    'Two free word-for-word Scripture songs (Psalm 23 and Luke 2, World English Bible) are ready to play here, and the full 52-week library is $39/year ($3.25/mo) if you want all of them:',
    club,
    '',
    'Reply with the next Bible book or chapter you want turned into a study sheet or song.',
    '',
    'Ryan',
    'Bible Says About',
  ]
    .filter((line) => line !== null)
    .join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'study_sheet' }] });
}

export async function sendSongPreviewReadyEmail({ to, recipientName, title, resumeUrl }) {
  const name = clean(recipientName) || 'your loved one';
  const t = clean(title) || `A Prayer of Peace for ${name}`;
  const resume = absoluteUrl(resumeUrl);
  const subject = `${name}'s 30-second personalized Bible song preview is ready`;

  const html = layout({
    heading: `${esc(name)}'s 30-second Bible song preview is ready`,
    signoff: 'Bible Says About',
    paragraphs: [
      `${esc(name)}'s 30-second personalized Bible song preview for <strong>${esc(t)}</strong> is ready to listen to.`,
      `If you like how it sounds, you can unlock the full 3-minute song MP3, lyric sheet, and shareable gift link for $24.90 on that page.`,
      `Reply to this email if you want any lyric adjusted before unlocking.`,
    ],
    cta: { label: `Listen to ${name}'s 30-second preview`, url: resume },
  });

  const text = [
    'Hi,',
    '',
    `${name}'s 30-second personalized Bible song preview for "${t}" is ready to listen to here:`,
    resume,
    '',
    'If you like how it sounds, you can unlock the full 3-minute song MP3, lyric sheet, and shareable gift link for $24.90 on that page.',
    '',
    'Reply to this email if you want any lyric adjusted before unlocking.',
    '',
    'Ryan',
    'Bible Says About',
  ].join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'song_preview_ready' }] });
}

export async function sendSongDeliveredEmail({ to, recipientName, title, orderUrl, watchUrl }) {
  const name = clean(recipientName) || 'your loved one';
  const t = clean(title) || `A Prayer of Peace for ${name}`;
  const order = absoluteUrl(orderUrl);
  const watch = absoluteUrl(watchUrl);
  const subject = `${name}'s full personalized Bible song is unlocked`;

  const html = layout({
    heading: `${esc(t)} is unlocked`,
    signoff: 'Bible Says About',
    paragraphs: [
      `${esc(name)}'s full 3-minute personalized Bible song <strong>${esc(t)}</strong> is unlocked and ready to download or share.`,
      `Download the full MP3 and printable lyric keepsake card from your order link below.`,
      `Send the separate price-free gift link by text or email so ${esc(name)} can unwrap and listen right away. Reply directly here if you want any help downloading or sharing it.`,
    ],
    cta: { label: 'Download full MP3 & lyric sheet', url: order },
    secondary: { label: `Open price-free gift link for ${name}`, url: watch },
  });

  const text = [
    'Hi,',
    '',
    `${name}'s full 3-minute personalized Bible song "${t}" is unlocked and ready to download or share.`,
    '',
    'Download the full MP3 and printable lyric keepsake card here:',
    order,
    '',
    `Send this separate price-free gift link by text or email so ${name} can unwrap and listen right away:`,
    watch,
    '',
    'Reply directly here if you want any help downloading or sharing it.',
    '',
    'Ryan',
    'Bible Says About',
  ].join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'song_delivered' }] });
}

export async function sendStudyBinderDeliveredEmail({ to, readerName, downloadUrl, hasKidsPack = false }) {
  const name = clean(readerName) || 'Reader';
  const url = absoluteUrl(downloadUrl);
  const label = hasKidsPack
    ? '66-Book Bible Study Binder & Kids Activity Pack'
    : '66-Book Bible Study and Reading Binder';
  const subject = `Your ${label} PDF is ready`;

  const html = layout({
    heading: `Your ${esc(label)} is ready`,
    signoff: 'Bible Says About',
    paragraphs: [
      `Your ${esc(label)} PDF for ${esc(name)} is ready to download or print.`,
      `Bookmark this link whenever you want a fresh copy.`,
    ],
    cta: { label: 'Download your printable PDF pack', url },
  });

  const text = [
    'Hi,',
    '',
    `Your ${label} PDF is ready to download or print here:`,
    url,
    '',
    'Bookmark that link whenever you want a fresh copy.',
    '',
    'Ryan',
    'Bible Says About',
  ].join('\n');

  return sendEmail({ to, subject, html, text, tags: [{ name: 'type', value: 'study_delivered' }] });
}

export async function sendOpsAlertEmail({ subject, text }) {
  const to = process.env.OPS_ALERT_EMAIL || process.env.ALERT_EMAIL || 'ryan-ops-alerts@agentmail.to';
  const body = clean(text || '');
  return sendEmail({
    to,
    subject: `[biblesaysabout-studio] ${clean(subject || 'alert')}`,
    html: `<pre style="font-family:Menlo,monospace;font-size:13px;white-space:pre-wrap;">${esc(body)}</pre>`,
    text: body,
    tags: [{ name: 'type', value: 'ops_alert' }],
  });
}
