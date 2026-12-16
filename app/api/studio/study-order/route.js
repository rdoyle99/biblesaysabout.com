// 5-Tap Bible Study & Prayer Quiz Order API (/api/studio/study-order).
// POST: saves quiz answers + email to bsa_orders and returns a real personalized plan preview + matched verses.
// GET: verifies Stripe session_id synchronously if returning from checkout, generates PDFs if needed, and returns download URLs.
import {
  sbFetch,
  updateOrder,
  mintOrderNumber,
  mintToken,
  logFunnelEvent,
} from '@/lib/studio/db';
import { mediaUrl } from '@/lib/studio/r2';
import { isBotRequest, getClientIp, validateEmailAddress } from '@/lib/studio/bots';
import { getStudyGoalConfig, getTierConfig } from '@/lib/studio/config';
import { buildPlan, planStats, SCOPES, minutesLabel } from '@/lib/readingPlan';
import { getVersesByTopic } from '@/lib/verses';
import {
  json,
  loadOrderWithToken,
  baseUrl,
  markOrderPaid,
  runPostPurchase,
  stripeGet,
  PAID_STATUSES,
} from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function previewDataFor({ goalId, scope, days, translation }) {
  const goal = getStudyGoalConfig(goalId);
  const safeScope = SCOPES[scope] ? scope : goal.defaultScope || 'bible';
  const safeDays = Math.min(Math.max(Number(days) || goal.defaultDays || 90, 7), 365);
  const plan = buildPlan(safeScope, safeDays);
  const stats = planStats(plan);
  const rawVerses = [
    ...(getVersesByTopic(goal.topicSlug)?.verses || []),
    ...(getVersesByTopic(goal.backupTopic)?.verses || []),
  ];
  const sampleVerses = [];
  const seen = new Set();
  for (const v of rawVerses) {
    if (!v?.reference || seen.has(v.reference)) continue;
    seen.add(v.reference);
    const body = translation === 'KJV' && v.kjv ? v.kjv : v.text;
    if (!body) continue;
    sampleVerses.push({
      reference: v.reference,
      text: body,
      translation: translation === 'KJV' && v.kjv ? 'KJV' : 'WEB',
    });
    if (sampleVerses.length >= 3) break;
  }

  return {
    goal,
    scope: safeScope,
    scopeLabel: SCOPES[safeScope].label,
    days: stats.days,
    avgWords: stats.avgWords,
    avgMinutesLabel: minutesLabel(stats.avgMinutes),
    minChapters: stats.minChapters,
    maxChapters: stats.maxChapters,
    firstDays: plan.slice(0, 5),
    sampleVerses,
  };
}

function serializeStudy(order) {
  const a = order.answers_json || {};
  const d = order.deliverables_json || {};
  const isPaid = PAID_STATUSES.includes(order.status);
  const preview = previewDataFor({
    goalId: a.goalId,
    scope: a.scope,
    days: a.days,
    translation: a.translation || 'WEB',
  });

  return {
    ok: true,
    isPaid,
    order: {
      id: order.id,
      token: order.client_token,
      orderNumber: order.order_number,
      status: order.status,
      readerName: order.child_name || a.readerName || 'Reader',
      email: order.email || null,
      tierId: order.tier_id || 'study_binder',
      amountCents: order.amount_cents || 900,
      goalId: a.goalId || 'read_whole_bible',
      scope: preview.scope,
      days: preview.days,
      translation: a.translation || 'WEB',
      minutesPerDay: a.minutesPerDay || '10',
      entryPage: order.entry_page || '/study',
    },
    preview,
    downloads: isPaid
      ? {
          binderUrl: d.studyBinderKey ? mediaUrl(d.studyBinderKey) : null,
          kidsPackUrl: d.kidsPackKey ? mediaUrl(d.kidsPackKey) : null,
        }
      : null,
  };
}

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const r = await loadOrderWithToken(sp.get('o'), sp.get('k'));
  if (r.error) return r.error;
  let order = r.order;

  const sessionId = sp.get('session_id');
  if (order.status === 'draft' && sessionId && /^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    try {
      const session = await stripeGet(`checkout/sessions/${sessionId}`);
      if (
        session.metadata?.order_id === order.id &&
        session.metadata?.app === 'bsa_studio' &&
        (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
      ) {
        const res = await markOrderPaid(session);
        if (res.order) order = res.order;
        await runPostPurchase(order.id, baseUrl(req));
        const refreshed = await loadOrderWithToken(order.id, order.client_token);
        if (!refreshed.error) order = refreshed.order;
      }
    } catch (err) {
      console.error('[study-order] verify session failed:', err.message);
    }
  } else if (PAID_STATUSES.includes(order.status) && !order.deliverables_json?.studyBinderKey) {
    await runPostPurchase(order.id, baseUrl(req));
    const refreshed = await loadOrderWithToken(order.id, order.client_token);
    if (!refreshed.error) order = refreshed.order;
  }

  return json(serializeStudy(order));
}

