'use client';

import { useCallback, useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { RefreshCw, ExternalLink, Film, Music, Sparkles } from 'lucide-react';

const TOKEN_KEY = 'bsa_admin_token';
const HOURS = [
  [3, '3h'],
  [6, '6h'],
  [24, '24h'],
  [48, '48h'],
  [168, '7d'],
  [720, '30d'],
];
const GROUPS = [
  ['page', 'By SEO Page'],
  ['story', 'By Story'],
  ['occasion', 'By Occasion'],
  ['ad', 'By Ad'],
];

const VERDICT_BADGE = {
  SCALE_WINNER: {
    label: 'SCALE WINNER',
    cls: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
  },
  READY_FOR_ADS: {
    label: 'READY FOR ADS',
    cls: 'bg-emerald-50 text-[#14533C] border border-emerald-200',
  },
  OBSERVING: {
    label: 'HOLD / OBSERVING',
    cls: 'bg-[#F2ECE1] text-[#2B3A55] border border-[#E4DDD0]',
  },
  KILL_NO_LEADS: {
    label: 'KILL AT $20',
    cls: 'bg-red-100 text-red-900 border border-red-300',
  },
  KILL_LOW_CTR: {
    label: 'KILL: CTR < 1%',
    cls: 'bg-red-100 text-red-900 border border-red-300',
  },
  KILL_NO_SALE_250: {
    label: 'KILL: $250 NO SALE',
    cls: 'bg-red-100 text-red-900 border border-red-300',
  },
};

const STATUS_BADGE = {
  delivered: 'bg-emerald-100 text-emerald-900',
  rendering: 'bg-amber-100 text-amber-900',
  queued_for_render: 'bg-blue-100 text-blue-900',
  script_review: 'bg-indigo-100 text-indigo-900',
  paid: 'bg-indigo-100 text-indigo-900',
};

const usd = (c) => (c === null || c === undefined ? '·' : `$${(Number(c) / 100).toFixed(2)}`);
const num = (v) => (v === null || v === undefined ? '·' : Number(v).toLocaleString());

function AdminWarRoomInner() {
  const sp = useSearchParams();
  const [token, setToken] = useState('');
  const [input, setInput] = useState('');
  const [hours, setHours] = useState(24);
  const [group, setGroup] = useState('page');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fromUrl = sp.get('token');
    let t = fromUrl || '';
    try {
      if (!t) t = localStorage.getItem(TOKEN_KEY) || '';
      else localStorage.setItem(TOKEN_KEY, t);
    } catch {}
    if (fromUrl) {
      const u = new URL(window.location.href);
      u.searchParams.delete('token');
      window.history.replaceState(null, '', u.pathname + u.search);
    }
    const h = Number(sp.get('hours'));
    if (HOURS.some(([val]) => val === h)) setHours(h);
    const g = sp.get('group');
    if (GROUPS.some(([val]) => val === g)) setGroup(g);
    setToken(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/studio/admin?hours=${hours}&group=${group}`, {
        headers: { 'x-admin-token': token },
        cache: 'no-store',
      });
      const d = await res.json().catch(() => null);
      if (res.status === 401) {
        setErr('Wrong admin token.');
        setData(null);
        return;
      }
      if (!res.ok || !d?.ok) throw new Error(d?.error || `HTTP ${res.status}`);
      setData(d);
      setErr('');
    } catch (e) {
      setErr(e.message || 'Could not load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token, hours, group]);

  useEffect(() => {
    load();
    if (!token) return undefined;
    const id = setInterval(load, 60000);
    return () => clearInterval(id);
  }, [load, token]);

  if (!token) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] py-16 px-4">
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-[#E4DDD0] p-6 shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-[#16213E]">Bible Film &amp; Club War Room</h1>
          <p className="text-sm text-[#5E667A]">
            Enter your admin token once (same token as Our Pet Film). It stays saved in this browser.
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = input.trim();
              if (!t) return;
              try {
                localStorage.setItem(TOKEN_KEY, t);
              } catch {}
              setToken(t);
            }}
          >
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Admin token (ADMIN_TOKEN)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 rounded-xl border border-[#D5CEC0] px-3.5 py-2.5 text-base focus:outline-none focus:border-[#16213E]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-2.5"
            >
              Open
            </button>
          </form>
        </div>
      </div>
    );
  }

  const t = data?.totals || {};
  const q = data?.queueHealth || {};
  const rows = data?.breakdown || [];
  const recentOrders = data?.recentOrders || [];
  const recentPreviews = data?.recentPreviews || [];
  const recentClubs = data?.recentClubs || [];
  const hasSpend = (t.spendCents || 0) > 0;

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] py-6 px-4 pb-16">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <Link
              href="/study"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white hover:bg-[#F2ECE1] px-3 py-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#14533C]" />
              Study Quiz ($9 Binder)
            </Link>
            <Link
              href="/song"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white hover:bg-[#F2ECE1] px-3 py-1.5"
            >
              <Music className="w-3.5 h-3.5 text-[#C88A18]" />
              Custom Song Studio (/song)
            </Link>
            <Link
              href="/create"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white hover:bg-[#F2ECE1] px-3 py-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C88A18]" />
              Open Studio (/create)
            </Link>
            <Link
              href="/club"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white hover:bg-[#F2ECE1] px-3 py-1.5"
            >
              <Music className="w-3.5 h-3.5 text-[#14533C]" />
              Scripture Songs Club (/club)
            </Link>
            <Link
              href="/watch/demo-caleb"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white hover:bg-[#F2ECE1] px-3 py-1.5"
            >
              <Film className="w-3.5 h-3.5 text-[#16213E]" />
              Sample TV Premiere
            </Link>
            <a
              href="https://datafa.st/dashboard"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4DDD0] bg-white hover:bg-[#F2ECE1] px-3 py-1.5"
            >
              DataFast
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => load()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white hover:bg-[#F2ECE1] font-semibold px-3 py-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem(TOKEN_KEY);
                } catch {}
                setToken('');
                setData(null);
              }}
              className="text-[#5E667A] hover:text-[#16213E] underline"
            >
              Sign out
            </button>
          </div>
        </div>

        {/* Header + 1-Tap Window & Group Pill Tabs (matching Our Pet Film War Room) */}
        <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[#16213E]">
                3D Bible Movie &amp; Scripture Songs War Room
              </h1>
              <p className="text-xs text-[#5E667A] mt-0.5">
                {loading
                  ? 'Refreshing live metrics...'
                  : data?.generatedAt
                    ? `Updated ${new Date(data.generatedAt).toLocaleTimeString()}. Refreshes every minute.`
                    : ''}{' '}
                Kill ads at $20 with 0 leads or lead CPA over $4. Scale at 2+ sales with CPA at or under $45.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-[#F2ECE1] p-1 gap-0.5" role="tablist" aria-label="Time window">
                {HOURS.map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    role="tab"
                    aria-selected={hours === val}
                    onClick={() => setHours(val)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                      hours === val ? 'bg-[#16213E] text-white shadow-sm' : 'text-[#2B3A55] hover:text-[#16213E]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-xl bg-[#F2ECE1] p-1 gap-0.5" role="tablist" aria-label="Group by">
                {GROUPS.map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    role="tab"
                    aria-selected={group === val}
                    onClick={() => setGroup(val)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      group === val ? 'bg-[#16213E] text-white shadow-sm' : 'text-[#2B3A55] hover:text-[#16213E]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Modal Conversion & Mac Mini Fulfillment Queue Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4DDD0]/80 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#5E667A]">Mini Render Pipeline:</span>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-900 font-semibold">
                Script Review: {q.scriptReview ?? 0}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 font-semibold">
                Queued / Rendering: {q.queuedOrRendering ?? 0}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 font-semibold">
                Delivered: {q.delivered ?? 0}
              </span>
              {(q.quarantined || 0) > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-900 font-bold">
                  Quarantined (check Mini logs): {q.quarantined}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#5E667A]">Conversion Modals:</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F2ECE1] text-[#16213E] font-semibold">
                Views: {num(t.modalViews || 0)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F2ECE1] text-[#16213E] font-semibold">
                Step-1 Taps: {num(t.modalTaps || 0)}
                {t.modalTapPct !== null && t.modalTapPct !== undefined ? ` (${t.modalTapPct}%)` : ''}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#14533C] font-semibold">
                Modal Emails: {num(t.modalLeads || 0)}
                {t.modalLeadPct !== null && t.modalLeadPct !== undefined ? ` (${t.modalLeadPct}%)` : ''}
              </span>
            </div>
          </div>
        </div>

        {err && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
            {err}
          </div>
        )}

        {t.accountGate && (
          <div className="rounded-xl border border-red-400 bg-red-50 px-4 py-3 text-sm font-bold text-red-900">
            Account gate hit: $250+ spent with zero sales. Pause active ad sets and diagnose funnel conversion before spending more.
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2.5 tabular-nums">
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Total Cash</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{usd(t.totalCashCents || 0)}</p>
            <p className="text-[11px] text-[#5E667A]">Movies {usd(t.movieRevenueCents || 0)}</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Club MRR</p>
            <p className="text-lg font-extrabold text-[#14533C] mt-0.5">{usd(t.clubMrrCents || 0)}/mo</p>
            <p className="text-[11px] text-[#5E667A]">{num(t.clubSubscribes || 0)} members</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Visitors</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{num(t.visitors || 0)}</p>
            <p className="text-[11px] text-[#5E667A]">{num(t.ctaClicks || 0)} CTA clicks</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Studio Starts</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{num(t.studioStarts || 0)}</p>
            <p className="text-[11px] text-[#5E667A]">{num(t.photoUploads || 0)} w/ photo</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Posters Drawn</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{num(t.characterPreviews || 0)}</p>
            <p className="text-[11px] text-[#5E667A]">
              {t.startToPreviewPct !== null && t.startToPreviewPct !== undefined
                ? `${t.startToPreviewPct}% of starts`
                : 'free 3D preview'}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Email Leads</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{num((t.posterLeads || 0) + (t.modalLeads || 0))}</p>
            <p className="text-[11px] text-[#5E667A]">
              {hasSpend
                ? `CPA ${usd(t.leadCpaCents)}`
                : `${num(t.posterLeads || 0)} poster · ${num(t.modalLeads || 0)} modal`}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Checkouts</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{num(t.checkoutOpens || 0)}</p>
            <p className="text-[11px] text-[#5E667A]">Stripe sessions</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">Paid Movies</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{num(t.paidOrders || 0)}</p>
            <p className="text-[11px] text-[#5E667A]">
              {t.leadToSalePct !== null && t.leadToSalePct !== undefined ? `${t.leadToSalePct}% lead-to-sale` : '·'}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#E4DDD0] p-3">
            <p className="text-[11px] font-semibold text-[#5E667A]">{hasSpend ? 'Ad Spend / ROAS' : 'Photo vs 3-Tap'}</p>
            <p className="text-lg font-extrabold text-[#16213E] mt-0.5">
              {hasSpend ? usd(t.spendCents) : t.photoShareOfOrdersPct !== null && t.photoShareOfOrdersPct !== undefined ? `${t.photoShareOfOrdersPct}% photo` : '·'}
            </p>
            <p className="text-[11px] text-[#5E667A]">
              {hasSpend ? `ROAS ${t.roas ?? '·'}x · CPA ${usd(t.purchaseCpaCents)}` : 'of paid orders'}
            </p>
          </div>
        </div>

        {/* Main Breakdown Table */}
        <div className="bg-white rounded-2xl border border-[#E4DDD0] overflow-x-auto shadow-sm">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[#E4DDD0] bg-[#FAF6F0] text-left text-xs font-bold text-[#5E667A]">
                <th className="py-3 px-4">
                  {group === 'page' ? 'Entry Page' : group === 'story' ? 'Bible Story' : group === 'occasion' ? 'Occasion' : 'Ad / Creative'}
                </th>
                <th className="py-3 px-3">Verdict</th>
                {hasSpend && <th className="py-3 px-3">Spend</th>}
                <th className="py-3 px-3">Visitors</th>
                <th className="py-3 px-3">Modal</th>
                <th className="py-3 px-3">CTA</th>
                <th className="py-3 px-3">Starts</th>
                <th className="py-3 px-3">Posters</th>
                <th className="py-3 px-3">Leads</th>
                {hasSpend && <th className="py-3 px-3">Lead CPA</th>}
                <th className="py-3 px-3">Checkouts</th>
                <th className="py-3 px-3">Movies</th>
                <th className="py-3 px-3">Club</th>
                <th className="py-3 px-3">Lead-to-Sale</th>
                <th className="py-3 px-4">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DDD0]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={hasSpend ? 15 : 13} className="py-8 px-4 text-center text-xs text-[#5E667A]">
                    {loading ? 'Loading funnel data...' : 'No non-bot studio traffic in this time window yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const vb = VERDICT_BADGE[r.verdict] || VERDICT_BADGE.OBSERVING;
                  return (
                    <tr key={r.key} className="hover:bg-[#FAF6F0]/60">
                      <td className="py-2.5 px-4 font-semibold text-[#16213E] max-w-[260px] truncate" title={r.name || r.key}>
                        {r.name || r.key}
                        {r.name && <div className="text-[11px] font-normal text-[#5E667A]">{r.key}</div>}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${vb.cls}`}>
                          {vb.label}
                        </span>
                      </td>
                      {hasSpend && <td className="py-2.5 px-3">{usd(r.spendCents)}</td>}
                      <td className="py-2.5 px-3">{num(r.visitors)}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {r.modalViews ? `${num(r.modalTaps)}/${num(r.modalViews)}` : '·'}
                      </td>
                      <td className="py-2.5 px-3">{num(r.ctaClicks)}</td>
                      <td className="py-2.5 px-3">{num(r.studioStarts)}</td>
                      <td className="py-2.5 px-3">{num(r.characterPreviews)}</td>
                      <td className="py-2.5 px-3">{num((r.posterLeads || 0) + (r.modalLeads || 0))}</td>
                      {hasSpend && <td className="py-2.5 px-3">{usd(r.leadCpaCents)}</td>}
                      <td className="py-2.5 px-3">{num(r.checkoutOpens)}</td>
                      <td className="py-2.5 px-3 font-bold">{num(r.paidOrders)}</td>
                      <td className="py-2.5 px-3">{num(r.clubSubscribes)}</td>
                      <td className="py-2.5 px-3">
                        {r.leadToSalePct !== null && r.leadToSalePct !== undefined ? `${r.leadToSalePct}%` : '·'}
                      </td>
                      <td className="py-2.5 px-4 font-bold">{usd(r.totalCashCents)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paid Orders & Club Subscriptions Two-Column Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E4DDD0] p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#16213E]">Recent Paid Movie Orders</h2>
              <span className="text-xs text-[#5E667A] tabular-nums">{recentOrders.length} in window</span>
            </div>
            {recentOrders.length === 0 ? (
              <p className="text-xs text-[#5E667A] py-4">No paid movie orders in this time window yet.</p>
            ) : (
              <div className="divide-y divide-[#E4DDD0] text-xs">
                {recentOrders.map((o) => (
                  <div key={o.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {o.posterUrl && (
                        <img
                          src={o.posterUrl}
                          alt=""
                          className="w-9 h-12 rounded object-cover border border-[#E4DDD0] shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-[#16213E] truncate">
                          {o.orderNumber} · {o.childName} ({o.storySlug})
                        </div>
                        <div className="text-[#5E667A] truncate">
                          {o.email || 'no email'} · from {o.entryPage} · {o.hasPhoto ? 'Photo' : '3-Tap Lookalike'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-bold text-[#16213E]">{usd(o.amountCents)}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          o.quarantined
                            ? 'bg-red-100 text-red-900'
                            : STATUS_BADGE[o.status] || 'bg-[#F2ECE1] text-[#2B3A55]'
                        }`}
                      >
                        {o.quarantined ? 'quarantined' : o.status}
                      </span>
                      {o.watchUrl && (
                        <a
                          href={o.watchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline font-semibold text-[#14533C]"
                        >
                          TV Link
                        </a>
                      )}
                      {o.orderUrl && (
                        <a
                          href={o.orderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline text-[#5E667A]"
                        >
                          Order
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#16213E]">Scripture Songs Club</h2>
              <span className="text-xs text-[#5E667A] tabular-nums">{recentClubs.length} in window</span>
            </div>
            {recentClubs.length === 0 ? (
              <p className="text-xs text-[#5E667A] py-4">No Club subscriptions in this window yet.</p>
            ) : (
              <div className="divide-y divide-[#E4DDD0] text-xs">
                {recentClubs.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[#16213E] truncate">{c.email || 'Member'}</div>
                      <div className="text-[#5E667A] truncate">
                        {c.plan_id} · {c.source || 'club'} · {c.entry_page || '/club'}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-bold text-[#14533C]">{usd(c.amount_cents)}</div>
                      <div className="text-[11px] text-[#5E667A]">{c.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Live 3D Posters Being Generated by Real Visitors */}
        <div className="bg-white rounded-2xl border border-[#E4DDD0] p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#16213E]">Recent Visitor 3D Posters Drawn</h2>
            <span className="text-xs text-[#5E667A]">Real non-bot previews in this window</span>
          </div>
          {recentPreviews.length === 0 ? (
            <p className="text-xs text-[#5E667A] py-3">
              New 3D movie posters drawn by organic or ad visitors will appear here automatically.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {recentPreviews.map((p) => (
                <div key={p.id} className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-2 space-y-1.5 text-xs">
                  <img
                    src={p.posterUrl}
                    alt=""
                    className="w-full aspect-[2/3] object-cover rounded-lg border border-[#E4DDD0]"
                  />
                  <div className="font-bold text-[#16213E] truncate">
                    {p.childName} · {p.storySlug}
                  </div>
                  <div className="text-[11px] text-[#5E667A] truncate" title={p.entryPage}>
                    {p.entryPage}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-semibold">
                    <span className="text-[#2B3A55]">{p.hasPhoto ? 'Photo' : '3-Tap'}</span>
                    <span className={p.email ? 'text-[#14533C]' : 'text-[#5E667A]'}>
                      {p.status !== 'draft' ? p.status : p.email ? 'Lead saved' : 'Preview'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminFunnelPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF6F0]" />}>
      <AdminWarRoomInner />
    </Suspense>
  );
}
