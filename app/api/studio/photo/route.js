// Photo upload to R2 + auto child portrait trait recognition (gpt-4.1-mini).
import { putR2, mediaUrl } from '@/lib/studio/r2';
import { getOrderById, updateOrder, logFunnelEvent } from '@/lib/studio/db';
import { isBotRequest } from '@/lib/studio/bots';
import { recognizeChildFromImage } from '@/lib/studio/ai';
import { json, loadOrderWithToken, PAID_STATUSES } from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const maxDuration = 120;

const SLOTS = ['child', 'costar'];
const MAX_BYTES = 4.4 * 1024 * 1024;

function sniff(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57) return 'image/webp';
  if (buf.slice(4, 12).toString('latin1').includes('ftyphei')) return 'image/heic';
  return null;
}

export async function POST(req) {
  const sp = new URL(req.url).searchParams;
  const orderId = sp.get('order');
  const token = sp.get('token');
  const slot = sp.get('slot') || 'child';
  if (!SLOTS.includes(slot)) return json({ ok: false, error: 'Unknown photo slot.' }, 400);

  const r = await loadOrderWithToken(orderId, token);
  if (r.error) return r.error;
  if (PAID_STATUSES.includes(r.order.status)) {
    return json({ ok: false, error: 'This order is already in production.' }, 409);
  }

  let buf;
  try {
    const ct = req.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const fd = await req.formData();
      const file = fd.get('file');
      if (!file || typeof file === 'string') return json({ ok: false, error: 'No photo received.' }, 400);
      buf = Buffer.from(await file.arrayBuffer());
    } else {
      buf = Buffer.from(await req.arrayBuffer());
    }
  } catch {
    return json({ ok: false, error: 'We could not read that photo. Please try another one.' }, 400);
  }
  if (!buf?.length) return json({ ok: false, error: 'No photo received.' }, 400);
  if (buf.length > MAX_BYTES) {
    return json({ ok: false, error: 'That photo is over 4 MB. Please choose a smaller photo or use our 3-tap Lookalike Builder.' }, 413);
  }
  const mime = sniff(buf);
  if (!mime) return json({ ok: false, error: 'Please upload a JPG, PNG, or WebP photo.' }, 415);
  if (mime === 'image/heic') {
    return json({ ok: false, error: 'Please choose a JPG or PNG photo, or use the 3-tap Lookalike Builder below.' }, 415);
  }

  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const r2Key = `bsa/orders/${r.order.id}/photo_${slot}_${Date.now()}.${ext}`;
  try {
    await putR2(r2Key, buf, mime);
  } catch (err) {
    console.error('[studio/photo] R2 put failed:', err.message);
    return json({ ok: false, error: 'Upload failed. Please try again.' }, 502);
  }

  const isBot = isBotRequest(req);
  let childInfo = null;
  if (!isBot) {
    try {
      childInfo = await recognizeChildFromImage(buf, mime);
    } catch (err) {
      console.error('[studio/photo] vision failed:', err.message);
    }
  }

  const fresh = (await getOrderById(r.order.id)) || r.order;
  const photos = { ...(fresh.photos_json || {}) };
  photos[slot] = {
    r2Key,
    hasPhoto: true,
    contentType: mime,
    uploadedAt: new Date().toISOString(),
    ...(childInfo ? { childInfo } : {}),
  };

  const patch = { photos_json: photos };
  if (slot === 'child') {
    patch.has_photo = true;
    if (childInfo?.traits) {
      patch.child_traits = childInfo.traits;
      patch.child_gender = childInfo.genderGuess || fresh.child_gender;
      patch.child_age = childInfo.ageGroup || fresh.child_age;
      patch.answers_json = {
        ...(fresh.answers_json || {}),
        hasPhoto: true,
        childTraits: childInfo.traits,
        ...(childInfo.genderGuess ? { childGender: childInfo.genderGuess } : {}),
        ...(childInfo.ageGroup ? { childAge: childInfo.ageGroup } : {}),
      };
    }
  }
  await updateOrder(fresh.id, patch);

  if (!isBot) {
    await logFunnelEvent({
      orderId: fresh.id,
      eventName: 'photo_uploaded',
      stepId: slot,
      entryPage: fresh.entry_page,
      storySlug: fresh.story_slug,
      occasion: fresh.occasion,
      attribution: fresh.attribution_json || {},
      meta: { recognized: Boolean(childInfo) },
    });
  }

  return json({ ok: true, slot, r2Key, url: mediaUrl(r2Key), childInfo });
}
