// Free 3D character portrait (with 3 free adjustments) + personalized 3D movie poster before email capture.
// Protected by bot detector + per-IP hourly preview rate limit so no crawler ever burns OpenAI credits.
import { after } from 'next/server';
import { updateOrder, getOrderById, logFunnelEvent } from '@/lib/studio/db';
import { putR2, getR2Buffer, mediaUrl } from '@/lib/studio/r2';
import { sendPosterReadyEmail } from '@/lib/studio/emails';
import { isBotRequest, getClientIp, checkPreviewRateLimit } from '@/lib/studio/bots';
import {
  drawCharacterPortrait,
  adjustCharacterPortrait,
  drawMoviePoster,
  chapter1TeaserFallback,
} from '@/lib/studio/ai';
import {
  getStoryConfig,
  getOccasionConfig,
  buildLookalikeTraits,
} from '@/lib/studio/config';
import { json, loadOrderWithToken, withMedia, PAID_STATUSES } from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const maxDuration = 300;

const FREE_EDITS = 3;
const STALE_MS = 6 * 60 * 1000;

function posterTitles(order, answers = {}) {
  const story = getStoryConfig(order.story_slug || answers.storySlug);
  const occ = getOccasionConfig(order.occasion || answers.occasion);
  const child = (order.child_name || answers.childName || 'Caleb').trim();
  const giver = order.gift_giver || answers.giftGiver || occ.defaultGiver;
  return {
    title: `${child}: ${story.posterSuffix}`,
    subtitle: giver || occ.defaultSubtitle,
  };
}

function isStale(item) {
  return item?.state === 'drawing' && item.startedAt && Date.now() - new Date(item.startedAt).getTime() > STALE_MS;
}

function overallState(characters = [], poster) {
  if (!characters.length && !poster) return 'idle';
  const drawing =
    characters.some((c) => c.state === 'drawing' && !isStale(c)) ||
    (poster?.state === 'drawing' && !isStale(poster));
  if (drawing) return 'drawing';
  if (poster?.state === 'done') return 'ready';
  if (
    characters.some((c) => c.state === 'failed' || isStale(c)) ||
    poster?.state === 'failed' ||
    isStale(poster)
  ) {
    return 'failed';
  }
  return 'idle';
}

function view(order) {
  const answers = order.answers_json || {};
  const story = getStoryConfig(order.story_slug || answers.storySlug);
  const characters = (order.characters_json || []).map((c) =>
    withMedia(isStale(c) ? { ...c, state: 'failed' } : c)
  );
  const poster = order.poster_json
    ? withMedia(isStale(order.poster_json) ? { ...order.poster_json, state: 'failed' } : order.poster_json)
    : null;
  return {
    ok: true,
    state: overallState(order.characters_json || [], order.poster_json),
    characters,
    poster,
    chapter1Teaser: answers._chapter1Teaser || chapter1TeaserFallback(answers),
    chaptersOutline: story.defaultChapters.map((title, i) => ({ number: i + 1, title })),
  };
}

async function photoBufferFor(order, slot) {
  const key = order.photos_json?.[slot]?.r2Key;
  if (!key) return null;
  try {
    return (await getR2Buffer(key)).buffer;
  } catch (err) {
    console.error(`[studio/preview] photo load failed for ${slot}:`, err.message);
    return null;
  }
}

function makeWriter(orderId, state) {
  let chain = Promise.resolve();
  return () => {
    chain = chain
      .then(() => updateOrder(orderId, { characters_json: state.characters, poster_json: state.poster }))
      .catch((err) => console.error('[studio/preview] persist failed:', err.message));
    return chain;
  };
}

