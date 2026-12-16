// Shared order & club helpers: auth, serialization, idempotent paid transitions, post-purchase script + ticket generation, Stripe REST helpers.
import { timingSafeEqual } from 'node:crypto';
import {
  sbFetch,
  getOrderById,
  getClubBySession,
  updateOrder,
  mintToken,
  logFunnelEvent,
} from './db.js';
import { putR2, mediaUrl } from './r2.js';
import {
  getStoryConfig,
  getOccasionConfig,
  getClubPlanConfig,
} from './config.js';
import { generateMovieScript } from './ai.js';
import { generateGiftTicketPdf } from './pdfs.js';
import { generateStudyBinderPdf, generateKidsFamilyPackPdf } from './studyPdfs.js';
import {
  sendScriptReadyEmail,
  sendClubWelcomeEmail,
  sendSongDeliveredEmail,
  sendStudyBinderDeliveredEmail,
  sendOpsAlertEmail,
} from './emails.js';

export const PAID_STATUSES = ['paid', 'script_review', 'queued_for_render', 'rendering', 'delivered'];

export function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...headers },
  });
}

export function baseUrl(req) {
  const env = (process.env.NEXT_PUBLIC_BASE_URL || '').replace(/\/$/, '');
  if (env) return env;
  try {
    const u = new URL(req.url);
    const proto = req.headers.get('x-forwarded-proto') || u.protocol.replace(':', '');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || u.host;
    return `${proto}://${host}`;
  } catch {
    return 'https://www.biblesaysabout.com';
  }
}

export function tokensMatch(a, b) {
  if (!a || !b) return false;
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export const isUuid = (s) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));

export async function loadOrderWithToken(id, token) {
  if (!isUuid(id)) return { error: json({ ok: false, error: 'Order not found.' }, 404) };
  const order = await getOrderById(id);
  if (!order) return { error: json({ ok: false, error: 'Order not found.' }, 404) };
  if (!tokensMatch(order.client_token, token)) {
    return { error: json({ ok: false, error: 'This link is not valid for that order.' }, 403) };
  }
  return { order };
}

export function publicAnswers(answers) {
  const a = { ...(answers || {}) };
  for (const k of Object.keys(a)) if (k.startsWith('_')) delete a[k];
  return a;
}

export function withMedia(item) {
  if (!item || typeof item !== 'object') return item;
  return { ...item, mediaUrl: item.r2Key ? mediaUrl(item.r2Key) : item.url || null };
}

export function denormFromAnswers(answers = {}) {
  const patch = {};
  if (answers.storySlug) patch.story_slug = String(answers.storySlug);
  if (answers.occasion) patch.occasion = String(answers.occasion);
  if (answers.giftGiver !== undefined) patch.gift_giver = String(answers.giftGiver || '').slice(0, 80) || null;
  if (answers.childName !== undefined) patch.child_name = String(answers.childName || '').slice(0, 60) || null;
  if (answers.childGender !== undefined) patch.child_gender = String(answers.childGender || '') || null;
  if (answers.childAge !== undefined) patch.child_age = String(answers.childAge || '') || null;
  if (answers.childTraits !== undefined) patch.child_traits = String(answers.childTraits || '').slice(0, 260) || null;
  if (answers.entryPage !== undefined) patch.entry_page = String(answers.entryPage || '').slice(0, 140) || null;
  if (answers.verseRef !== undefined) patch.verse_ref = String(answers.verseRef || '').slice(0, 80) || null;
  return patch;
}

export function autoApproveHours(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);
  const m = Number(parts.find((p) => p.type === 'month')?.value);
  const d = Number(parts.find((p) => p.type === 'day')?.value);
  return m === 12 && d >= 18 && d <= 25 ? 2 : 4;
}

export function orderUrlFor(base, order) {
  return `${base}/order?o=${order.id}&k=${order.client_token}`;
}
export function watchUrlFor(base, order) {
  return `${base}/watch/${order.gift_token}`;
}

