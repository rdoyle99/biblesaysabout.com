#!/usr/bin/env node
// Registers or verifies the canonical 200-returning Stripe webhook for www.biblesaysabout.com
// (`https://www.biblesaysabout.com/api/stripe/webhook` — never bare apex because biblesaysabout.com 308-redirects to www!)
// and writes STRIPE_WEBHOOK_SECRET to .env.local without printing any secret value.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env.local');

function loadEnvMap() {
  const map = new Map();
  if (!fs.existsSync(ENV_PATH)) return map;
  for (const raw of fs.readFileSync(ENV_PATH, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const idx = line.indexOf('=');
    map.set(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
  }
  return map;
}

async function main() {
  const env = loadEnvMap();
  const stripeKey = env.get('STRIPE_SECRET_KEY');
  const baseUrl = 'https://www.biblesaysabout.com';
  const targetUrl = `${baseUrl}/api/stripe/webhook`;

  if (!stripeKey) throw new Error('Missing STRIPE_SECRET_KEY in .env.local');

  const listRes = await fetch('https://api.stripe.com/v1/webhook_endpoints?limit=50', {
    headers: { Authorization: `Bearer ${stripeKey}` },
  });
  const listJ = await listRes.json();
  const existing = (listJ.data || []).find((w) => w.url === targetUrl && w.status === 'enabled');

  if (existing && env.get('STRIPE_WEBHOOK_SECRET')) {
    console.log(`[stripe-webhook] Verified enabled webhook ${existing.id} -> ${targetUrl}`);
    return;
  }

  if (existing && !env.get('STRIPE_WEBHOOK_SECRET')) {
    await fetch(`https://api.stripe.com/v1/webhook_endpoints/${existing.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${stripeKey}` },
    });
  }

  const body = new URLSearchParams();
  body.append('url', targetUrl);
  body.append('description', 'Bible Says About Storybook Studio & Club webhook');
  [
    'checkout.session.completed',
    'checkout.session.async_payment_succeeded',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'invoice.payment_failed',
  ].forEach((ev, idx) => body.append(`enabled_events[${idx}]`, ev));

  const createRes = await fetch('https://api.stripe.com/v1/webhook_endpoints', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const created = await createRes.json();
  if (!created.id || !created.secret) {
    throw new Error(`Webhook creation failed: ${JSON.stringify(created).slice(0, 200)}`);
  }

  let envContent = fs.readFileSync(ENV_PATH, 'utf8');
  if (envContent.includes('STRIPE_WEBHOOK_SECRET=')) {
    envContent = envContent.replace(/^STRIPE_WEBHOOK_SECRET=.*$/m, `STRIPE_WEBHOOK_SECRET=${created.secret}`);
  } else {
    envContent += `\nSTRIPE_WEBHOOK_SECRET=${created.secret}\n`;
  }
  fs.writeFileSync(ENV_PATH, envContent, { mode: 0o600 });
  console.log(`[stripe-webhook] Created endpoint ${created.id} -> ${targetUrl} (secret saved, len=${created.secret.length})`);
}

main().catch((err) => {
  console.error('[stripe-webhook] error:', err.message);
  process.exit(1);
});
