// Post-purchase /order tracker, /thanks verifier, /watch/[giftToken] cinema unwrap data,
// /club member verifier, 1-tap script approval & editing, watch-progress logging, and 5-star reviews.
import { after } from 'next/server';
import { randomBytes } from 'node:crypto';
import {
  sbFetch,
  getOrderById,
  getOrderByGiftToken,
  getClubByToken,
  updateOrder,
  logFunnelEvent,
} from '@/lib/studio/db';
import { mediaUrl } from '@/lib/studio/r2';
import { isBotRequest } from '@/lib/studio/bots';
import { reviseMovieScript } from '@/lib/studio/ai';
import {
  getStoryConfig,
  getOccasionConfig,
  getTierConfig,
  SAMPLE_SHOWCASE,
} from '@/lib/studio/config';
import {
  json,
  loadOrderWithToken,
  baseUrl,
  publicAnswers,
  withMedia,
  markOrderPaid,
  markClubSubscribed,
  runPostPurchase,
  stripeGet,
  watchUrlFor,
  PAID_STATUSES,
} from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const maxDuration = 120;

function stepIndexFor(order) {
  switch (order.status) {
    case 'delivered':
      return 3;
    case 'queued_for_render':
    case 'rendering':
      return 2;
    case 'script_review':
      return order.script_json?.chapters?.length ? 1 : 0;
    default:
      return 0;
  }
}

function deliverablesView(d = {}) {
  const u = (k) => (k ? mediaUrl(k) : null);
  return {
    videoUrl: u(d.videoKey),
    posterUrl: u(d.posterKey),
    songUrl: u(d.songKey),
    songLyrics: d.songLyrics || null,
    storybookUrl: u(d.storybookKey),
    giftTicketUrl: u(d.giftTicketKey),
    durationSec: d.durationSec || null,
  };
}

async function hasReviewFor(orderId) {
  const rows = await sbFetch(`bsa_reviews?order_id=eq.${orderId}&select=id,reward_code&limit=1`).catch(() => []);
  return rows?.[0] || null;
}

async function serialize(order, mode, base) {
  const answers = publicAnswers(order.answers_json || {});
  const story = getStoryConfig(order.story_slug || answers.storySlug);
  const occ = getOccasionConfig(order.occasion || answers.occasion);
  const tier = getTierConfig(order.tier_id);
  const review = await hasReviewFor(order.id);
  const isBuyer = mode === 'buyer';

  const out = {
    id: isBuyer ? order.id : undefined,
    orderNumber: order.order_number,
    status: order.status,
    stepIndex: stepIndexFor(order),
    childName: order.child_name || answers.recipientName || answers.childName || 'Caleb',
    isSongOrder: Boolean(answers.productType === 'song' || tier.id === 'song_only' || tier.id === 'song_plus_video'),
    songTitle: answers.songTitle || null,
    storySlug: story.id,
    storyTitle: story.title,
    scriptureRef: answers.verseRef || story.scriptureRef,
    memoryVerseRef: answers.verseRef || order.script_json?.memoryVerseRef || story.memoryVerseRef,
    memoryVerseText: answers.verseText || order.script_json?.memoryVerseText || story.memoryVerseText,
    occasion: occ.id,
    occasionLabel: occ.label,
    giftGiver: order.gift_giver || answers.giftGiver || occ.defaultGiver,
    tierId: tier.id,
    tierLabel: tier.label,
    characters: (order.characters_json || []).filter((c) => c.state === 'done').map(withMedia),
    poster: order.poster_json ? withMedia(order.poster_json) : null,
    script: order.script_json || null,
    deliverables: deliverablesView(order.deliverables_json || {}),
    watchUrl: watchUrlFor(base, order),
    autoApproveAt: order.script_auto_approve_at,
    watchedPct: order.watched_pct || 0,
    hasReview: Boolean(review),
    canEdit: isBuyer && order.status === 'script_review' && Boolean(order.script_json?.chapters?.length),
    dedication: answers.dedication || order.script_json?.dedication || null,
  };

  if (isBuyer) {
    out.amountCents = order.amount_cents;
    out.email = order.email;
    out.giftToken = order.gift_token;
    out.paidAt = order.paid_at;
    out.scriptReadyAt = order.script_ready_at;
    out.scriptApprovedAt = order.script_approved_at;
    out.deliveredAt = order.delivered_at;
    out.rewardCode = review?.reward_code || null;
  }
  return out;
}

