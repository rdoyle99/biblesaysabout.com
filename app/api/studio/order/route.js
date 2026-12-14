// Create or update a draft Bible Storybook Film order.
// Validates email typos, applies promo codes, computes server-side pricing, and logs poster_email_lead.
import { sbFetch, mintOrderNumber, mintToken, logFunnelEvent } from '@/lib/studio/db';
import {
  PRICING_TIERS,
  calculateOrderCents,
  buildLookalikeTraits,
} from '@/lib/studio/config';
import { isBotRequest, getClientIp, validateEmailAddress } from '@/lib/studio/bots';
import { chapter1TeaserFallback } from '@/lib/studio/ai';
import {
  resolvePromo,
  json,
  loadOrderWithToken,
  publicAnswers,
  withMedia,
  denormFromAnswers,
  isUuid,
  PAID_STATUSES,
} from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ATTR_KEYS = [
  'ad_id',
  'adset_id',
  'campaign_id',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_adset',
  'utm_term',
  'utm_content',
  'story',
  'occ',
  'entry_page',
  'verse_ref',
  'fbclid',
  'referrer',
  'visitor_id',
];

function cleanAttribution(a) {
  const out = {};
  if (!a || typeof a !== 'object') return out;
  for (const k of ATTR_KEYS) {
    if (a[k] !== undefined && a[k] !== null && a[k] !== '') {
      out[k] = String(a[k]).slice(0, 300);
    }
  }
  return out;
}

function serialize(row, extras = {}) {
  const answers = row.answers_json || {};
  return {
    id: row.id,
    token: row.client_token,
    giftToken: row.gift_token,
    orderNumber: row.order_number,
    status: row.status,
    storySlug: row.story_slug,
    occasion: row.occasion,
    answers: publicAnswers(answers),
    hasPhoto: Boolean(row.has_photo),
    photos: row.photos_json || {},
    characters: (row.characters_json || []).map(withMedia),
    poster: row.poster_json ? withMedia(row.poster_json) : null,
    tierId: row.tier_id || 'heirloom',
    promoCode: row.promo_code,
    discountCents: row.discount_cents || 0,
    amountCents: row.amount_cents,
    email: row.email,
    emailSuggestion: extras.emailSuggestion || null,
    promoError: extras.promoError || null,
    chapter1Teaser: answers._chapter1Teaser || chapter1TeaserFallback(answers),
  };
}

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const r = await loadOrderWithToken(sp.get('id'), sp.get('k'));
  if (r.error) return r.error;
  return json({ ok: true, order: serialize(r.order) });
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }
  const { id, token, answers, email, phone, tierId, promoCode, attribution, parentOrderId } = body || {};
  const isBot = isBotRequest(req);

  let existing = null;
  if (id) {
    const r = await loadOrderWithToken(id, token);
    if (r.error) return r.error;
    existing = r.order;
  }
  const locked = existing && PAID_STATUSES.includes(existing.status);
  const patch = {};

  const prevAnswers = existing?.answers_json || {};
  let nextAnswers = prevAnswers;
  if (answers && typeof answers === 'object' && !locked) {
    const incoming = { ...answers };
    for (const k of Object.keys(incoming)) if (k.startsWith('_')) delete incoming[k];
    if (incoming.lookalike && !incoming.childTraits && !existing?.has_photo) {
      incoming.childTraits = buildLookalikeTraits(incoming.lookalike);
      incoming.childGender = incoming.lookalike.gender || incoming.childGender;
      incoming.childAge = incoming.lookalike.age || incoming.childAge;
    }
    nextAnswers = { ...prevAnswers, ...incoming };
    nextAnswers._chapter1Teaser = chapter1TeaserFallback(nextAnswers);
    patch.answers_json = nextAnswers;
    Object.assign(patch, denormFromAnswers(nextAnswers));
  }

  let emailSuggestion = null;
  let emailNewlyAdded = false;
  if (email !== undefined && email !== null && String(email).trim() !== '') {
    const v = validateEmailAddress(email);
    if (!v.valid) return json({ ok: false, error: v.error, field: 'email' }, 400);
    emailSuggestion = v.suggestion;
    if (v.email !== existing?.email) {
      patch.email = v.email;
      emailNewlyAdded = !existing?.email;
    }
  }
  if (phone !== undefined && phone !== null) {
    const p = String(phone).replace(/[^\d+]/g, '').slice(0, 20);
    if (p) patch.phone = p;
  }

  const attr = { ...(existing?.attribution_json || {}) };
  for (const [k, v] of Object.entries(cleanAttribution(attribution))) {
    if (!attr[k]) attr[k] = v;
  }
  if (!attr.client_ip) attr.client_ip = getClientIp(req);
  if (!attr.user_agent) attr.user_agent = (req.headers.get('user-agent') || '').slice(0, 400);
  patch.attribution_json = attr;
  if (!existing?.entry_page && attr.entry_page) patch.entry_page = attr.entry_page.slice(0, 140);
  if (!existing) patch.is_bot = isBot;

  let promoError = null;
  if (!locked) {
    const selectedTier = PRICING_TIERS.find((t) => t.id === tierId)?.id || existing?.tier_id || 'heirloom';
    let parentId = existing?.parent_order_id || null;
    if (!parentId && isUuid(parentOrderId)) {
      const parents = await sbFetch(`bsa_orders?id=eq.${parentOrderId}&select=id,status&limit=1`).catch(() => []);
      if (parents?.[0] && PAID_STATUSES.includes(parents[0].status)) parentId = parents[0].id;
    }
    const isSecond = Boolean(parentId);
    const baseCents = calculateOrderCents(selectedTier, 0, isSecond);
    const codeIn = promoCode !== undefined ? promoCode : existing?.promo_code;
    const promo = await resolvePromo(codeIn, baseCents);
    if (promoCode && promo.error) promoError = promo.error;
    patch.tier_id = selectedTier;
    patch.promo_code = promo.promoCode;
    patch.discount_cents = promo.discountCents;
    patch.amount_cents = calculateOrderCents(selectedTier, promo.discountCents, isSecond);
    if (parentId) patch.parent_order_id = parentId;
  }

  let row;
  try {
    if (existing) {
      const rows = await sbFetch(`bsa_orders?id=eq.${existing.id}`, {
        method: 'PATCH',
        body: { ...patch, updated_at: new Date().toISOString() },
        prefer: 'return=representation',
      });
      row = rows?.[0] || existing;
    } else {
      const rows = await sbFetch('bsa_orders', {
        method: 'POST',
        body: {
          order_number: mintOrderNumber(),
          client_token: mintToken(18),
          gift_token: mintToken(12),
          status: 'draft',
          answers_json: nextAnswers || {},
          photos_json: {},
          characters_json: [],
          ...patch,
        },
        prefer: 'return=representation',
      });
      row = rows?.[0];
    }
  } catch (err) {
    console.error('[studio/order] save failed:', err.message);
    return json({ ok: false, error: 'We could not save your progress. Please try again.' }, 500);
  }
  if (!row) return json({ ok: false, error: 'We could not save your progress. Please try again.' }, 500);

  if (emailNewlyAdded && !isBot) {
    await logFunnelEvent({
      orderId: row.id,
      visitorId: attr.visitor_id,
      eventName: 'poster_email_lead',
      stepId: 'email',
      entryPage: row.entry_page,
      storySlug: row.story_slug,
      occasion: row.occasion,
      attribution: attr,
      meta: { hasPoster: row.poster_json?.state === 'done', hasPhoto: Boolean(row.has_photo) },
    });
  }

  return json({ ok: true, order: serialize(row, { emailSuggestion, promoError }) });
}
