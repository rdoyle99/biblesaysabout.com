// Lead capture endpoint for contextual conversion modals (reading plans, study sheets, verbatim Scripture songs).
// Saves to portfolio email_subscribers, logs modal_lead to bsa_events for /admin/funnel, and sends delivery email via Resend.
import { logFunnelEvent } from '@/lib/studio/db';
import { isBotRequest, validateEmailAddress } from '@/lib/studio/bots';
import { sendStudySheetEmail } from '@/lib/studio/emails';
import { json } from '@/lib/studio/orders';

export const runtime = 'nodejs';

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }

  if (isBotRequest(req)) {
    return json({ ok: true, ignored: true });
  }

  const v = validateEmailAddress(body?.email);
  if (!v.valid) {
    return json({ ok: false, error: v.error || 'Please enter a valid email address.' }, 400);
  }

  const entryPage = String(body?.entryPage || '/').slice(0, 140);
  const source = String(body?.source || 'bsa_modal').slice(0, 80);
  const resourceLabel = String(body?.resourceLabel || 'Bible Study Sheet').slice(0, 120);
  const planSummary = String(body?.planSummary || '').slice(0, 1600);
  const visitorId = body?.visitorId ? String(body.visitorId).slice(0, 80) : null;
  const storySlug = body?.storySlug ? String(body.storySlug).slice(0, 40) : null;
  const attribution = body?.attribution && typeof body.attribution === 'object' ? body.attribution : {};

  // 1. Save to portfolio email_subscribers (non-fatal if env missing in local dev)
  const sbUrl = process.env.SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_KEY;
  if (sbUrl && sbKey) {
    try {
      await fetch(`${sbUrl.replace(/\/$/, '')}/rest/v1/email_subscribers?on_conflict=email`, {
        method: 'POST',
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          email: v.email,
          source: `biblesays:${source}`,
        }),
      });
    } catch (err) {
      console.error('[studio/lead] email_subscribers insert failed:', err.message);
    }
  }

  // 2. Log modal_lead to bsa_events so /admin/funnel reflects every modal capture live
  await logFunnelEvent({
    visitorId,
    eventName: 'modal_lead',
    stepId: source,
    entryPage,
    storySlug,
    attribution,
    isBot: false,
    meta: {
      source,
      resourceLabel,
      hasPlanSummary: Boolean(planSummary),
    },
  });

  // 3. Deliver the saved study sheet / reading plan & verbatim Scripture song links via Resend
  let emailSent = false;
  try {
    const sent = await sendStudySheetEmail({
      to: v.email,
      resourceLabel,
      pageUrl: entryPage,
      planSummary,
    });
    emailSent = Boolean(sent?.ok);
  } catch (err) {
    console.error('[studio/lead] sendStudySheetEmail failed:', err.message);
  }

  return json({
    ok: true,
    email: v.email,
    emailSuggestion: v.suggestion || null,
    emailSent,
  });
}
