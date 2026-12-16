// Funnel, Fulfillment Queue & Meta Ad War Room API (/api/studio/admin) for Bible Says About Storybook Studio & Club.
import { sbFetch } from '@/lib/studio/db';
import { mediaUrl } from '@/lib/studio/r2';
import { json, tokensMatch } from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const GROUPS = {
  page: 'entry_page',
  story: 'story_slug',
  occasion: 'occasion',
  ad: 'ad_id',
};

function authed(req) {
  const want = process.env.ADMIN_TOKEN;
  if (!want) return false;
  const got = req.headers.get('x-admin-token') || new URL(req.url).searchParams.get('token');
  return tokensMatch(got, want);
}

async function fetchAll(path, cap = 30000) {
  const out = [];
  for (let offset = 0; offset < cap; offset += 1000) {
    const rows = await sbFetch(`${path}&limit=1000&offset=${offset}`);
    out.push(...(rows || []));
    if (!rows || rows.length < 1000) break;
  }
  return out;
}

function verdictFor(m) {
  if (m.paidOrders >= 2 && m.purchaseCpaCents !== null && m.purchaseCpaCents <= 4500) return 'SCALE_WINNER';
  if (m.spendCents >= 25000 && m.paidOrders === 0) return 'KILL_NO_SALE_250';
  if (m.spendCents >= 2000 && (m.posterLeads === 0 || (m.leadCpaCents !== null && m.leadCpaCents > 400))) {
    return 'KILL_NO_LEADS';
  }
  if (m.impressions >= 1000 && m.ctrPct !== null && m.ctrPct < 1) return 'KILL_LOW_CTR';
  if (m.spendCents === 0 && (m.paidOrders >= 1 || (m.posterLeads >= 5 && m.checkoutOpens >= 1))) {
    return 'READY_FOR_ADS';
  }
  return 'OBSERVING';
}

const blank = (key) => ({
  key,
  visitors: 0,
  modalViews: 0,
  modalTaps: 0,
  modalLeads: 0,
  ctaClicks: 0,
  studioStarts: 0,
  photoUploads: 0,
  characterPreviews: 0,
  posterLeads: 0,
  checkoutOpens: 0,
  paidOrders: 0,
  clubSubscribes: 0,
  movieRevenueCents: 0,
  clubCashCents: 0,
  clubMrrCents: 0,
  spendCents: 0,
  impressions: 0,
  linkClicks: 0,
  _visitors: new Set(),
});

