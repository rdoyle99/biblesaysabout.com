// First-party funnel event logger for Bible Says About Storybook Studio & Club.
// Tracks: cta_click, studio_start, character_preview, poster_email_lead, checkout_open, paid_order, club_subscribe, fix_request.
import { logFunnelEvent, getOrderById } from '@/lib/studio/db';
import { isBotRequest, validateEmailAddress } from '@/lib/studio/bots';
import { sendOpsAlertEmail } from '@/lib/studio/emails';
import { json, isUuid } from '@/lib/studio/orders';

export const runtime = 'nodejs';

const NAME_RE = /^[a-z0-9_:.-]{2,60}$/i;

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    try {
      body = JSON.parse(await req.text());
    } catch {
      return json({ ok: false }, 400);
    }
  }
  const {
    orderId,
    visitorId,
    eventName,
    stepId,
    entryPage,
    storySlug,
    occasion,
    attribution,
    meta,
    fixMessage,
    email,
  } = body || {};

  if (!NAME_RE.test(String(eventName || ''))) return json({ ok: false, error: 'bad event' }, 400);
  const isBot = isBotRequest(req);
  const oid = isUuid(orderId) ? orderId : null;
  let safeMeta = meta && typeof meta === 'object' && !Array.isArray(meta) ? meta : {};
  if (JSON.stringify(safeMeta).length > 4000) {
    safeMeta = { truncated: true, keys: Object.keys(safeMeta).slice(0, 30) };
  }

  await logFunnelEvent({
    orderId: oid,
    visitorId: visitorId ? String(visitorId).slice(0, 80) : null,
    eventName: String(eventName),
    stepId: stepId ? String(stepId).slice(0, 60) : null,
    entryPage: entryPage ? String(entryPage).slice(0, 140) : null,
    storySlug: storySlug ? String(storySlug).slice(0, 40) : null,
    occasion: occasion ? String(occasion).slice(0, 40) : null,
    attribution: attribution && typeof attribution === 'object' ? attribution : {},
    isBot,
    meta: fixMessage ? { ...safeMeta, fixMessage: String(fixMessage).slice(0, 2000), email: email || null } : safeMeta,
  });

  if (eventName === 'fix_request' && fixMessage && !isBot) {
    const order = oid ? await getOrderById(oid).catch(() => null) : null;
    const v = email ? validateEmailAddress(email) : null;
    const replyTo = v?.valid ? v.email : order?.email || 'not given';
    await sendOpsAlertEmail({
      subject: `Fix request${order ? ` on ${order.order_number}` : ''}${order?.child_name ? ` (${order.child_name})` : ''}`,
      text: [
        'Customer portrait/offer fix request from Bible Says About Studio.',
        '',
        `Message: ${String(fixMessage).slice(0, 2000)}`,
        `Reply to: ${replyTo}`,
        `Order: ${order ? `${order.order_number} | ${order.id} | status ${order.status}` : 'none'}`,
        `Entry page: ${entryPage || order?.entry_page || 'unknown'}`,
      ].join('\n'),
    });
  }

  return json({ ok: true });
}
