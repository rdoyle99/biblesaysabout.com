// Personalized 30-Second Bible Prayer & Blessing Song Preview API (/api/studio/song-preview).
// 1) POST action='start': writes bespoke Scripture-anchored lyrics (~2.5s), creates draft order, returns lyrics immediately,
//    then composes the full 3-minute vocal track via Lyria 3.5 (~29s) in after(), slices a 32-second MP3 cliffhanger preview,
//    stores preview + locked full track in R2, and emails preview link if email was captured during the wait.
// 2) GET ?order=...&token=...: returns live status, lyricsPreview, and 32s previewAudioUrl (plus full MP3 & lyrics ONLY once paid).
import { after } from 'next/server';
import {
  sbFetch,
  getOrderById,
  updateOrder,
  mintOrderNumber,
  mintToken,
  logFunnelEvent,
} from '@/lib/studio/db';
import { putR2, mediaUrl } from '@/lib/studio/r2';
import {
  isBotRequest,
  getClientIp,
  checkPreviewRateLimit,
  validateEmailAddress,
} from '@/lib/studio/bots';
import {
  getSongOccasionConfig,
  getSongStyleConfig,
  getTierConfig,
} from '@/lib/studio/config';
import {
  writePersonalizedSongLyrics,
  composeSongViaTreg,
  sliceMp3ToSeconds,
} from '@/lib/studio/songGen';
import { sendSongPreviewReadyEmail } from '@/lib/studio/emails';
import { json, loadOrderWithToken, PAID_STATUSES } from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const STALE_MS = 5 * 60 * 1000;