async function drawPoster(order, state, persist, version) {
  const answers = order.answers_json || {};
  const { title, subtitle } = posterTitles(order, answers);
  try {
    const buffers = [];
    for (const c of state.characters) {
      if (c.state !== 'done' || !c.r2Key) continue;
      try {
        buffers.push((await getR2Buffer(c.r2Key)).buffer);
      } catch {}
    }
    const out = await drawMoviePoster({
      childName: order.child_name || answers.childName,
      title,
      subtitle,
      storySlug: order.story_slug || answers.storySlug,
      characterBuffers: buffers,
      traits: order.child_traits || answers.childTraits,
    });
    const r2Key = await putR2(`bsa/orders/${order.id}/poster_v${version}.png`, out.pngBuffer, 'image/png');
    state.poster = {
      state: 'done',
      r2Key,
      title: out.title,
      subtitle: out.subtitle,
      version,
      doneAt: new Date().toISOString(),
    };
  } catch (err) {
    console.error('[studio/preview] poster failed:', err.message);
    state.poster = { ...state.poster, state: 'failed', error: 'poster_failed' };
  }
  await persist();
}

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const r = await loadOrderWithToken(sp.get('order'), sp.get('token'));
  if (r.error) return r.error;
  return json(view(r.order));
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }
  if (isBotRequest(req)) return json({ ok: true, state: 'off', reason: 'bot' });

  const rl = checkPreviewRateLimit(req);
  if (!rl.allowed) {
    return json(
      { ok: false, error: 'You have reached the hourly free preview limit on this connection. Please finish your saved preview or try again shortly.' },
      429
    );
  }

  const { order: orderId, token, action = 'start' } = body || {};
  const r = await loadOrderWithToken(orderId, token);
  if (r.error) return r.error;
  const order = r.order;
  if (PAID_STATUSES.includes(order.status)) return json(view(order));

  const answers = order.answers_json || {};
  const attribution = order.attribution_json || {};

  if (action === 'start') {
    const current = view(order);
    if (current.state === 'drawing' || current.state === 'ready') return json(current);

    const startedAt = new Date().toISOString();
    const childName = (order.child_name || answers.childName || 'Caleb').trim();
    const traits = order.child_traits || answers.childTraits || buildLookalikeTraits(answers.lookalike);
    const prev = order.characters_json || [];
    const oldChild = prev.find((p) => p.slot === 'child');

    const state = {
      characters: [
        oldChild?.state === 'done' && oldChild.name === childName
          ? oldChild
          : {
              slot: 'child',
              name: childName,
              role: 'Star',
              state: 'drawing',
              r2Key: null,
              version: (oldChild?.version || 0) + 1,
              editsLeft: oldChild?.editsLeft ?? FREE_EDITS,
              startedAt,
            },
      ],
      poster: { state: 'drawing', version: (order.poster_json?.version || 0) + 1, startedAt },
    };

    await updateOrder(order.id, {
      characters_json: state.characters,
      poster_json: state.poster,
      child_traits: traits,
    });
    const persist = makeWriter(order.id, state);

    after(async () => {
      const t0 = Date.now();
      const ch = state.characters[0];
      if (ch.state !== 'done') {
        try {
          const photoBuffer = order.has_photo ? await photoBufferFor(order, 'child') : null;
          const out = await drawCharacterPortrait({
            name: childName,
            role: 'Star',
            traits,
            lookalike: answers.lookalike,
            photoBuffer,
            storySlug: order.story_slug || answers.storySlug,
          });
          const r2Key = await putR2(`bsa/orders/${order.id}/char_child_v${ch.version}.png`, out.pngBuffer, 'image/png');
          state.characters[0] = {
            ...ch,
            state: 'done',
            r2Key,
            visualPrompt: out.visualPrompt,
            hasPhoto: Boolean(photoBuffer),
            doneAt: new Date().toISOString(),
          };
        } catch (err) {
          console.error('[studio/preview] portrait failed:', err.message);
          state.characters[0] = { ...ch, state: 'failed', error: 'draw_failed' };
        }
        await persist();
      }

      if (state.characters[0].state !== 'done') {
        state.poster = { ...state.poster, state: 'failed', error: 'no_character' };
        await persist();
      } else {
        await drawPoster(order, state, persist, state.poster.version);
      }

      // If the visitor entered their email during the render wait, email their finished poster immediately
      if (state.poster.state === 'done' && state.poster.r2Key) {
        try {
          const latest = await getOrderById(order.id);
          if (latest?.email && !latest.answers_json?._posterEmailSentAt) {
            const resumeUrl = `/create?resume=${encodeURIComponent(latest.id)}&k=${encodeURIComponent(latest.client_token)}`;
            const sent = await sendPosterReadyEmail({
              to: latest.email,
              childName: latest.child_name || childName,
              title: state.poster.title,
              posterUrl: mediaUrl(state.poster.r2Key),
              resumeUrl,
            });
            if (sent?.ok) {
              await updateOrder(latest.id, {
                answers_json: {
                  ...(latest.answers_json || {}),
                  _posterEmailSentAt: new Date().toISOString(),
                },
              });
            }
          }
        } catch (err) {
          console.error('[studio/preview] poster ready email failed:', err.message);
        }
      }

      await logFunnelEvent({
        orderId: order.id,
        eventName: state.poster.state === 'done' ? 'character_preview' : 'preview_failed',
        stepId: 'preview',
        entryPage: order.entry_page,
        storySlug: order.story_slug,
        occasion: order.occasion,
        attribution,
        meta: {
          ms: Date.now() - t0,
          hasPhoto: Boolean(order.has_photo),
          ip: getClientIp(req),
        },
      });
    });

    return json({
      ok: true,
      state: 'drawing',
      characters: state.characters.map(withMedia),
      poster: state.poster,
    });
  }

  if (action === 'adjust') {
    const slot = body.slot || 'child';
    const adjustText = String(body.text || '').trim().slice(0, 400);
    if (!adjustText) return json({ ok: false, error: 'Tell us what you would like to change.' }, 400);
    const chars = [...(order.characters_json || [])];
    const idx = chars.findIndex((c) => c.slot === slot);
    if (idx < 0) return json({ ok: false, error: 'Character not found.' }, 404);
    const ch = chars[idx];
    if (ch.state === 'drawing' && !isStale(ch)) {
      return json({ ok: false, error: 'This portrait is still being illustrated.' }, 409);
    }
    if (ch.state !== 'done' || !ch.r2Key) {
      return json({ ok: false, error: 'This portrait is not ready to adjust yet.' }, 409);
    }
    if ((ch.editsLeft ?? FREE_EDITS) <= 0) {
      return json({ ok: false, error: 'You have used all 3 free portrait adjustments.' }, 409);
    }

    const startedAt = new Date().toISOString();
    const nextVersion = (ch.version || 1) + 1;
    chars[idx] = {
      ...ch,
      state: 'drawing',
      editsLeft: (ch.editsLeft ?? FREE_EDITS) - 1,
      startedAt,
      lastAdjust: adjustText,
    };
    const state = {
      characters: chars,
      poster: {
        ...(order.poster_json || {}),
        state: 'drawing',
        version: (order.poster_json?.version || 0) + 1,
        startedAt,
      },
    };
    await updateOrder(order.id, {
      characters_json: state.characters,
      poster_json: state.poster,
      adjustments_used: (order.adjustments_used || 0) + 1,
    });
    const persist = makeWriter(order.id, state);

    after(async () => {
      let adjusted = false;
      try {
        const current = (await getR2Buffer(ch.r2Key)).buffer;
        const original = order.has_photo ? await photoBufferFor(order, slot) : null;
        const out = await adjustCharacterPortrait({
          currentPngBuffer: current,
          originalPhotoBuffer: original,
          name: ch.name,
          adjustText,
        });
        const r2Key = await putR2(`bsa/orders/${order.id}/char_${slot}_v${nextVersion}.png`, out.pngBuffer, 'image/png');
        state.characters[idx] = {
          ...state.characters[idx],
          state: 'done',
          r2Key,
          version: nextVersion,
          doneAt: new Date().toISOString(),
        };
        adjusted = true;
      } catch (err) {
        console.error(`[studio/preview] adjust ${slot} failed:`, err.message);
        state.characters[idx] = {
          ...ch,
          state: 'done',
          editsLeft: ch.editsLeft ?? FREE_EDITS,
          adjustError: 'adjust_failed',
        };
      }
      if (!adjusted) {
        state.poster = order.poster_json || { state: 'failed' };
        await persist();
        return;
      }
      await persist();
      await drawPoster(order, state, persist, state.poster.version);
      await logFunnelEvent({
        orderId: order.id,
        eventName: 'character_adjusted',
        stepId: slot,
        entryPage: order.entry_page,
        storySlug: order.story_slug,
        occasion: order.occasion,
        attribution,
        meta: { text: adjustText.slice(0, 200) },
      });
    });

    return json({
      ok: true,
      state: 'drawing',
      characters: state.characters.map(withMedia),
      poster: state.poster,
    });
  }

  return json({ ok: false, error: 'Unknown action.' }, 400);
}
