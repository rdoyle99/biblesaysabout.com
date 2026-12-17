// First-party Pulse attribution: read the pulse_vid / pulse_ft cookies from a request.
// Never throws; returns {} when cookies are missing or malformed.
function readCookie(header, name) {
  const m = String(header || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return m ? m[1] : '';
}

export function pulseAttribution(req) {
  const out = {};
  try {
    const header = req?.headers?.get?.('cookie') || '';
    const vid = readCookie(header, 'pulse_vid');
    if (/^[a-z0-9]{16}$/.test(vid)) out.pulse_vid = vid;
    const raw = readCookie(header, 'pulse_ft');
    if (raw) {
      const ft = JSON.parse(decodeURIComponent(raw));
      if (ft && typeof ft.ref === 'string' && ft.ref) out.pulse_ref = ft.ref.slice(0, 200);
      if (ft && typeof ft.lp === 'string' && ft.lp) out.pulse_lp = ft.lp.slice(0, 200);
    }
  } catch {
    // malformed cookie: keep whatever was parsed so far
  }
  return out;
}

// Stripe form pairs for session metadata (and subscription_data.metadata when asked).
export function pulseStripePairs(req, { subscription = false } = {}) {
  const pairs = [];
  for (const [k, v] of Object.entries(pulseAttribution(req))) {
    pairs.push([`metadata[${k}]`, v]);
    if (subscription) pairs.push([`subscription_data[metadata][${k}]`, v]);
  }
  return pairs;
}