export async function GET(req) {
  if (!authed(req)) return json({ ok: false, error: 'unauthorized' }, 401);
  const sp = new URL(req.url).searchParams;
  const hours = [3, 6, 24, 48, 168, 720].includes(Number(sp.get('hours'))) ? Number(sp.get('hours')) : 24;
  const group = GROUPS[sp.get('group')] ? sp.get('group') : 'page';
  const col = GROUPS[group];
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();

  try {
    const [events, orders, clubs, spend, activeQueue, recentPreviewsRaw] = await Promise.all([
      fetchAll(
        `bsa_events?created_at=gte.${since}&is_bot=eq.false&select=visitor_id,event_name,entry_page,story_slug,occasion,ad_id,utm_content,order_id&order=id.asc`
      ),
      fetchAll(
        `bsa_orders?paid_at=gte.${since}&is_bot=eq.false&select=id,order_number,client_token,gift_token,status,child_name,tier_id,amount_cents,email,entry_page,story_slug,occasion,has_photo,poster_json,deliverables_json,render_state,attribution_json,paid_at,delivered_at&order=paid_at.desc`
      ),
      fetchAll(
        `bsa_club_subscriptions?created_at=gte.${since}&select=id,email,plan_id,status,source,entry_page,amount_cents,created_at&order=created_at.desc`
      ),
      fetchAll(
        `bsa_ad_spend?window_end=gte.${since}&select=ad_id,ad_name,spend_cents,impressions,link_clicks&order=window_start.asc`
      ),
      sbFetch(
        'bsa_orders?paid_at=not.is.null&is_bot=eq.false&select=id,status,render_state&order=paid_at.desc&limit=200'
      ).catch(() => []),
      sbFetch(
        `bsa_orders?created_at=gte.${since}&is_bot=eq.false&poster_json=not.is.null&select=id,order_number,status,child_name,story_slug,occasion,has_photo,entry_page,email,poster_json,characters_json,amount_cents,tier_id,created_at&order=created_at.desc&limit=24`
      ).catch(() => []),
    ]);

    const rows = new Map();
    const row = (k) => {
      const key = k || (group === 'page' ? '/create (direct)' : '(unattributed)');
      if (!rows.has(key)) rows.set(key, blank(key));
      return rows.get(key);
    };

    for (const e of events) {
      const k = group === 'ad' ? e.ad_id || e.utm_content || 'organic' : e[col];
      const r = row(k);
      if (e.visitor_id) r._visitors.add(e.visitor_id);
      switch (e.event_name) {
        case 'modal_shown':
          r.modalViews += 1;
          break;
        case 'modal_interact':
          r.modalTaps += 1;
          break;
        case 'modal_lead':
          r.modalLeads += 1;
          break;
        case 'cta_click':
          r.ctaClicks += 1;
          break;
        case 'studio_start':
          r.studioStarts += 1;
          break;
        case 'photo_uploaded':
          r.photoUploads += 1;
          break;
        case 'character_preview':
        case 'song_preview':
          r.characterPreviews += 1;
          break;
        case 'poster_email_lead':
          r.posterLeads += 1;
          break;
        case 'checkout_open':
          r.checkoutOpens += 1;
          break;
        default:
      }
    }

    for (const o of orders) {
      const a = o.attribution_json || {};
      const k =
        group === 'ad'
          ? a.ad_id || a.utm_content || 'organic'
          : group === 'page'
            ? o.entry_page || a.entry_page
            : group === 'story'
              ? o.story_slug
              : o.occasion;
      const r = row(k);
      r.paidOrders += 1;
      r.movieRevenueCents += o.amount_cents || 0;
    }

    for (const c of clubs) {
      const k = group === 'page' ? c.entry_page || '/club' : group === 'ad' ? 'organic' : c.source || 'club';
      const r = row(k);
      r.clubSubscribes += 1;
      r.clubCashCents += c.amount_cents || 0;
      const mrr =
        c.plan_id === 'trial_annual'
          ? Math.round(3900 / 12)
          : c.plan_id === 'annual'
            ? Math.round((c.amount_cents || 3900) / 12)
            : c.amount_cents || 999;
      r.clubMrrCents += mrr;
    }

    const adNames = {};
    for (const s of spend) {
      const key = group === 'ad' ? s.ad_id || s.ad_name : '(paid social)';
      const r = row(key);
      r.spendCents += s.spend_cents || 0;
      r.impressions += s.impressions || 0;
      r.linkClicks += s.link_clicks || 0;
      if (s.ad_id && s.ad_name) adNames[s.ad_id] = s.ad_name;
    }

    const breakdown = [...rows.values()]
      .map((r) => {
        const { _visitors, ...m } = r;
        m.visitors = _visitors.size;
        m.name = group === 'ad' ? adNames[m.key] || null : null;
        m.totalCashCents = m.movieRevenueCents + m.clubCashCents;
        m.totalLeads = m.posterLeads + m.modalLeads;
        m.modalTapPct = m.modalViews ? Math.round((m.modalTaps / m.modalViews) * 1000) / 10 : null;
        m.modalLeadPct = m.modalViews ? Math.round((m.modalLeads / m.modalViews) * 1000) / 10 : null;
        m.leadToSalePct = m.posterLeads ? Math.round((m.paidOrders / m.posterLeads) * 1000) / 10 : null;
        m.startToPreviewPct = m.studioStarts
          ? Math.round((m.characterPreviews / m.studioStarts) * 1000) / 10
          : null;
        m.ctrPct = m.impressions ? Math.round((m.linkClicks / m.impressions) * 10000) / 100 : null;
        m.leadCpaCents = m.spendCents && m.posterLeads ? Math.round(m.spendCents / m.posterLeads) : null;
        m.purchaseCpaCents = m.spendCents && m.paidOrders ? Math.round(m.spendCents / m.paidOrders) : null;
        m.roas = m.spendCents ? Math.round((m.totalCashCents / m.spendCents) * 100) / 100 : null;
        m.verdict = verdictFor(m);
        return m;
      })
      .sort(
        (a, b) =>
          b.spendCents - a.spendCents ||
          b.totalCashCents - a.totalCashCents ||
          b.totalLeads - a.totalLeads ||
          b.modalTaps - a.modalTaps ||
          b.ctaClicks - a.ctaClicks ||
          b.studioStarts - a.studioStarts
      );

    const totals = breakdown.reduce(
      (t, m) => {
        for (const k of [
          'visitors',
          'modalViews',
          'modalTaps',
          'modalLeads',
          'ctaClicks',
          'studioStarts',
          'photoUploads',
          'characterPreviews',
          'posterLeads',
          'checkoutOpens',
          'paidOrders',
          'clubSubscribes',
          'movieRevenueCents',
          'clubCashCents',
          'clubMrrCents',
          'spendCents',
          'impressions',
          'linkClicks',
        ]) {
          t[k] += m[k];
        }
        return t;
      },
      {
        visitors: 0,
        modalViews: 0,
        modalTaps: 0,
        modalLeads: 0,
        ctaClicks: 0,
        studioStarts: 0,
        photoUploads: 0,
        characterPreviews: 0,
        posterLeads: 0,
        checkoutOpens: 0,
        paidOrders: 0,
        clubSubscribes: 0,
        movieRevenueCents: 0,
        clubCashCents: 0,
        clubMrrCents: 0,
        spendCents: 0,
        impressions: 0,
        linkClicks: 0,
      }
    );
    totals.totalCashCents = totals.movieRevenueCents + totals.clubCashCents;
    totals.totalLeads = totals.posterLeads + totals.modalLeads;
    totals.modalTapPct = totals.modalViews
      ? Math.round((totals.modalTaps / totals.modalViews) * 1000) / 10
      : null;
    totals.modalLeadPct = totals.modalViews
      ? Math.round((totals.modalLeads / totals.modalViews) * 1000) / 10
      : null;
    totals.startToPreviewPct = totals.studioStarts
      ? Math.round((totals.characterPreviews / totals.studioStarts) * 1000) / 10
      : null;
    totals.leadToSalePct = totals.posterLeads
      ? Math.round((totals.paidOrders / totals.posterLeads) * 1000) / 10
      : null;
    totals.leadCpaCents = totals.spendCents && totals.posterLeads
      ? Math.round(totals.spendCents / totals.posterLeads)
      : null;
    totals.purchaseCpaCents = totals.spendCents && totals.paidOrders
      ? Math.round(totals.spendCents / totals.paidOrders)
      : null;
    totals.roas = totals.spendCents
      ? Math.round((totals.totalCashCents / totals.spendCents) * 100) / 100
      : null;
    totals.photoShareOfOrdersPct = orders.length
      ? Math.round((orders.filter((o) => o.has_photo).length / orders.length) * 100)
      : null;
    totals.accountGate =
      totals.spendCents >= 25000 && totals.paidOrders === 0 ? 'PAUSE_ALL_DIAGNOSE_FUNNEL' : null;

    const queueHealth = {
      scriptReview: 0,
      queuedOrRendering: 0,
      delivered: 0,
      quarantined: 0,
    };
    for (const q of activeQueue || []) {
      if (q.render_state?.quarantined) queueHealth.quarantined += 1;
      else if (q.status === 'delivered') queueHealth.delivered += 1;
      else if (q.status === 'queued_for_render' || q.status === 'rendering') queueHealth.queuedOrRendering += 1;
      else if (q.status === 'script_review' || q.status === 'paid') queueHealth.scriptReview += 1;
    }

    const recentPreviews = (recentPreviewsRaw || [])
      .filter((p) => p.poster_json?.r2Key)
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        orderNumber: p.order_number,
        status: p.status,
        childName: p.child_name || 'Child',
        storySlug: p.story_slug || 'nativity',
        occasion: p.occasion || 'christmas',
        hasPhoto: Boolean(p.has_photo),
        entryPage: p.entry_page || '/create',
        email: p.email || null,
        posterUrl: mediaUrl(p.poster_json.r2Key),
        portraitUrl: p.characters_json?.[0]?.r2Key ? mediaUrl(p.characters_json[0].r2Key) : null,
        createdAt: p.created_at,
      }));

    const recentOrders = orders.slice(0, 20).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      quarantined: Boolean(o.render_state?.quarantined),
      childName: o.child_name || 'Child',
      storySlug: o.story_slug || 'nativity',
      occasion: o.occasion || 'christmas',
      tierId: o.tier_id || 'heirloom',
      amountCents: o.amount_cents || 0,
      email: o.email || null,
      entryPage: o.entry_page || '/create',
      hasPhoto: Boolean(o.has_photo),
      posterUrl: o.poster_json?.r2Key ? mediaUrl(o.poster_json.r2Key) : null,
      watchUrl: o.gift_token ? `/watch/${o.gift_token}` : null,
      orderUrl: o.client_token ? `/order?o=${o.id}&k=${o.client_token}` : null,
      paidAt: o.paid_at,
      deliveredAt: o.delivered_at,
    }));

    return json({
      ok: true,
      hours,
      group,
      since,
      generatedAt: new Date().toISOString(),
      totals,
      queueHealth,
      breakdown,
      recentOrders,
      recentPreviews,
      recentClubs: clubs.slice(0, 15),
    });
  } catch (err) {
    console.error('[studio/admin] failed:', err.message);
    return json({ ok: false, error: err.message.slice(0, 200) }, 500);
  }
}