export async function POST(req) {
  if (isBotRequest(req)) return json({ ok: true, ignored: true });
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }

  const readerName = String(body.readerName || 'Friend').trim().slice(0, 40) || 'Friend';
  const goal = getStudyGoalConfig(body.goalId);
  const scope = SCOPES[body.scope] ? body.scope : goal.defaultScope || 'bible';
  const days = Math.min(Math.max(Number(body.days) || goal.defaultDays || 90, 7), 365);
  const translation = body.translation === 'KJV' ? 'KJV' : 'WEB';
  const minutesPerDay = String(body.minutesPerDay || '10').slice(0, 12);
  const entryPage = String(body.entryPage || body.attribution?.entry_page || '/study').slice(0, 140);

  let email = null;
  let emailSuggestion = null;
  if (body.email && String(body.email).trim()) {
    const v = validateEmailAddress(body.email);
    if (!v.valid) return json({ ok: false, error: v.error }, 400);
    email = v.email;
    emailSuggestion = v.suggestion;
  }

  const attribution = {
    ...(body.attribution && typeof body.attribution === 'object' ? body.attribution : {}),
    client_ip: getClientIp(req),
    user_agent: (req.headers.get('user-agent') || '').slice(0, 300),
    entry_page: entryPage,
  };

  const answersJson = {
    productType: 'study',
    readerName,
    childName: readerName,
    goalId: goal.id,
    goalLabel: goal.label,
    topicSlug: goal.topicSlug,
    scope,
    days,
    translation,
    minutesPerDay,
    entryPage,
  };

  const tier = getTierConfig('study_binder');
  let order = null;
  if (body.orderId && body.token) {
    const existingRes = await loadOrderWithToken(body.orderId, body.token);
    if (!existingRes.error && !PAID_STATUSES.includes(existingRes.order.status)) {
      order = await updateOrder(existingRes.order.id, {
        child_name: readerName,
        occasion: goal.id,
        email: email || existingRes.order.email || null,
        answers_json: { ...(existingRes.order.answers_json || {}), ...answersJson },
        attribution_json: { ...(existingRes.order.attribution_json || {}), ...attribution },
      });
    }
  }

  if (!order) {
    const rows = await sbFetch('bsa_orders', {
      method: 'POST',
      body: {
        order_number: mintOrderNumber(),
        client_token: mintToken(18),
        gift_token: mintToken(18),
        status: 'draft',
        story_slug: 'study_binder',
        occasion: goal.id,
        child_name: readerName,
        gift_giver: 'Bible Says About',
        verse_ref: goal.topicSlug,
        tier_id: tier.id,
        amount_cents: tier.amountCents,
        entry_page: entryPage,
        email,
        is_bot: false,
        answers_json: answersJson,
        attribution_json: attribution,
      },
      prefer: 'return=representation',
    });
    order = rows?.[0];
  }

  if (!order) return json({ ok: false, error: 'Could not save your study plan.' }, 500);

  if (email) {
    // Also save to portfolio email_subscribers
    const sbUrl = process.env.SUPABASE_URL;
    const sbKey = process.env.SUPABASE_SERVICE_KEY;
    if (sbUrl && sbKey) {
      fetch(`${sbUrl.replace(/\/$/, '')}/rest/v1/email_subscribers?on_conflict=email`, {
        method: 'POST',
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({ email, source: `biblesays:quiz_${goal.id}` }),
      }).catch(() => {});
    }

    await logFunnelEvent({
      orderId: order.id,
      visitorId: attribution.visitor_id || null,
      eventName: 'modal_lead',
      stepId: `study_quiz_${goal.id}`,
      entryPage,
      storySlug: 'study_binder',
      occasion: goal.id,
      attribution,
      meta: { productType: 'study', scope, days, translation },
    });
  }

  return json({
    ...serializeStudy(order),
    emailSuggestion,
  });
}