export async function markOrderPaid(session) {
  const orderId = session?.metadata?.order_id;
  if (!isUuid(orderId)) return { order: null, transitioned: false };
  const existing = await getOrderById(orderId);
  if (!existing) return { order: null, transitioned: false };
  if (PAID_STATUSES.includes(existing.status)) return { order: existing, transitioned: false };

  const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || null;
  const cust = typeof session.customer === 'string' ? session.customer : session.customer?.id || null;
  const patch = {
    status: 'script_review',
    paid_at: new Date().toISOString(),
    stripe_payment_intent: pi,
    stripe_session_id: session.id,
    stripe_customer_id: cust,
    amount_cents: Number.isFinite(session.amount_total) ? session.amount_total : existing.amount_cents,
    email: existing.email || session.customer_details?.email || session.customer_email || null,
    updated_at: new Date().toISOString(),
  };
  if (!existing.phone && session.customer_details?.phone) patch.phone = session.customer_details.phone;

  const rows = await sbFetch(
    `bsa_orders?id=eq.${orderId}&status=eq.${encodeURIComponent(existing.status || 'draft')}`,
    {
      method: 'PATCH',
      body: patch,
      prefer: 'return=representation',
    }
  );
  const order = rows?.[0];
  if (!order) return { order: await getOrderById(orderId), transitioned: false };

  const attribution = order.attribution_json || {};
  await logFunnelEvent({
    orderId: order.id,
    eventName: 'paid_order',
    stepId: 'stripe',
    entryPage: order.entry_page,
    storySlug: order.story_slug,
    occasion: order.occasion,
    attribution,
    meta: {
      amountCents: order.amount_cents,
      sessionId: session.id,
      tierId: order.tier_id,
    },
  });

  return { order, transitioned: true };
}

export async function markClubSubscribed(session, base) {
  const existing = await getClubBySession(session.id);
  if (existing) return { member: existing, created: false };

  const planId = session.metadata?.plan_id || 'annual';
  const plan = getClubPlanConfig(planId);
  const email = (session.customer_details?.email || session.customer_email || session.metadata?.email || '').trim().toLowerCase();
  if (!email) return { member: null, created: false };

  const subObj = typeof session.subscription === 'object' ? session.subscription : null;
  const subId = typeof session.subscription === 'string' ? session.subscription : subObj?.id || null;
  const custId = typeof session.customer === 'string' ? session.customer : session.customer?.id || null;
  const trialDays = Number(session.metadata?.trial_days || 0);
  const now = Date.now();
  const trialEndsAt =
    subObj?.trial_end
      ? new Date(subObj.trial_end * 1000).toISOString()
      : trialDays > 0
        ? new Date(now + trialDays * 86400 * 1000).toISOString()
        : null;
  const nextDateObj = trialEndsAt
    ? new Date(trialEndsAt)
    : new Date(now + (plan.interval === 'year' ? 365 : 30) * 86400 * 1000);

  const memberToken = mintToken(16);
  const rows = await sbFetch('bsa_club_subscriptions', {
    method: 'POST',
    body: {
      member_token: memberToken,
      email,
      plan_id: plan.id,
      status: trialEndsAt ? 'trialing' : 'active',
      source: session.metadata?.source || 'standalone_club',
      entry_page: session.metadata?.entry_page || '/club',
      order_id: isUuid(session.metadata?.order_id) ? session.metadata.order_id : null,
      stripe_session_id: session.id,
      stripe_subscription_id: subId,
      stripe_customer_id: custId,
      amount_cents: plan.introCents > 0 ? plan.introCents : plan.amountCents,
      trial_ends_at: trialEndsAt,
      current_period_end: nextDateObj.toISOString(),
    },
    prefer: 'return=representation',
  });
  const member = rows?.[0];
  if (member) {
    await logFunnelEvent({
      orderId: member.order_id,
      eventName: 'club_subscribe',
      stepId: member.source,
      entryPage: member.entry_page,
      meta: {
        planId: plan.id,
        amountCents: plan.amountCents,
        trialDays,
        sessionId: session.id,
      },
    });
    const nextChargeDate = nextDateObj.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    await sendClubWelcomeEmail({
      to: email,
      memberUrl: `${base}/club?member=${member.member_token}`,
      planLabel: plan.priceLabel,
      amountLabel: `$${(plan.amountCents / 100).toFixed(2)}`,
      nextChargeDate,
    });
  }
  return { member, created: true };
}