async function maybeAutoApprove(order) {
  if (order.status !== 'script_review' || !order.script_json?.chapters?.length || !order.script_auto_approve_at) {
    return order;
  }
  if (new Date(order.script_auto_approve_at).getTime() > Date.now()) return order;
  const rows = await sbFetch(`bsa_orders?id=eq.${order.id}&status=eq.script_review`, {
    method: 'PATCH',
    body: {
      status: 'queued_for_render',
      script_approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    prefer: 'return=representation',
  }).catch(() => null);
  if (rows?.[0]) {
    await logFunnelEvent({
      orderId: order.id,
      eventName: 'script_auto_approved',
      stepId: 'script',
      entryPage: order.entry_page,
      storySlug: order.story_slug,
      occasion: order.occasion,
      attribution: order.attribution_json || {},
    });
    return rows[0];
  }
  return order;
}

async function resolveAccess({ o, k, gift }) {
  if (o) {
    const r = await loadOrderWithToken(o, k);
    if (r.error) return r;
    return { order: r.order, mode: 'buyer' };
  }
  if (gift) {
    const order = await getOrderByGiftToken(String(gift));
    if (!order || !PAID_STATUSES.includes(order.status)) {
      return { error: json({ ok: false, error: 'This family watch link is not valid.' }, 404) };
    }
    return { order, mode: 'gift' };
  }
  return { error: json({ ok: false, error: 'Missing order link.' }, 400) };
}

const DEMO_CALEB = {
  orderNumber: 'BSA-DEMO25',
  status: 'delivered',
  stepIndex: 3,
  childName: 'Caleb',
  storySlug: 'nativity',
  storyTitle: 'The First Christmas & Star of Bethlehem',
  scriptureRef: 'Luke 2:1-20',
  memoryVerseRef: 'Luke 2:11 (WEB)',
  memoryVerseText: 'For there is born to you today, in David’s city, a Savior, who is Christ the Lord.',
  occasion: 'christmas',
  occasionLabel: 'Christmas Morning Gift',
  giftGiver: 'From Grandma & Grandpa',
  tierId: 'heirloom',
  tierLabel: 'Family Heirloom Bundle',
  characters: [
    {
      slot: 'child',
      name: 'Caleb',
      role: 'Star',
      state: 'done',
      mediaUrl: SAMPLE_SHOWCASE.sample3dPortraitUrl,
    },
  ],
  poster: {
    state: 'done',
    mediaUrl: SAMPLE_SHOWCASE.samplePosterUrl,
    title: 'Caleb: The Star of Bethlehem',
    subtitle: 'A Christmas Gift From Grandma & Grandpa',
  },
  script: {
    title: 'Caleb: The Star of Bethlehem',
    subtitle: 'From Grandma & Grandpa · Luke 2:1-20',
    dedication:
      'Merry Christmas, Caleb! May you always walk in God’s light and know how deeply you are loved. From Grandma & Grandpa',
    chapters: [
      {
        number: 1,
        title: 'A Quiet Night on the Shepherd Hills',
        narration:
          'High on the quiet hillside outside Bethlehem, five-year-old Caleb walked beside a friendly little gray donkey, carrying a warm golden lantern while fuzzy white lambs curled up in the grass.',
      },
      {
        number: 2,
        title: 'The Brightest Star Above Bethlehem',
        narration:
          'Suddenly, a radiant golden star bloomed right above the little town below, pouring warm silver light over every olive tree and stone path in the valley.',
      },
      {
        number: 3,
        title: 'Good News of Great Joy',
        narration:
          'Heavenly light filled the sky with the angel’s promise from Luke chapter two: Do not be afraid, for today in David’s city a Savior is born, who is Christ the Lord.',
      },
      {
        number: 4,
        title: 'Kneeling Beside the Manger in Peace',
        narration:
          'Inside a quiet stone stable smelling of sweet hay, Caleb tiptoed softly past the gentle ox and knelt beside the wooden manger, where baby Jesus slept wrapped in clean cloths in perfect peace.',
      },
      {
        number: 5,
        title: 'Carrying God’s Light Home',
        narration:
          'As dawn painted the hills in gold, Caleb carried that joyful promise all the way home: wherever he goes, God’s love shines over him, and Grandma and Grandpa are cheering him on.',
      },
    ],
  },
  deliverables: {
    videoUrl: SAMPLE_SHOWCASE.sampleMovieUrl,
    posterUrl: SAMPLE_SHOWCASE.samplePosterUrl,
    songUrl: SAMPLE_SHOWCASE.sampleBlessingSongUrl,
    storybookUrl: '/api/media/samples/bsa/caleb-storybook.pdf',
    giftTicketUrl: '/api/media/samples/bsa/caleb-gift-ticket.pdf',
    durationSec: 88,
  },
  watchedPct: 0,
  hasReview: false,
  canEdit: false,
  dedication:
    'Merry Christmas, Caleb! May you always walk in God’s light and know how deeply you are loved. From Grandma & Grandpa',
};

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const base = baseUrl(req);

  // 1. Club membership lookup or post-checkout verify
  const clubSession = sp.get('club_session');
  if (clubSession && /^cs_[A-Za-z0-9_]+$/.test(clubSession)) {
    try {
      const session = await stripeGet(`checkout/sessions/${clubSession}?expand[]=subscription`);
      if (
        session.metadata?.app === 'bsa_club' &&
        (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
      ) {
        const { member } = await markClubSubscribed(session, base);
        if (member) {
          return json({
            ok: true,
            member: {
              memberToken: member.member_token,
              planId: member.plan_id,
              status: member.status,
              trialEndsAt: member.trial_ends_at,
              currentPeriodEnd: member.current_period_end,
            },
          });
        }
      }
    } catch (err) {
      console.error('[studio/track] club verify failed:', err.message);
    }
    return json({ ok: false, error: 'Unable to verify Club session.' }, 400);
  }

  const memberToken = sp.get('member');
  if (memberToken) {
    const member = await getClubByToken(memberToken);
    if (!member || member.status === 'canceled') {
      return json({ ok: false, error: 'Member link not active.' }, 404);
    }
    return json({
      ok: true,
      member: {
        memberToken: member.member_token,
        planId: member.plan_id,
        status: member.status,
        trialEndsAt: member.trial_ends_at,
        currentPeriodEnd: member.current_period_end,
      },
    });
  }

  // 2. Demo Watch Unwrap
  if (sp.get('gift') === 'demo-caleb') {
    return json({
      ok: true,
      mode: 'gift',
      order: { ...DEMO_CALEB, watchUrl: `${base}/watch/demo-caleb` },
    });
  }

  // 3. Real Order / Gift Watch
  const access = await resolveAccess({ o: sp.get('o'), k: sp.get('k'), gift: sp.get('gift') });
  if (access.error) return access.error;
  let { order } = access;
  const { mode } = access;

  const sessionId = sp.get('session_id') || sp.get('verify_session');
  if (mode === 'buyer' && order.status === 'draft' && sessionId && /^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    try {
      const session = await stripeGet(`checkout/sessions/${sessionId}`);
      if (
        session.metadata?.order_id === order.id &&
        session.metadata?.app === 'bsa_studio' &&
        (session.payment_status === 'paid' || session.payment_status === 'no_payment_required')
      ) {
        const res = await markOrderPaid(session);
        if (res.order) order = res.order;
        if (res.transitioned) after(() => runPostPurchase(order.id, base));
      }
    } catch (err) {
      console.error('[studio/track] session verify failed:', err.message);
    }
  }

  order = await maybeAutoApprove(order);
  return json({ ok: true, mode, order: await serialize(order, mode, base) });
}

function mintRewardCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const b = randomBytes(5);
  let s = '';
  for (let i = 0; i < 5; i++) s += chars[b[i] % chars.length];
  return `BIBLE10-${s}`;
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }
  const sp = new URL(req.url).searchParams;
  const action = body.action;
  const o = body.o || sp.get('o');
  const k = body.k || sp.get('k');
  const gift = body.gift || sp.get('gift');
  const base = baseUrl(req);

  if (action === 'approve_script' || action === 'edit_script') {
    const r = await loadOrderWithToken(o, k);
    if (r.error) return r.error;
    const order = r.order;
    if (order.status !== 'script_review' || !order.script_json?.chapters?.length) {
      return json(
        {
          ok: false,
          error:
            order.status === 'queued_for_render' || order.status === 'rendering'
              ? 'Animation has already started.'
              : 'Your script is still being written.',
        },
        409
      );
    }

    if (action === 'approve_script') {
      const rows = await sbFetch(`bsa_orders?id=eq.${order.id}&status=eq.script_review`, {
        method: 'PATCH',
        body: {
          status: 'queued_for_render',
          script_approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        prefer: 'return=representation',
      });
      const updated = rows?.[0] || (await getOrderById(order.id));
      await logFunnelEvent({
        orderId: order.id,
        eventName: 'script_approved',
        stepId: 'script',
        entryPage: order.entry_page,
        storySlug: order.story_slug,
        occasion: order.occasion,
        attribution: order.attribution_json || {},
      });
      return json({ ok: true, order: await serialize(updated, 'buyer', base) });
    }

    const comment = String(body.comment || '').trim();
    if (comment.length < 3) return json({ ok: false, error: 'Tell us what you would like to change.' }, 400);
    let script;
    try {
      script = await reviseMovieScript(order.script_json, comment, order);
    } catch (err) {
      console.error('[studio/track] script edit failed:', err.message);
      return json({ ok: false, error: 'Could not update the script right now. Please try again in a minute.' }, 502);
    }
    const notes = [order.script_edit_notes, `[${new Date().toISOString()}] ${comment.slice(0, 1500)}`]
      .filter(Boolean)
      .join('\n');
    const patch = { script_json: script, script_edit_notes: notes.slice(-8000) };
    if (body.approveAfterEdit) {
      patch.status = 'queued_for_render';
      patch.script_approved_at = new Date().toISOString();
    }
    const updated = await updateOrder(order.id, patch);
    await logFunnelEvent({
      orderId: order.id,
      eventName: 'script_edited',
      stepId: 'script',
      entryPage: order.entry_page,
      storySlug: order.story_slug,
      occasion: order.occasion,
      attribution: order.attribution_json || {},
      meta: { approveAfterEdit: Boolean(body.approveAfterEdit) },
    });
    return json({ ok: true, script, order: await serialize(updated || order, 'buyer', base) });
  }

  if (action === 'watch_progress' || action === 'submit_review') {
    if (gift === 'demo-caleb') {
      return json(
        action === 'watch_progress'
          ? { ok: true, watchedPct: Number(body.pct) || 0 }
          : { ok: true, rewardCode: 'BIBLE10-DEMO1', demo: true }
      );
    }
    const access = await resolveAccess({ o, k, gift });
    if (access.error) return access.error;
    const { order, mode } = access;
    const isBot = isBotRequest(req);

    if (action === 'watch_progress') {
      const pct = Math.max(0, Math.min(100, Math.round(Number(body.pct) || 0)));
      if (!isBot && pct > (order.watched_pct || 0)) {
        await updateOrder(order.id, { watched_pct: pct, watched_at: new Date().toISOString() });
      }
      await logFunnelEvent({
        orderId: order.id,
        eventName: 'video_watch',
        stepId: String(pct),
        entryPage: order.entry_page,
        storySlug: order.story_slug,
        occasion: order.occasion,
        attribution: order.attribution_json || {},
        isBot,
        meta: { mode, pct },
      });
      return json({ ok: true, watchedPct: Math.max(pct, order.watched_pct || 0) });
    }

    if (isBot) return json({ ok: false, error: 'Unavailable.' }, 403);
    if (!PAID_STATUSES.includes(order.status)) {
      return json({ ok: false, error: 'Reviews open once your film is ready.' }, 409);
    }
    const existing = await hasReviewFor(order.id);
    if (existing) return json({ ok: true, rewardCode: existing.reward_code, alreadyReviewed: true });
    const stars = Math.round(Number(body.stars));
    if (!(stars >= 1 && stars <= 5)) return json({ ok: false, error: 'Please select 1 to 5 stars.' }, 400);
    const rewardCode = mintRewardCode();
    try {
      await sbFetch('bsa_reviews', {
        method: 'POST',
        body: {
          order_id: order.id,
          stars,
          comment: String(body.comment || '').trim().slice(0, 1200) || null,
          reviewer_name: String(body.reviewerName || '').trim().slice(0, 60) || null,
          child_name: order.child_name || order.answers_json?.childName || null,
          story_slug: order.story_slug || null,
          gift_giver: order.gift_giver || null,
          reward_code: rewardCode,
        },
        prefer: 'return=minimal',
      });
    } catch (err) {
      console.error('[studio/track] review insert failed:', err.message);
      return json({ ok: false, error: 'Could not save your review. Please try again.' }, 500);
    }
    await logFunnelEvent({
      orderId: order.id,
      eventName: 'review_submitted',
      stepId: String(stars),
      entryPage: order.entry_page,
      storySlug: order.story_slug,
      occasion: order.occasion,
      attribution: order.attribution_json || {},
      meta: { mode },
    });
    return json({ ok: true, rewardCode });
  }

  return json({ ok: false, error: 'Unknown action.' }, 400);
}
