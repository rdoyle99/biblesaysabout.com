// Funnel & Meta Ad War Room API (/api/studio/admin) for Bible Says About Storybook Studio & Club.
// Groups conversion funnel by:
// - page (organic biblesaysabout.com entry page, e.g. /bible-reading-plan, /words/peace, /how-tall-was-goliath)
// - story (nativity, noah, david, daniel)
// - occasion (christmas, baptism, birthday, sunday_school, easter)
// - ad (Meta Christmas Grandparent Gift ad_id / utm_content with KILL / HOLD / SCALE verdicts)
import { sbFetch } from '@/lib/studio/db';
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
  if (m.spendCents === 0 && m.posterLeads >= 5 && m.paidOrders >= 1) return 'ORGANIC_READY_FOR_ADS';
  return 'OBSERVING';
}

const blank = (key) => ({
  key,
  visitors: 0,
  ctaClicks: 0,
  studioStarts: 0,
  photoUploads: 0,
  characterPreviews: 0,
  posterLeads: 0,
  checkoutOpens: 0,
  paidOrders: 0,
  clubSubscribes: 0,
  movieRevenueCents: 0,
  clubMrrCents: 0,
  spendCents: 0,
  impressions: 0,
  linkClicks: 0,
  _visitors: new Set(),
});

export async function GET(req) {
  if (!authed(req)) return json({ ok: false, error: 'unauthorized' }, 401);
  const sp = new URL(req.url).searchParams;
  const hours = [6, 24, 48, 168, 720].includes(Number(sp.get('hours'))) ? Number(sp.get('hours')) : 48;
  const group = GROUPS[sp.get('group')] ? sp.get('group') : 'page';
  const col = GROUPS[group];
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();

  try {
    const [events, orders, clubs, spend] = await Promise.all([
      fetchAll(
        `bsa_events?created_at=gte.${since}&is_bot=eq.false&select=visitor_id,event_name,entry_page,story_slug,occasion,ad_id,utm_content,order_id&order=id.asc`
      ),
      fetchAll(
        `bsa_orders?paid_at=gte.${since}&is_bot=eq.false&select=id,order_number,child_name,tier_id,amount_cents,entry_page,story_slug,occasion,has_photo,attribution_json,paid_at&order=paid_at.desc`
      ),
      fetchAll(
        `bsa_club_subscriptions?created_at=gte.${since}&select=id,email,plan_id,status,source,entry_page,amount_cents,created_at&order=created_at.desc`
      ),
      fetchAll(
        `bsa_ad_spend?window_end=gte.${since}&select=ad_id,ad_name,spend_cents,impressions,link_clicks&order=window_start.asc`
      ),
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
      const mrr = c.plan_id === 'annual' ? Math.round((c.amount_cents || 3900) / 12) : c.amount_cents || 999;
      r.clubMrrCents += mrr;
    }

    for (const s of spend) {
      const key = group === 'ad' ? s.ad_id || s.ad_name : '(paid social)';
      const r = row(key);
      r.spendCents += s.spend_cents || 0;
      r.impressions += s.impressions || 0;
      r.linkClicks += s.link_clicks || 0;
    }

    const breakdown = [...rows.values()]
      .map((r) => {
        const { _visitors, ...m } = r;
        m.visitors = _visitors.size;
        m.leadToSalePct = m.posterLeads ? Math.round((m.paidOrders / m.posterLeads) * 1000) / 10 : null;
        m.startToPreviewPct = m.studioStarts
          ? Math.round((m.characterPreviews / m.studioStarts) * 1000) / 10
          : null;
        m.leadCpaCents = m.spendCents && m.posterLeads ? Math.round(m.spendCents / m.posterLeads) : null;
        m.purchaseCpaCents = m.spendCents && m.paidOrders ? Math.round(m.spendCents / m.paidOrders) : null;
        m.roas = m.spendCents ? Math.round((m.movieRevenueCents / m.spendCents) * 100) / 100 : null;
        m.verdict = verdictFor(m);
        return m;
      })
      .sort(
        (a, b) =>
          b.movieRevenueCents + b.clubMrrCents * 12 - (a.movieRevenueCents + a.clubMrrCents * 12) ||
          b.studioStarts - a.studioStarts ||
          b.ctaClicks - a.ctaClicks
      );

    const totals = breakdown.reduce(
      (t, m) => {
        for (const k of [
          'visitors',
          'ctaClicks',
          'studioStarts',
          'photoUploads',
          'characterPreviews',
          'posterLeads',
          'checkoutOpens',
          'paidOrders',
          'clubSubscribes',
          'movieRevenueCents',
          'clubMrrCents',
          'spendCents',
        ]) {
          t[k] += m[k];
        }
        return t;
      },
      {
        visitors: 0,
        ctaClicks: 0,
        studioStarts: 0,
        photoUploads: 0,
        characterPreviews: 0,
        posterLeads: 0,
        checkoutOpens: 0,
        paidOrders: 0,
        clubSubscribes: 0,
        movieRevenueCents: 0,
        clubMrrCents: 0,
        spendCents: 0,
      }
    );
    totals.leadToSalePct = totals.posterLeads
      ? Math.round((totals.paidOrders / totals.posterLeads) * 1000) / 10
      : null;
    totals.photoShareOfOrdersPct = orders.length
      ? Math.round((orders.filter((o) => o.has_photo).length / orders.length) * 100)
      : null;

    return json({
      ok: true,
      hours,
      group,
      since,
      generatedAt: new Date().toISOString(),
      totals,
      breakdown,
      recentOrders: orders.slice(0, 15),
      recentClubs: clubs.slice(0, 15),
    });
  } catch (err) {
    console.error('[studio/admin] failed:', err.message);
    return json({ ok: false, error: err.message.slice(0, 200) }, 500);
  }
}
