// Dynamic Branded Stripe Checkout for:
// 1) Personalized 3D Bible Storybook Film ($64.90 Family Heirloom Bundle / $54.90 / $44.90, Apple Pay & Google Pay enabled)
// 2) Weekly Animated Bible Stories & Verbatim Scripture Songs Club ($39/yr or $9.99/mo, with 30-day included period on /thanks post-purchase upgrade)
import { sbFetch, logFunnelEvent } from '@/lib/studio/db';
import {
  ALL_TIERS,
  getTierConfig,
  getStoryConfig,
  getClubPlanConfig,
  calculateOrderCents,
} from '@/lib/studio/config';
import { isBotRequest } from '@/lib/studio/bots';
import { pulseStripePairs } from '@/lib/pulse';
import {
  json,
  loadOrderWithToken,
  baseUrl,
  isUuid,
  PAID_STATUSES,
  resolvePromo,
  stripePostForm,
} from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const maxDuration = 30;

async function createStripeSessionWithFallback(params) {
  try {
    return await stripePostForm('checkout/sessions', [
      ['branding_settings[display_name]', 'Bible Says About'],
      ...params,
    ]);
  } catch (err) {
    if (String(err.message || '').includes('branding_settings')) {
      return stripePostForm('checkout/sessions', params);
    }
    throw err;
  }
}