export async function POST(req) {
  if (!authed(req)) return json({ ok: false, error: 'unauthorized' }, 401);
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON.' }, 400);
  }
  const list = Array.isArray(body?.snapshots) ? body.snapshots : body?.adId ? [body] : [];
  if (!list.length) return json({ ok: false, error: 'No snapshots.' }, 400);
  let saved = 0;
  const errors = [];
  for (const s of list.slice(0, 500)) {
    const adId = String(s.adId || s.ad_id || '').trim();
    const ws = s.windowStart || s.window_start;
    const we = s.windowEnd || s.window_end;
    if (!adId || !ws || Number.isNaN(Date.parse(ws))) {
      errors.push({ adId, error: 'adId and windowStart required' });
      continue;
    }
    const wsIso = new Date(ws).toISOString();
    try {
      await sbFetch(`bsa_ad_spend?ad_id=eq.${encodeURIComponent(adId)}&window_start=eq.${encodeURIComponent(wsIso)}`, {
        method: 'DELETE',
      });
      await sbFetch('bsa_ad_spend', {
        method: 'POST',
        body: {
          ad_id: adId,
          ad_name: s.adName || s.ad_name || null,
          adset_name: s.adsetName || s.adset_name || null,
          campaign_name: s.campaignName || s.campaign_name || null,
          window_start: wsIso,
          window_end: we && !Number.isNaN(Date.parse(we)) ? new Date(we).toISOString() : null,
          spend_cents: Math.round(Number(s.spendCents ?? s.spend_cents ?? 0)) || 0,
          impressions: Math.round(Number(s.impressions || 0)) || 0,
          link_clicks: Math.round(Number(s.linkClicks ?? s.link_clicks ?? 0)) || 0,
          meta_leads: Math.round(Number(s.metaLeads ?? s.meta_leads ?? 0)) || 0,
          meta_purchases: Math.round(Number(s.metaPurchases ?? s.meta_purchases ?? 0)) || 0,
          raw_json: s.raw || s.raw_json || null,
        },
        prefer: 'return=minimal',
      });
      saved += 1;
    } catch (err) {
      errors.push({ adId, error: err.message.slice(0, 160) });
    }
  }
  return json({ ok: errors.length === 0, saved, errors });
}
