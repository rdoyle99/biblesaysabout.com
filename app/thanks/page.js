'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  FileText,
  Music,
  Sparkles,
  Tv,
  Gift,
  Check,
} from 'lucide-react';
import { CLUB_PLANS, SAMPLE_SHOWCASE } from '@/lib/studio/config';
import { trackStudioGoal, getVisitorId } from '@/lib/studio/trackClient';

function ThanksInner() {
  const sp = useSearchParams();
  const o = sp.get('o') || '';
  const k = sp.get('k') || '';
  const sessionId = sp.get('session_id') || '';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [clubPlanId, setClubPlanId] = useState('annual');
  const [clubBusy, setClubBusy] = useState(false);
  const [clubError, setClubError] = useState('');
  const paidTracked = useRef(false);

  useEffect(() => {
    if (!o || !k) {
      setLoading(false);
      return;
    }
    let stopped = false;
    const load = async () => {
      try {
        const qs = new URLSearchParams({ o, k, ...(sessionId ? { session_id: sessionId } : {}) });
        const res = await fetch(`/api/studio/track?${qs.toString()}`);
        const d = await res.json();
        if (!stopped && d?.ok && d.order) {
          setOrder(d.order);
          setLoading(false);
          if (!paidTracked.current && d.order.status !== 'draft') {
            paidTracked.current = true;
            trackStudioGoal('paid_order', {
              orderId: o,
              stepId: 'thanks',
              storySlug: d.order.storySlug,
              occasion: d.order.occasion,
              meta: { amount_cents: d.order.amountCents || 6490 },
              skipServer: true,
            });
          }
        }
      } catch {
        if (!stopped) setLoading(false);
      }
    };
    load();
    const iv = setInterval(load, 4000);
    return () => {
      stopped = true;
      clearInterval(iv);
    };
  }, [o, k, sessionId]);

  const firstChargeDate = new Date(Date.now() + 30 * 86400 * 1000).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const selectedPlan = CLUB_PLANS.find((p) => p.id === clubPlanId) || CLUB_PLANS[0];

  async function handleClubUpgrade() {
    setClubError('');
    setClubBusy(true);
    try {
      const res = await fetch('/api/studio/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'club',
          planId: clubPlanId,
          source: 'thanks_upsell',
          entryPage: '/thanks',
          orderId: o,
          token: k,
          visitorId: getVisitorId(),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.checkoutUrl) {
        throw new Error(d?.error || 'Could not start Club checkout.');
      }
      window.location.assign(d.checkoutUrl);
    } catch (err) {
      setClubError(err.message);
      setClubBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-[#FAF6F0] flex items-center justify-center p-6">
        <p className="text-base font-semibold text-[#16213E]">Confirming your family order...</p>
      </div>
    );
  }

  const childName = order?.childName || 'Your Child';

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] py-8 md:py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Order Confirmed + Instant Printable Golden Gift Ticket */}
        <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-3.5">
            <CheckCircle2 className="w-8 h-8 text-[#14533C] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h1 className="text-2xl md:text-3xl font-bold text-[#16213E]">
                {childName}&apos;s Bible Movie Order Is Confirmed ({order?.orderNumber || 'Saved'})
              </h1>
              <p className="text-sm text-[#5E667A]">
                We are writing {childName}&apos;s chapter-by-chapter script and preparing your printable Golden Under-the-Tree Gift Ticket right now{order?.email ? ` (confirmation sent to ${order.email})` : ''}.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Link
              href={o && k ? `/order?o=${encodeURIComponent(o)}&k=${encodeURIComponent(k)}` : '/create'}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-3.5 shadow"
            >
              <FileText className="w-4 h-4 text-[#E9C46A]" />
              {order?.script?.chapters?.length ? 'Read & Approve Script Now' : 'Open Live Script & Film Tracker'}
            </Link>

            {order?.deliverables?.giftTicketUrl ? (
              <a
                href={`${order.deliverables.giftTicketUrl}?download=1&name=${encodeURIComponent(`${childName}-golden-gift-ticket.pdf`)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#C88A18] bg-[#FAF6F0] text-[#16213E] font-bold text-sm px-5 py-3.5 hover:bg-[#F2ECE1]"
              >
                <Download className="w-4 h-4 text-[#C88A18]" />
                Download Golden Gift Ticket (PDF)
              </a>
            ) : (
              <div className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] text-[#5E667A] font-semibold text-xs px-4 py-3.5">
                <Sparkles className="w-4 h-4 text-[#C88A18] animate-pulse" />
                Minting Printable Golden Gift Ticket (15s)...
              </div>
            )}
          </div>
        </div>

        {/* Post-Purchase 1-Click Recurring MRR Engine (30 Days Included Free) */}
        <div className="bg-white rounded-2xl border-2 border-[#16213E] p-6 md:p-8 shadow-md space-y-5">
          <div className="space-y-2">
            <h2 className="text-xl md:text-2xl font-bold text-[#16213E]">
              Include 30 Days Free of the Weekly Animated Bible Stories &amp; Verbatim Scripture Songs Club
            </h2>
            <p className="text-sm text-[#2B3A55] leading-relaxed">
              Keep the joy going every Sunday after Christmas. Receive a new faithful 3D animated Bible story episode every week plus our full library of word-for-word World English Bible Scripture songs you can play at bedtime, in the car, or share with grandparents.
            </p>
          </div>

          {/* Real Verbatim Psalm 23 Sample right inside the upgrade card */}
          <div className="rounded-xl bg-[#FAF6F0] border border-[#E4DDD0] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#16213E] inline-flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-[#14533C]" />
                Preview From the Member Library: {SAMPLE_SHOWCASE.verbatimSongs[0].title}
              </span>
            </div>
            <audio controls preload="none" src={SAMPLE_SHOWCASE.verbatimSongs[0].audioUrl} className="w-full h-9" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CLUB_PLANS.map((plan) => {
              const active = clubPlanId === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setClubPlanId(plan.id)}
                  className={`rounded-xl border p-4 text-left transition-all ${
                    active
                      ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                      : 'border-[#E4DDD0] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#16213E]">{plan.label}</span>
                    {plan.badge && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#14533C]/15 text-[#14533C]">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-lg font-extrabold text-[#16213E] mt-1 tabular-nums">
                    $0 today, then {plan.priceLabel}
                  </p>
                </button>
              );
            })}
          </div>

          <ul className="space-y-1.5 text-sm text-[#2B3A55]">
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#14533C] shrink-0" />
              <span>You will not be charged today. First 30 days are included with your movie order.</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#14533C] shrink-0" />
              <span>
                First renewal charge: <strong>{selectedPlan.priceLabel}</strong> on <strong>{firstChargeDate}</strong> (cancel in 1 click anytime).
              </span>
            </li>
          </ul>

          {clubError && <p className="text-xs font-semibold text-red-700">{clubError}</p>}

          <button
            type="button"
            disabled={clubBusy}
            onClick={handleClubUpgrade}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#14533C] hover:bg-[#0F3F2D] text-white font-bold text-base px-6 py-4 shadow transition-colors disabled:opacity-50"
          >
            <Tv className="w-5 h-5" />
            {clubBusy ? 'Activating 30-Day Free Access...' : `Activate My 30 Days Free ($0 Today)`}
          </button>
        </div>

        {/* 30% Off Second Sibling / Grandchild Movie */}
        {o && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="font-bold text-base text-[#16213E]">
                Making a film for another grandchild or sibling?
              </p>
              <p className="text-xs text-[#5E667A]">
                Take 30% off a second personalized 3D Bible movie automatically.
              </p>
            </div>
            <Link
              href={`/create?second=${encodeURIComponent(o)}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16213E] px-4 py-2.5 text-xs font-bold text-[#16213E] hover:bg-[#FAF6F0] shrink-0"
            >
              <Gift className="w-4 h-4" />
              Create Second Film (30% Off)
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ThanksPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-[#FAF6F0]" />}>
      <ThanksInner />
    </Suspense>
  );
}