export async function runPostPurchase(orderId, base) {
  let order;
  try {
    order = await getOrderById(orderId);
    if (!order) return;
    const answers = order.answers_json || {};
    const watchUrl = watchUrlFor(base, order);
    const childName = order.child_name || answers.recipientName || answers.childName || 'Your Loved One';

    // Immediately unlock any pre-composed personalized song MP3 + lyrics
    const unlockedSongDeliverables = {};
    if (answers._songFullKey) unlockedSongDeliverables.songKey = answers._songFullKey;
    if (answers._songLyricsFull) unlockedSongDeliverables.songLyrics = answers._songLyricsFull;

    // Instant zero-COGS PDF fulfillment for $9 Study Binder & $26 Study + Kids Bundle orders
    if (order.tier_id === 'study_binder' || order.tier_id === 'study_bundle') {
      const existingDeliv = order.deliverables_json || {};
      let studyBinderKey = existingDeliv.studyBinderKey || null;
      let kidsPackKey = existingDeliv.kidsPackKey || null;

      if (!studyBinderKey) {
        const binderBuf = await generateStudyBinderPdf({
          readerName: childName,
          goalId: answers.goalId || order.occasion || 'read_whole_bible',
          translation: answers.translation || 'WEB',
          scope: answers.scope || 'bible',
          days: answers.days || 90,
        });
        studyBinderKey = await putR2(
          `bsa/orders/${order.id}/study-binder.pdf`,
          binderBuf,
          'application/pdf'
        );
      }

      if (order.tier_id === 'study_bundle' && !kidsPackKey) {
        const kidsBuf = await generateKidsFamilyPackPdf({
          readerName: childName,
          translation: answers.translation || 'WEB',
        });
        kidsPackKey = await putR2(
          `bsa/orders/${order.id}/kids-family-pack.pdf`,
          kidsBuf,
          'application/pdf'
        );
      }

      const nowIso = new Date().toISOString();
      const updated = await updateOrder(order.id, {
        status: 'delivered',
        delivered_at: nowIso,
        deliverables_json: {
          ...existingDeliv,
          ...(studyBinderKey ? { studyBinderKey } : {}),
          ...(kidsPackKey ? { kidsPackKey } : {}),
        },
      });

      await logFunnelEvent({
        orderId: order.id,
        eventName: 'study_delivered',
        stepId: order.tier_id,
        entryPage: order.entry_page,
        storySlug: 'study_binder',
        occasion: order.occasion,
        attribution: order.attribution_json || {},
      });

      const to = updated?.email || order.email;
      if (to && !answers._studyEmailSentAt) {
        const downloadUrl = `${base}/study?o=${order.id}&k=${order.client_token}`;
        const sent = await sendStudyBinderDeliveredEmail({
          to,
          readerName: childName,
          downloadUrl,
          hasKidsPack: order.tier_id === 'study_bundle',
        }).catch(() => ({ ok: false }));
        if (sent?.ok) {
          await updateOrder(order.id, {
            answers_json: { ...answers, _studyEmailSentAt: new Date().toISOString() },
          });
        }
      }
      return;
    }

    // Instant zero-wait fulfillment for Song-Only ($24.90) orders
    if (order.tier_id === 'song_only') {
      const songTitle = answers.songTitle || `A Prayer of Peace for ${childName}`;
      let giftTicketKey = order.deliverables_json?.giftTicketKey || null;
      try {
        const pdf = await generateGiftTicketPdf({
          orderNumber: order.order_number,
          childName,
          title: songTitle,
          subtitle: order.gift_giver || answers.giftGiver || 'A Personalized Bible Song Keepsake',
          scriptureRef: answers.verseRef || 'Numbers 6:24-26 (WEB)',
          watchUrl,
          occasionLabel: 'Personalized Bible Song',
          giftGiver: order.gift_giver || answers.giftGiver || 'With Love & Prayers',
          dedication: answers.dedication || answers.personalNote || '',
        });
        giftTicketKey = await putR2(`bsa/orders/${order.id}/gift-ticket.pdf`, pdf, 'application/pdf');
      } catch (err) {
        console.error('[studio-post-purchase] song gift card failed:', err.message);
      }

      const nowIso = new Date().toISOString();
      const updated = await updateOrder(order.id, {
        status: 'delivered',
        delivered_at: nowIso,
        deliverables_json: {
          ...(order.deliverables_json || {}),
          ...unlockedSongDeliverables,
          ...(giftTicketKey ? { giftTicketKey } : {}),
        },
      });

      await logFunnelEvent({
        orderId: order.id,
        eventName: 'song_delivered',
        stepId: 'song_only',
        entryPage: order.entry_page,
        storySlug: order.story_slug,
        occasion: order.occasion,
        attribution: order.attribution_json || {},
      });

      const to = updated?.email || order.email;
      if (to) {
        await sendSongDeliveredEmail({
          to,
          recipientName: childName,
          title: songTitle,
          orderUrl: orderUrlFor(base, order),
          watchUrl,
        });
      }
      return;
    }

    let script = order.script_json;
    if (!script?.chapters?.length) {
      script = await generateMovieScript(order);
    }
    const story = getStoryConfig(order.story_slug || answers.storySlug);
    const occ = getOccasionConfig(order.occasion || answers.occasion);

    let giftTicketKey = order.deliverables_json?.giftTicketKey || null;
    try {
      const pdf = await generateGiftTicketPdf({
        orderNumber: order.order_number,
        childName,
        title: script.title,
        subtitle: script.subtitle,
        scriptureRef: story.scriptureRef,
        watchUrl,
        occasionLabel: occ.label,
        giftGiver: order.gift_giver || answers.giftGiver || occ.defaultGiver,
        dedication: answers.dedication || script.dedication,
      });
      giftTicketKey = await putR2(`bsa/orders/${order.id}/gift-ticket.pdf`, pdf, 'application/pdf');
    } catch (err) {
      console.error('[studio-post-purchase] gift ticket failed:', err.message);
    }

    const hours = autoApproveHours();
    const now = new Date();
    const updated = await updateOrder(order.id, {
      script_json: script,
      script_ready_at: now.toISOString(),
      script_auto_approve_at: new Date(now.getTime() + hours * 3600 * 1000).toISOString(),
      deliverables_json: {
        ...(order.deliverables_json || {}),
        ...unlockedSongDeliverables,
        ...(giftTicketKey ? { giftTicketKey } : {}),
      },
    });

    await logFunnelEvent({
      orderId: order.id,
      eventName: 'script_ready',
      stepId: 'script',
      entryPage: order.entry_page,
      storySlug: order.story_slug,
      occasion: order.occasion,
      attribution: order.attribution_json || {},
      meta: { chapters: script.chapters.length },
    });

    const to = updated?.email || order.email;
    if (to) {
      await sendScriptReadyEmail({
        to,
        childName,
        title: script.title,
        orderUrl: orderUrlFor(base, order),
        giftTicketUrl: giftTicketKey ? `${base}${mediaUrl(giftTicketKey)}?download=1` : null,
        autoApproveHours: hours,
      });
    }
  } catch (err) {
    console.error('[studio-post-purchase] failed:', err.message);
    await sendOpsAlertEmail({
      subject: `Post-purchase script failed for ${order?.order_number || orderId}`,
      text: `Order ${orderId} paid but script generation failed.\nError: ${err.message}`,
    }).catch(() => {});
  }
}

export async function stripeGet(path) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Missing STRIPE_SECRET_KEY');
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15000),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Stripe GET ${path} ${res.status}: ${j?.error?.message || ''}`);
  return j;
}

export async function stripePostForm(path, params) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Missing STRIPE_SECRET_KEY');
  const body = new URLSearchParams();
  for (const [k, v] of params) {
    if (v !== undefined && v !== null && v !== '') body.append(k, String(v));
  }
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
    signal: AbortSignal.timeout(20000),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Stripe POST ${path} ${res.status}: ${j?.error?.message || ''}`);
  return j;
}

export async function resolvePromo(code, baseCents) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { promoCode: null, discountCents: 0, error: null };
  if (c === 'BLESS10' || c === 'SAVE10') {
    return { promoCode: c, discountCents: Math.round(baseCents * 0.1), error: null };
  }
  if (/^BIBLE10-[A-Z0-9]{4,8}$/.test(c)) {
    const rows = await sbFetch(`bsa_reviews?reward_code=eq.${encodeURIComponent(c)}&select=id&limit=1`).catch(
      () => []
    );
    if (rows?.length) return { promoCode: c, discountCents: 1000, error: null };
  }
  return { promoCode: null, discountCents: 0, error: 'That promo code is not valid.' };
}