function songView(order) {
  const a = order.answers_json || {};
  const isPaid = PAID_STATUSES.includes(order.status);
  let state = a.songState || 'idle';
  if (
    state === 'composing' &&
    a.songStartedAt &&
    Date.now() - new Date(a.songStartedAt).getTime() > STALE_MS
  ) {
    state = 'failed';
  }
  const fullKey = isPaid ? order.deliverables_json?.songKey || a._songFullKey || null : null;
  return {
    ok: true,
    state,
    isPaid,
    order: {
      id: order.id,
      token: order.client_token,
      orderNumber: order.order_number,
      status: order.status,
      recipientName: order.child_name || a.recipientName || a.childName || 'Friend',
      relationship: a.relationship || 'Loved One',
      occasionId: a.songOccasionId || 'encouragement',
      styleId: a.songStyleId || 'warm_acoustic',
      verseRef: a.verseRef || '',
      verseText: a.verseText || '',
      personalNote: a.personalNote || '',
      giverName: order.gift_giver || a.giftGiver || '',
      email: order.email || null,
      tierId: order.tier_id || 'song_only',
      amountCents: order.amount_cents || 2490,
      entryPage: order.entry_page || '/song',
    },
    songTitle: a.songTitle || `A Prayer of Peace for ${order.child_name || 'Your Loved One'}`,
    lyricsPreview: a.songLyricsPreview || '',
    previewAudioUrl: a.songPreviewKey ? mediaUrl(a.songPreviewKey) : null,
    previewSec: a.songPreviewSec || 30,
    estimatedTotalSec: a.songDurationSec || 175,
    fullAudioUrl: fullKey ? mediaUrl(fullKey) : null,
    fullLyrics: isPaid ? order.deliverables_json?.songLyrics || a._songLyricsFull || null : null,
    watchUrl: isPaid && order.gift_token ? `/watch/${order.gift_token}` : null,
    orderUrl: isPaid ? `/order?o=${order.id}&k=${order.client_token}` : null,
  };
}

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const r = await loadOrderWithToken(sp.get('order'), sp.get('token'));
  if (r.error) return r.error;
  return json(songView(r.order));
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }

  if (isBotRequest(req)) return json({ ok: true, state: 'off', reason: 'bot' });

  const action = body?.action || 'start';

  // Save email during compose wait or right before checkout
  if (action === 'save_email') {
    const r = await loadOrderWithToken(body.order, body.token);
    if (r.error) return r.error;
    const order = r.order;
    const v = validateEmailAddress(body.email);
    if (!v.valid) return json({ ok: false, error: v.error }, 400);

    const emailNewlyAdded = !order.email;
    const updated = await updateOrder(order.id, { email: v.email });

    if (emailNewlyAdded) {
      await logFunnelEvent({
        orderId: order.id,
        visitorId: order.attribution_json?.visitor_id || body.visitorId || null,
        eventName: 'poster_email_lead',
        stepId: 'song_wait_email',
        entryPage: order.entry_page || '/song',
        storySlug: order.story_slug,
        occasion: order.occasion,
        attribution: order.attribution_json || {},
        meta: { productType: 'song', emailDomain: v.email.split('@')[1] || '' },
      });
    }

    // If preview audio is already ready, email the preview link right away
    const a = updated.answers_json || {};
    if (a.songState === 'ready' && !a._songPreviewEmailSentAt) {
      const resumeUrl = `/song?resume=${encodeURIComponent(updated.id)}&k=${encodeURIComponent(updated.client_token)}`;
      const sent = await sendSongPreviewReadyEmail({
        to: v.email,
        recipientName: updated.child_name || a.recipientName,
        title: a.songTitle,
        resumeUrl,
      }).catch(() => ({ ok: false }));
      if (sent?.ok) {
        await updateOrder(updated.id, {
          answers_json: { ...a, _songPreviewEmailSentAt: new Date().toISOString() },
        });
      }
    }

    return json({
      ...songView(updated),
      emailSuggestion: v.suggestion || null,
    });
  }

  if (action !== 'start') {
    return json({ ok: false, error: 'Unknown action.' }, 400);
  }

  const rl = checkPreviewRateLimit(req);
  if (!rl.allowed) {
    return json(
      {
        ok: false,
        error:
          'You have reached the hourly free preview limit on this connection. Please open your saved preview or try again shortly.',
      },
      429
    );
  }

  const recipientName = String(body.recipientName || '').trim().slice(0, 40);
  if (!recipientName) {
    return json({ ok: false, error: 'Please enter the first name of the person this song is for.' }, 400);
  }

  const occ = getSongOccasionConfig(body.occasionId);
  const style = getSongStyleConfig(body.styleId);
  const relationship = String(body.relationship || 'Loved One').trim().slice(0, 40);
  const verseRef = String(body.verseRef || occ.defaultVerseRef).trim().slice(0, 80);
  const verseText = String(body.verseText || occ.defaultVerseText).trim().slice(0, 420);
  const personalNote = String(body.personalNote || '').trim().slice(0, 220);
  const giverName = String(body.giverName || occ.defaultGiver).trim().slice(0, 60);
  const entryPage = String(body.entryPage || body.attribution?.entry_page || '/song').slice(0, 140);
  const attribution = {
    ...(body.attribution && typeof body.attribution === 'object' ? body.attribution : {}),
    client_ip: getClientIp(req),
    user_agent: (req.headers.get('user-agent') || '').slice(0, 300),
    entry_page: entryPage,
  };

  let email = null;
  if (body.email && String(body.email).trim()) {
    const v = validateEmailAddress(body.email);
    if (v.valid) email = v.email;
  }

  // Step 1: Write bespoke lyrics synchronously (~2.5s) so the visitor gets instant personalization on screen
  let lyrics;
  try {
    lyrics = await writePersonalizedSongLyrics({
      recipientName,
      relationship,
      occasionId: occ.id,
      styleId: style.id,
      verseRef,
      verseText,
      personalNote,
      giverName,
    });
  } catch (err) {
    console.error('[song-preview] lyric write failed:', err.message);
    return json({ ok: false, error: 'Could not write your personalized lyrics right now. Please try again.' }, 502);
  }

  const tier = getTierConfig('song_only');
  const startedAt = new Date().toISOString();
  const answersJson = {
    productType: 'song',
    storySlug: occ.storyFallback || 'nativity',
    occasion: occ.id,
    childName: recipientName,
    recipientName,
    relationship,
    giftGiver: giverName,
    dedication: personalNote || `${verseRef}: "${verseText.slice(0, 180)}"`,
    songOccasionId: occ.id,
    songStyleId: style.id,
    verseRef,
    verseText,
    personalNote,
    entryPage,
    songState: 'composing',
    songStartedAt: startedAt,
    songTitle: lyrics.title,
    songLyricsPreview: lyrics.lyricsPreview,
    _songLyricsFull: lyrics.lyricsFull,
    _lyriaPrompt: lyrics.lyriaPrompt,
  };

  let order = null;
  if (body.order && body.token) {
    const existingRes = await loadOrderWithToken(body.order, body.token);
    if (!existingRes.error && !PAID_STATUSES.includes(existingRes.order.status)) {
      order = await updateOrder(existingRes.order.id, {
        child_name: recipientName,
        gift_giver: giverName,
        story_slug: occ.storyFallback || 'nativity',
        occasion: occ.id,
        tier_id: tier.id,
        amount_cents: tier.amountCents,
        entry_page: entryPage,
        email: email || existingRes.order.email || null,
        answers_json: { ...(existingRes.order.answers_json || {}), ...answersJson },
        attribution_json: { ...(existingRes.order.attribution_json || {}), ...attribution },
      });
    }
  }

  if (!order) {
    try {
      const rows = await sbFetch('bsa_orders', {
        method: 'POST',
        body: {
          order_number: mintOrderNumber(),
          client_token: mintToken(18),
          gift_token: mintToken(18),
          status: 'draft',
          story_slug: occ.storyFallback || 'nativity',
          occasion: occ.id,
          child_name: recipientName,
          gift_giver: giverName,
          verse_ref: verseRef.slice(0, 80),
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
    } catch (err) {
      console.error('[song-preview] order insert failed:', err.message);
      return json({ ok: false, error: 'Could not save your song preview order right now.' }, 500);
    }
  }

  if (!order) {
    return json({ ok: false, error: 'Could not initialize your song preview.' }, 500);
  }

  if (email) {
    await logFunnelEvent({
      orderId: order.id,
      visitorId: attribution.visitor_id || null,
      eventName: 'poster_email_lead',
      stepId: 'song_start_email',
      entryPage,
      storySlug: order.story_slug,
      occasion: occ.id,
      attribution,
      meta: { productType: 'song' },
    });
  }

  // Step 2: Compose real 3-minute vocal song via Lyria 3.5 in background, slice 32s preview, upload both to R2
  const orderId = order.id;
  const orderToken = order.client_token;
  after(async () => {
    const t0 = Date.now();
    try {
      const fullMp3 = await composeSongViaTreg(lyrics.lyriaPrompt);
      const { previewBuffer, estimatedTotalSec, previewSec } = sliceMp3ToSeconds(fullMp3, 32);
      const secret = mintToken(14);
      const previewKey = await putR2(
        `bsa/orders/${orderId}/song_preview_v1.mp3`,
        previewBuffer,
        'audio/mpeg'
      );
      const fullKey = await putR2(
        `bsa/orders/${orderId}/song_full_${secret}.mp3`,
        fullMp3,
        'audio/mpeg'
      );

      const latest = (await getOrderById(orderId)) || order;
      const nextAnswers = {
        ...(latest.answers_json || answersJson),
        songState: 'ready',
        songPreviewKey: previewKey,
        _songFullKey: fullKey,
        songPreviewSec: previewSec,
        songDurationSec: estimatedTotalSec,
        songDoneAt: new Date().toISOString(),
      };

      if (latest.email && !nextAnswers._songPreviewEmailSentAt) {
        const resumeUrl = `/song?resume=${encodeURIComponent(orderId)}&k=${encodeURIComponent(orderToken)}`;
        const sent = await sendSongPreviewReadyEmail({
          to: latest.email,
          recipientName,
          title: lyrics.title,
          resumeUrl,
        }).catch(() => ({ ok: false }));
        if (sent?.ok) {
          nextAnswers._songPreviewEmailSentAt = new Date().toISOString();
        }
      }

      await updateOrder(orderId, { answers_json: nextAnswers });

      await logFunnelEvent({
        orderId,
        visitorId: attribution.visitor_id || null,
        eventName: 'song_preview',
        stepId: occ.id,
        entryPage,
        storySlug: order.story_slug,
        occasion: occ.id,
        attribution,
        meta: {
          ms: Date.now() - t0,
          styleId: style.id,
          durationSec: estimatedTotalSec,
          previewSec,
          ip: attribution.client_ip,
        },
      });
    } catch (err) {
      console.error('[song-preview] composition failed:', err.message);
      const latest = await getOrderById(orderId).catch(() => null);
      await updateOrder(orderId, {
        answers_json: {
          ...(latest?.answers_json || answersJson),
          songState: 'failed',
          songError: err.message.slice(0, 180),
        },
      }).catch(() => {});
    }
  });

  return json(songView(order));
}
