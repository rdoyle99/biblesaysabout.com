#!/usr/bin/env node
// Abandoned-cart recovery runner for Bible Says About Storybook Studio.
// Sends saved-poster reminder at 45m and 10%-off BLESS10 reminder at 4h, embedding the child's real 3D poster.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadLocalEnv() {
  const p = path.join(ROOT, '.env.local');
  if (!fs.existsSync(p)) return;
  for (const raw of fs.readFileSync(p, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const idx = line.indexOf('=');
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[k]) process.env[k] = v;
  }
}
loadLocalEnv();

import { sbFetch, updateOrder } from '../lib/studio/db.js';
import { mediaUrl } from '../lib/studio/r2.js';
import { sendCartRecoveryEmail, sendOpsAlertEmail } from '../lib/studio/emails.js';

async function main() {
  const base = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.biblesaysabout.com').replace(/\/$/, '');
  const maxAge48h = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const drafts = await sbFetch(
    `bsa_orders?status=eq.draft&email=not.is.null&is_bot=eq.false&cart_emails_sent=lt.2&created_at=gte.${encodeURIComponent(maxAge48h)}&order=created_at.desc&limit=50`
  );
  let sent = 0;
  const now = Date.now();

  for (const o of drafts || []) {
    if (!o.email || !o.poster_json?.r2Key) continue;
    const ageMin = (now - new Date(o.updated_at || o.created_at).getTime()) / 60000;
    const prevCount = Number(o.cart_emails_sent || 0);
    const lastSentAgeMin = o.last_cart_email_at ? (now - new Date(o.last_cart_email_at).getTime()) / 60000 : 9999;

    if (prevCount === 0 && ageMin >= 45) {
      const res = await sendCartRecoveryEmail({
        to: o.email,
        childName: o.child_name || 'your child',
        title: o.poster_json?.title,
        posterUrl: `${base}${mediaUrl(o.poster_json.r2Key)}`,
        resumeUrl: `${base}/create?resume=${o.id}&k=${o.client_token}`,
        promoCode: null,
        stepNumber: 1,
      });
      if (res.ok) {
        await updateOrder(o.id, { cart_emails_sent: 1, last_cart_email_at: new Date().toISOString() });
        sent++;
      }
    } else if (prevCount === 1 && lastSentAgeMin >= 195) {
      const res = await sendCartRecoveryEmail({
        to: o.email,
        childName: o.child_name || 'your child',
        title: o.poster_json?.title,
        posterUrl: `${base}${mediaUrl(o.poster_json.r2Key)}`,
        resumeUrl: `${base}/create?resume=${o.id}&k=${o.client_token}&promo=BLESS10`,
        promoCode: 'BLESS10',
        stepNumber: 2,
      });
      if (res.ok) {
        await updateOrder(o.id, { cart_emails_sent: 2, last_cart_email_at: new Date().toISOString() });
        sent++;
      }
    }
  }
  console.log(`[cart-recovery] processed ${(drafts || []).length} drafts, sent ${sent} recovery emails.`);
}

main().catch(async (err) => {
  console.error('[cart-recovery] error:', err.message);
  await sendOpsAlertEmail({
    subject: 'cart-recovery error',
    text: err.stack || err.message,
  }).catch(() => {});
  process.exit(1);
});
