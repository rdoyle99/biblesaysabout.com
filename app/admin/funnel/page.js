'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

function AdminFunnelInner() {
  const sp = useSearchParams();
  const initialToken = sp.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [hours, setHours] = useState(48);
  const [group, setGroup] = useState('page');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load(tok = token, h = hours, g = group) {
    if (!tok) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/studio/admin?hours=${h}&group=${g}`, {
        headers: { 'x-admin-token': tok },
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) {
        throw new Error(d?.error || 'Unauthorized');
      }
      setData(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialToken) load(initialToken, hours, group);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fmtUsd = (cents) => `$${((cents || 0) / 100).toFixed(2)}`;

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#16213E]">
              Bible Says About Studio &amp; Club Funnel War Room
            </h1>
            <p className="text-xs text-[#5E667A]">
              Organic SEO page conversion + Meta Christmas Grandparent Gift ad gate monitor
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!initialToken && (
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Admin token"
                className="rounded-lg border border-[#D5CEC0] px-3 py-1.5 text-base"
              />
            )}
            <select
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                load(token, hours, e.target.value);
              }}
              className="rounded-lg border border-[#D5CEC0] bg-white px-3 py-1.5 text-sm font-semibold"
            >
              <option value="page">By Organic Entry Page</option>
              <option value="story">By Bible Story</option>
              <option value="occasion">By Gift Occasion</option>
              <option value="ad">By Meta Ad ID</option>
            </select>
            <select
              value={hours}
              onChange={(e) => {
                const h = Number(e.target.value);
                setHours(h);
                load(token, h, group);
              }}
              className="rounded-lg border border-[#D5CEC0] bg-white px-3 py-1.5 text-sm font-semibold"
            >
              <option value={6}>Last 6h</option>
              <option value={24}>Last 24h</option>
              <option value={48}>Last 48h</option>
              <option value={168}>Last 7d</option>
            </select>
            <button
              type="button"
              onClick={() => load()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16213E] text-white text-xs font-bold px-4 py-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
            {error}
          </div>
        )}

        {data && (
          <>
            {/* Top Scorecards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 tabular-nums">
              {[
                { label: 'CTA Clicks', val: data.totals.ctaClicks },
                { label: 'Studio Starts', val: data.totals.studioStarts },
                { label: '3D Previews', val: data.totals.characterPreviews },
                { label: 'Email Leads', val: data.totals.posterLeads },
                { label: 'Checkouts', val: data.totals.checkoutOpens },
                { label: 'Paid Movies', val: data.totals.paidOrders },
                { label: 'Movie Cash', val: fmtUsd(data.totals.movieRevenueCents) },
                { label: 'Club MRR', val: `${fmtUsd(data.totals.clubMrrCents)}/mo (${data.totals.clubSubscribes})` },
              ].map((card) => (
                <div key={card.label} className="bg-white rounded-xl border border-[#E4DDD0] p-3.5">
                  <p className="text-[11px] font-semibold text-[#5E667A]">{card.label}</p>
                  <p className="text-lg font-extrabold text-[#16213E] mt-0.5">{card.val}</p>
                </div>
              ))}
            </div>

            {/* Breakdown Table */}
            <div className="bg-white rounded-2xl border border-[#E4DDD0] overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[#E4DDD0] bg-[#FAF6F0] text-left text-xs font-bold text-[#5E667A]">
                    <th className="py-3 px-4">Slice</th>
                    <th className="py-3 px-3">CTA</th>
                    <th className="py-3 px-3">Starts</th>
                    <th className="py-3 px-3">3D Preview</th>
                    <th className="py-3 px-3">Leads</th>
                    <th className="py-3 px-3">Checkout</th>
                    <th className="py-3 px-3">Movies</th>
                    <th className="py-3 px-3">Club</th>
                    <th className="py-3 px-3">Cash</th>
                    <th className="py-3 px-4">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DDD0]">
                  {data.breakdown.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-6 px-4 text-center text-xs text-[#5E667A]">
                        No non-bot studio events recorded in this window yet.
                      </td>
                    </tr>
                  ) : (
                    data.breakdown.map((r) => (
                      <tr key={r.key} className="hover:bg-[#FAF6F0]/60">
                        <td className="py-2.5 px-4 font-semibold text-[#16213E]">{r.key}</td>
                        <td className="py-2.5 px-3">{r.ctaClicks}</td>
                        <td className="py-2.5 px-3">{r.studioStarts}</td>
                        <td className="py-2.5 px-3">{r.characterPreviews}</td>
                        <td className="py-2.5 px-3">{r.posterLeads}</td>
                        <td className="py-2.5 px-3">{r.checkoutOpens}</td>
                        <td className="py-2.5 px-3 font-bold">{r.paidOrders}</td>
                        <td className="py-2.5 px-3">{r.clubSubscribes}</td>
                        <td className="py-2.5 px-3 font-bold">{fmtUsd(r.movieRevenueCents)}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#F2ECE1] text-[#16213E]">
                            {r.verdict}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminFunnelPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF6F0]" />}>
      <AdminFunnelInner />
    </Suspense>
  );
}
