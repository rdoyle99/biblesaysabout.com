// Zero-dependency Supabase PostgREST client for bsa_ studio & club tables.
// Uses STUDIO_SUPABASE_URL / STUDIO_SUPABASE_SERVICE_KEY so /api/subscribe keeps its portfolio DB undisturbed.
import { randomBytes } from 'node:crypto';

function sbConfig() {
  const url = (process.env.STUDIO_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.STUDIO_SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_KEY || '';
  if (!url || !key) throw new Error('Missing STUDIO_SUPABASE_URL or STUDIO_SUPABASE_SERVICE_KEY');
  return { url, key };
}

export async function sbFetch(path, { method = 'GET', body, headers = {}, prefer } = {}) {
  const { url, key } = sbConfig();
  const h = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...headers,
  };
  if (prefer) h.Prefer = prefer;
  const res = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase ${method} ${path} -> ${res.status}: ${errText.slice(0, 260)}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export function mintOrderNumber() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = randomBytes(6);
  let code = 'BSA-';
  for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
  return code;
}

export function mintToken(bytes = 18) {
  return randomBytes(bytes).toString('base64url');
}

export async function getOrderById(id) {
  if (!id) return null;
  const rows = await sbFetch(`bsa_orders?id=eq.${encodeURIComponent(id)}&limit=1`);
  return rows?.[0] || null;
}

export async function getOrderByGiftToken(giftToken) {
  if (!giftToken) return null;
  const rows = await sbFetch(`bsa_orders?gift_token=eq.${encodeURIComponent(giftToken)}&limit=1`);
  return rows?.[0] || null;
}

export async function getOrderByStripeSession(sessionId) {
  if (!sessionId) return null;
  const rows = await sbFetch(`bsa_orders?stripe_session_id=eq.${encodeURIComponent(sessionId)}&limit=1`);
  return rows?.[0] || null;
}

export async function updateOrder(id, patch) {
  const rows = await sbFetch(`bsa_orders?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { ...patch, updated_at: new Date().toISOString() },
    prefer: 'return=representation',
  });
  return rows?.[0] || null;
}

export async function getClubByToken(memberToken) {
  if (!memberToken) return null;
  const rows = await sbFetch(`bsa_club_subscriptions?member_token=eq.${encodeURIComponent(memberToken)}&limit=1`);
  return rows?.[0] || null;
}

export async function getClubBySession(sessionId) {
  if (!sessionId) return null;
  const rows = await sbFetch(`bsa_club_subscriptions?stripe_session_id=eq.${encodeURIComponent(sessionId)}&limit=1`);
  return rows?.[0] || null;
}

export async function logFunnelEvent({
  orderId = null,
  visitorId = null,
  eventName,
  stepId = null,
  entryPage = null,
  storySlug = null,
  occasion = null,
  attribution = {},
  isBot = false,
  meta = {},
}) {
  if (isBot) return;
  try {
    await sbFetch('bsa_events', {
      method: 'POST',
      body: {
        order_id: orderId || null,
        visitor_id: visitorId || attribution.visitor_id || null,
        event_name: eventName,
        step_id: stepId || null,
        entry_page: entryPage || attribution.entry_page || null,
        story_slug: storySlug || attribution.story || null,
        occasion: occasion || attribution.occ || attribution.occasion || null,
        ad_id: attribution.ad_id || null,
        utm_campaign: attribution.utm_campaign || null,
        utm_adset: attribution.utm_adset || attribution.utm_term || null,
        utm_content: attribution.utm_content || null,
        is_bot: false,
        meta_json: meta || {},
      },
      prefer: 'return=minimal',
    });
  } catch (err) {
    console.error('[bsa_events] log failed:', err.message);
  }
}