export async function POST(req) {
  if (isBotRequest(req)) return json({ ok: false, error: 'Unavailable.' }, 403);
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }

  const kind = body?.kind === 'club' ? 'club' : 'movie';
  const base = baseUrl(req);

  // ---------- 1. Recurring MRR Club Checkout ($39/yr or $9.99/mo) ----------
  if (kind === 'club') {
    const plan = getClubPlanConfig(body?.planId);
    const source = String(body?.source || 'standalone_club').slice(0, 40);
    const entryPage = String(body?.entryPage || '/club').slice(0, 140);
    const visitorId = body?.visitorId ? String(body.visitorId).slice(0, 80) : null;

    let linkedOrder = null;
    if (body?.orderId && body?.token) {
      const r = await loadOrderWithToken(body.orderId, body.token);
      if (!r.error && PAID_STATUSES.includes(r.order.status)) {
        linkedOrder = r.order;
      }
    }

    const isThanksUpsell = source === 'thanks_upsell' && Boolean(linkedOrder);
    const trialDays = isThanksUpsell ? 30 : Number(plan.trialDays || 0);
    const introCents = isThanksUpsell ? 0 : Number(plan.introCents || 0);
    const customerEmail = linkedOrder?.email || (body?.email ? String(body.email).trim().toLowerCase() : '');

    const params = [
      ['mode', 'subscription'],
      ['payment_method_types[0]', 'card'],
      ['payment_method_collection', 'always'],
      ['allow_promotion_codes', 'true'],
      ['line_items[0][quantity]', 1],
      ['line_items[0][price_data][currency]', 'usd'],
      ['line_items[0][price_data][unit_amount]', plan.amountCents],
      ['line_items[0][price_data][recurring][interval]', plan.interval],
      [
        'line_items[0][price_data][product_data][name]',
        `Weekly Animated Bible Stories & Verbatim Scripture Songs Club (${plan.label})`,
      ],
      ['line_items[0][price_data][product_data][description]', plan.desc],
      ['success_url', `${base}/club?session_id={CHECKOUT_SESSION_ID}&welcome=1`],
      [
        'cancel_url',
        linkedOrder
          ? `${base}/thanks?o=${linkedOrder.id}&k=${linkedOrder.client_token}`
          : `${base}/club`,
      ],
      ['metadata[app]', 'bsa_club'],
      ['metadata[plan_id]', plan.id],
      ['metadata[source]', source],
      ['metadata[entry_page]', entryPage],
      ['metadata[trial_days]', String(trialDays)],
      ['metadata[intro_cents]', String(introCents)],
      ['metadata[order_id]', linkedOrder?.id || ''],
      ['subscription_data[metadata][app]', 'bsa_club'],
      ['subscription_data[metadata][plan_id]', plan.id],
      ['subscription_data[metadata][source]', source],
      ['subscription_data[metadata][entry_page]', entryPage],
      ...pulseStripePairs(req, { subscription: true }),
    ];

    // $1 7-day intro pass: charge $1.00 immediately today while recurring $39/yr begins after 7-day trial
    if (introCents > 0) {
      params.push(['line_items[1][quantity]', 1]);
      params.push(['line_items[1][price_data][currency]', 'usd']);
      params.push(['line_items[1][price_data][unit_amount]', introCents]);
      params.push([
        'line_items[1][price_data][product_data][name]',
        '7-Day Full Access Intro Pass (Verbatim Scripture Songs & Bible Stories)',
      ]);
    }

    if (linkedOrder?.stripe_customer_id) {
      params.push(['customer', linkedOrder.stripe_customer_id]);
    } else if (customerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      params.push(['customer_email', customerEmail]);
    }

    if (trialDays > 0) {
      params.push(['subscription_data[trial_period_days]', trialDays]);
      params.push(['subscription_data[trial_settings][end_behavior][missing_payment_method]', 'cancel']);
    }

    try {
      const session = await createStripeSessionWithFallback(params);
      await logFunnelEvent({
        orderId: linkedOrder?.id || null,
        visitorId,
        eventName: 'checkout_open',
        stepId: `club_${plan.id}`,
        entryPage,
        meta: { kind: 'club', planId: plan.id, amountCents: plan.amountCents, trialDays, source },
      });
      return json({ ok: true, checkoutUrl: session.url, sessionId: session.id });
    } catch (err) {
      console.error('[studio/checkout] club stripe failed:', err.message);
      return json({ ok: false, error: 'Unable to open checkout right now. Please try again in a moment.' }, 502);
    }
  }

  // ---------- 2. Personalized 3D Bible Storybook Movie OR Custom Bible Prayer Song Checkout ----------
  const { orderId, token, tierId, promoCode, secondFilmFromOrderId, email: bodyEmail } = body || {};
  const r = await loadOrderWithToken(orderId, token);
  if (r.error) return r.error;
  const order = r.order;
  if (PAID_STATUSES.includes(order.status)) {
    return json({ ok: false, error: 'This Bible keepsake order is already paid.', alreadyPaid: true }, 409);
  }

  const tier = getTierConfig(ALL_TIERS.some((t) => t.id === tierId) ? tierId : order.tier_id);
  const story = getStoryConfig(order.story_slug || order.answers_json?.storySlug);
  const isSongCheckout = kind === 'song' || tier.id === 'song_only' || tier.id === 'song_plus_video';
  const isStudyCheckout = kind === 'study' || tier.id === 'study_binder' || tier.id === 'study_bundle';

  let parentId = order.parent_order_id || null;
  if (!parentId && isUuid(secondFilmFromOrderId) && secondFilmFromOrderId !== order.id) {
    const parents = await sbFetch(`bsa_orders?id=eq.${secondFilmFromOrderId}&select=id,status&limit=1`).catch(() => []);
    if (parents?.[0] && PAID_STATUSES.includes(parents[0].status)) parentId = parents[0].id;
  }
  const isSecond = Boolean(parentId);
  const baseCents = calculateOrderCents(tier.id, 0, isSecond);
  const promo = await resolvePromo(promoCode !== undefined ? promoCode : order.promo_code, baseCents);
  const amountCents = calculateOrderCents(tier.id, promo.discountCents, isSecond);
  const cleanEmail =
    bodyEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(bodyEmail).trim())
      ? String(bodyEmail).trim().toLowerCase()
      : order.email || null;

  await sbFetch(`bsa_orders?id=eq.${order.id}`, {
    method: 'PATCH',
    body: {
      tier_id: tier.id,
      promo_code: promo.promoCode,
      discount_cents: promo.discountCents,
      amount_cents: amountCents,
      parent_order_id: parentId,
      ...(cleanEmail && !order.email ? { email: cleanEmail } : {}),
      updated_at: new Date().toISOString(),
    },
  });

  const childName = order.child_name || order.answers_json?.childName || 'Your Loved One';
  const songTitle = order.answers_json?.songTitle || `A Prayer for ${childName}`;
  const productName = isStudyCheckout
    ? `${childName}'s ${tier.label}`
    : isSongCheckout
      ? `${songTitle} (${tier.label})`
      : `${childName}: ${story.posterSuffix} (${tier.label})`;
  const gap = tier.amountCents - amountCents;
  const attr = order.attribution_json || {};
  const successUrl = isStudyCheckout
    ? `${base}/study?o=${order.id}&k=${order.client_token}&session_id={CHECKOUT_SESSION_ID}`
    : tier.id === 'song_only'
      ? `${base}/order?o=${order.id}&k=${order.client_token}&session_id={CHECKOUT_SESSION_ID}`
      : `${base}/thanks?o=${order.id}&k=${order.client_token}&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = isStudyCheckout
    ? `${base}/study?o=${order.id}&k=${order.client_token}#offer`
    : isSongCheckout
      ? `${base}/song?resume=${order.id}&k=${order.client_token}#unlock`
      : `${base}/create?resume=${order.id}&k=${order.client_token}#offer`;

  const params = [
    ['mode', 'payment'],
    ['payment_method_types[0]', 'card'],
    ['client_reference_id', order.id],
    ['customer_creation', 'always'],
    ['customer_email', cleanEmail || undefined],
    ['success_url', successUrl],
    ['cancel_url', cancelUrl],
    ['line_items[0][quantity]', 1],
    ['line_items[0][price_data][currency]', 'usd'],
    ['line_items[0][price_data][unit_amount]', tier.amountCents],
    ['line_items[0][price_data][product_data][name]', productName],
    ['line_items[0][price_data][product_data][description]', tier.desc],
    ['metadata[app]', 'bsa_studio'],
    ['metadata[order_id]', order.id],
    ['metadata[order_number]', order.order_number],
    ['metadata[tier_id]', tier.id],
    ['metadata[story_slug]', story.id],
    ['metadata[entry_page]', order.entry_page || ''],
    ['metadata[ad_id]', attr.ad_id || ''],
    ...pulseStripePairs(req),
    ['payment_intent_data[metadata][app]', 'bsa_studio'],
    ['payment_intent_data[metadata][order_id]', order.id],
    [
      'payment_intent_data[description]',
      isSongCheckout
        ? `Personalized Bible Song ${order.order_number} (${childName})`
        : `Bible Storybook Film ${order.order_number} (${childName})`,
    ],
  ];

  try {
    if (gap > 0) {
      const label =
        [isSecond ? 'Second sibling film 30% off' : null, promo.promoCode ? `Code ${promo.promoCode}` : null]
          .filter(Boolean)
          .join(' + ') || 'Family Discount';
      const coupon = await stripePostForm('coupons', [
        ['amount_off', gap],
        ['currency', 'usd'],
        ['duration', 'once'],
        ['max_redemptions', 1],
        ['name', label.slice(0, 40)],
        ['metadata[app]', 'bsa_studio'],
        ['metadata[order_id]', order.id],
      ]);
      params.push(['discounts[0][coupon]', coupon.id]);
    } else {
      params.push(['allow_promotion_codes', 'true']);
    }

    const session = await createStripeSessionWithFallback(params);
    await sbFetch(`bsa_orders?id=eq.${order.id}`, {
      method: 'PATCH',
      body: { stripe_session_id: session.id, updated_at: new Date().toISOString() },
    });

    await logFunnelEvent({
      orderId: order.id,
      visitorId: attr.visitor_id,
      eventName: 'checkout_open',
      stepId: 'offer',
      entryPage: order.entry_page,
      storySlug: order.story_slug,
      occasion: order.occasion,
      attribution: attr,
      meta: { amountCents, tierId: tier.id, promo: promo.promoCode, second: isSecond },
    });

    return json({ ok: true, checkoutUrl: session.url, sessionId: session.id });
  } catch (err) {
    console.error('[studio/checkout] stripe failed:', err.message);
    return json({ ok: false, error: 'Unable to open checkout right now. Please try again in a moment.' }, 502);
  }
}
