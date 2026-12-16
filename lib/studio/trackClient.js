'use client';

// Unified browser funnel tracker firing to:
// 1) First-party /api/studio/event (Supabase bsa_events)
// 2) DataFast custom goals (window.datafast)
// 3) UserProof custom goal events (window.userproof / CustomEvent) & SimpleAnalytics (window.sa_event)
//
// Core tracked goals:
// studio_start, character_preview, poster_email_lead, checkout_open, paid_order, club_subscribe, cta_click

const VISITOR_KEY = 'bsa_visitor_id';
const ATTR_KEY = 'bsa_attribution';
const CLIENT_BOT_RE =
  /bot\b|crawl|spider|headless|lighthouse|pagespeed|phantom|puppeteer|playwright|selenium|slurp|bingpreview|facebookexternalhit|meta-externalagent/i;

export function isLikelyBotClient() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
  try {
    if (navigator.webdriver) return true;
    if (document.visibilityState === 'prerender') return true;
    const ua = navigator.userAgent || '';
    if (!ua || CLIENT_BOT_RE.test(ua)) return true;
    if (!navigator.languages || navigator.languages.length === 0) return true;
    if (window.innerWidth === 0 && window.innerHeight === 0) return true;
    const chromeMatch = ua.match(/Chrome\/(\d+)\./);
    if (chromeMatch && Number(chromeMatch[1]) < 110 && !/CriOS|Android/i.test(ua)) return true;
  } catch {}
  return false;
}

export function getVisitorId() {
  if (typeof window === 'undefined') return null;
  try {
    let v = window.localStorage.getItem(VISITOR_KEY);
    if (!v) {
      v = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(VISITOR_KEY, v);
    }
    return v;
  } catch {
    return null;
  }
}

export function captureAttribution(overrides = {}) {
  if (typeof window === 'undefined') return overrides;
  try {
    const prev = JSON.parse(window.sessionStorage.getItem(ATTR_KEY) || '{}');
    const sp = new URLSearchParams(window.location.search);
    const next = { ...prev };
    for (const k of [
      'ad_id',
      'adset_id',
      'campaign_id',
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_adset',
      'utm_term',
      'utm_content',
      'story',
      'occ',
      'from',
      'verse',
      'fbclid',
    ]) {
      const val = sp.get(k);
      if (val && !next[k]) next[k] = val.slice(0, 200);
    }
    if (sp.get('from') && !next.entry_page) next.entry_page = sp.get('from').slice(0, 140);
    if (sp.get('verse') && !next.verse_ref) next.verse_ref = sp.get('verse').slice(0, 80);
    if (!next.entry_page) next.entry_page = overrides.entry_page || window.location.pathname;
    if (!next.referrer && document.referrer) next.referrer = document.referrer.slice(0, 240);
    next.visitor_id = getVisitorId();
    const merged = { ...next, ...overrides };
    window.sessionStorage.setItem(ATTR_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return overrides;
  }
}

export function trackStudioGoal(eventName, payload = {}) {
  if (typeof window === 'undefined') return;
  if (isLikelyBotClient()) return;
  const visitorId = getVisitorId();
  const attribution = captureAttribution(
    payload.entryPage ? { entry_page: payload.entryPage } : {}
  );
  const cleanMeta = {};
  for (const [k, v] of Object.entries(payload.meta || {})) {
    if (v !== undefined && v !== null) cleanMeta[k] = String(v).slice(0, 120);
  }
  if (payload.storySlug) cleanMeta.story = String(payload.storySlug);
  if (payload.entryPage || attribution.entry_page) {
    cleanMeta.entry_page = String(payload.entryPage || attribution.entry_page);
  }

  // 1. DataFast goal
  try {
    if (typeof window.datafast === 'function') {
      window.datafast(eventName, cleanMeta);
    }
  } catch {}

  // 2. UserProof & SimpleAnalytics goals
  try {
    if (window.userproof && typeof window.userproof.track === 'function') {
      window.userproof.track(eventName, cleanMeta);
    } else if (window.UserProof && typeof window.UserProof.track === 'function') {
      window.UserProof.track(eventName, cleanMeta);
    }
    window.dispatchEvent(new CustomEvent('userproof:goal', { detail: { goal: eventName, ...cleanMeta } }));
  } catch {}
  try {
    if (typeof window.sa_event === 'function') {
      window.sa_event(eventName, cleanMeta);
    }
  } catch {}

  // 3. First-party Supabase bsa_events
  if (!payload.skipServer) {
    const body = JSON.stringify({
      orderId: payload.orderId || null,
      visitorId,
      eventName,
      stepId: payload.stepId || null,
      entryPage: payload.entryPage || attribution.entry_page || window.location.pathname,
      storySlug: payload.storySlug || attribution.story || null,
      occasion: payload.occasion || attribution.occ || null,
      attribution,
      meta: payload.meta || {},
    });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/studio/event', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/api/studio/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {}
  }
}
