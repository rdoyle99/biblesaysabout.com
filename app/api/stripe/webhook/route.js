// Raw-body HMAC verified Stripe webhook for Bible Says About Storybook Studio & Scripture Songs Club.
import { after } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { sbFetch } from '@/lib/studio/db';
import {
  markOrderPaid,
  markClubSubscribed,
  runPostPurchase,
  baseUrl,
  json,
} from '@/lib/studio/orders';
import { sendOpsAlertEmail } from '@/lib/studio/emails';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const TOLERANCE_SEC = 300;

function verifyStripeSignature(raw, header, secret) {
  if (!header || !secret) return false;
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !sigs.length) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(t)) > TOLERANCE_SEC) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(`${t}.${raw}`, 'utf8').digest('hex'));
  return sigs.some((s) => {
    const b = Buffer.from(s);
    return b.length === expected.length && timingSafeEqual(b, expected);
  });
}

export async function POST(req) {
  const raw = await req.text();
  const ok = verifyStripeSignature(raw, req.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET);
  if (!ok) return json({ ok: false, error: 'invalid signature' }, 400);

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'invalid payload' }, 400);
  }

  const type = event?.type;
  const obj = event?.data?.object || {};
  const base = baseUrl(req);

  try {
    if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
      const app = obj.metadata?.app;
      if (app === 'bsa_studio') {
        if (obj.payment_status !== 'paid' && obj.payment_status !== 'no_payment_required') {
          return json({ ok: true, pending: obj.payment_status });
        }
        const { order, transitioned } = await markOrderPaid(obj);
        if (!order) return json({ ok: true, missing: obj.metadata?.order_id || null });
        if (transitioned) {
          after(() => runPostPurchase(order.id, base));
        }
        return json({ ok: true, orderId: order.id, transitioned });
      }

      if (app === 'bsa_club') {
        if (obj.payment_status !== 'paid' && obj.payment_status !== 'no_payment_required') {
          return json({ ok: true, pending: obj.payment_status });
        }
        const { member, created } = await markClubSubscribed(obj, base);
        return json({ ok: true, clubMemberId: member?.id || null, created });
      }

      return json({ ok: true, ignored: app || 'other' });
    }

    if (type === 'customer.subscription.updated' || type === 'customer.subscription.deleted') {
      if (obj.metadata?.app === 'bsa_club' && obj.id) {
        const nextStatus = type === 'customer.subscription.deleted' ? 'canceled' : obj.status || 'active';
        const periodEnd = obj.current_period_end ? new Date(obj.current_period_end * 1000).toISOString() : undefined;
        await sbFetch(`bsa_club_subscriptions?stripe_subscription_id=eq.${encodeURIComponent(obj.id)}`, {
          method: 'PATCH',
          body: {
            status: nextStatus,
            ...(periodEnd ? { current_period_end: periodEnd } : {}),
            updated_at: new Date().toISOString(),
          },
        }).catch(() => {});
      }
      return json({ ok: true, handled: type });
    }

    if (type === 'invoice.payment_failed') {
      const subId = typeof obj.subscription === 'string' ? obj.subscription : obj.subscription?.id;
      if (subId) {
        const rows = await sbFetch(
          `bsa_club_subscriptions?stripe_subscription_id=eq.${encodeURIComponent(subId)}&limit=1`
        ).catch(() => []);
        if (rows?.[0]) {
          await sbFetch(`bsa_club_subscriptions?id=eq.${rows[0].id}`, {
            method: 'PATCH',
            body: { status: 'past_due', updated_at: new Date().toISOString() },
          }).catch(() => {});
          await sendOpsAlertEmail({
            subject: `Club renewal payment failed (${rows[0].email})`,
            text: `Subscription ${subId} for ${rows[0].email} entered past_due.`,
          }).catch(() => {});
        }
      }
      return json({ ok: true, handled: type });
    }

    return json({ ok: true, ignored: type });
  } catch (err) {
    console.error('[stripe-webhook] failed:', err.message);
    return json({ ok: false, error: 'processing failed' }, 500);
  }
}
