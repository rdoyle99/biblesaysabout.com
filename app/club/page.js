'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Music,
  Film,
  Check,
  CheckCircle2,
  ShieldCheck,
  BookOpen,
  Share2,
  Sparkles,
} from 'lucide-react';
import { CLUB_PLANS, SAMPLE_SHOWCASE, BIBLE_STORIES } from '@/lib/studio/config';
import { trackStudioGoal, getVisitorId, captureAttribution } from '@/lib/studio/trackClient';

function ClubInner() {
  const sp = useSearchParams();
  const sessionId = sp.get('session_id') || '';
  const memberParam = sp.get('member') || '';
  const fromParam = sp.get('from') || '/club';

  const [planId, setPlanId] = useState('trial_annual');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [member, setMember] = useState(null);
  const [copied, setCopied] = useState(false);
  const subTracked = useRef(false);

  useEffect(() => {
    captureAttribution({ entry_page: fromParam });
    if (sessionId) {
      fetch(`/api/studio/track?club_session=${encodeURIComponent(sessionId)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok && d.member) {
            setMember(d.member);
            if (!subTracked.current) {
              subTracked.current = true;
              trackStudioGoal('club_subscribe', {
                stepId: d.member.planId,
                entryPage: fromParam,
                meta: { plan: d.member.planId },
                skipServer: true,
              });
            }
          }
        })
        .catch(() => {});
    } else if (memberParam) {
      fetch(`/api/studio/track?member=${encodeURIComponent(memberParam)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok && d.member) setMember(d.member);
        })
        .catch(() => {});
    }
  }, [sessionId, memberParam, fromParam]);

  async function handleJoinClub(e) {
    e?.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await fetch('/api/studio/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'club',
          planId,
          email: email.trim() || undefined,
          source: 'standalone_club',
          entryPage: fromParam,
          visitorId: getVisitorId(),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.checkoutUrl) {
        throw new Error(d?.error || 'Could not open Stripe Checkout. Please try again.');
      }
      window.location.assign(d.checkoutUrl);
    } catch (err) {
      setErrorMsg(err.message);
      setBusy(false);
    }
  }

  const activePlan = CLUB_PLANS.find((p) => p.id === planId) || CLUB_PLANS[0];
  const shareLink =
    member?.memberToken && typeof window !== 'undefined'
      ? `${window.location.origin}/club?member=${member.memberToken}`
      : '';

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] py-8 md:py-12 px-4">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Unlocked Member Banner */}
        {member && (
          <div className="bg-white rounded-2xl border-2 border-[#14533C] p-6 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-6 h-6 text-[#14533C]" />
                <h1 className="text-xl md:text-2xl font-bold text-[#16213E]">
                  Your Member Library Is Open
                </h1>
              </div>
              {shareLink && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareLink);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#16213E]/30 px-3.5 py-2 text-xs font-bold text-[#16213E] hover:bg-[#FAF6F0]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {copied ? 'Copied Family Link!' : 'Copy Shareable Family Link'}
                </button>
              )}
            </div>
            <p className="text-sm text-[#5E667A]">
              Bookmark or share your private link so you and your family can listen from any phone, tablet, or TV without logging in.
            </p>
          </div>
        )}

        {/* Hero + Immediate Unedited Verbatim Scripture Songs & Animated Episode */}
        <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-6">
          <div className="max-w-3xl space-y-3">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#16213E] text-balance leading-tight">
              Watch the Bible &amp; Hear Every Verse Sung Word-for-Word
            </h1>
            <p className="text-base text-[#2B3A55] leading-relaxed">
              Built for visual and auditory readers who want Scripture to stay in their heart all week. Listen to real unaltered World English Bible passages set to acoustic music, and watch weekly 3D animated Bible stories on any phone or TV.
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-semibold text-[#14533C]">
              <span className="inline-flex items-center gap-1.5 bg-[#FAF6F0] border border-[#E4DDD0] px-3 py-1.5 rounded-lg">
                <Check className="w-3.5 h-3.5" />
                Every word matches written Scripture
              </span>
              <span className="inline-flex items-center gap-1.5 bg-[#FAF6F0] border border-[#E4DDD0] px-3 py-1.5 rounded-lg">
                <Check className="w-3.5 h-3.5" />
                Shareable across spouse &amp; family devices
              </span>
              <span className="inline-flex items-center gap-1.5 bg-[#FAF6F0] border border-[#E4DDD0] px-3 py-1.5 rounded-lg">
                <Check className="w-3.5 h-3.5" />
                $39/year upfront (vs $70 to $360/yr apps)
              </span>
            </div>
          </div>

          {/* Playable Verbatim Scripture Songs With Word-for-Word Follow-Along Text */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            {SAMPLE_SHOWCASE.verbatimSongs.map((song) => (
              <div
                key={song.id}
                className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-base text-[#16213E]">{song.title}</span>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-[#E4DDD0] text-[#14533C] shrink-0">
                      100% Verbatim
                    </span>
                  </div>
                  <audio controls preload="none" src={song.audioUrl} className="w-full h-10" />
                  <p className="text-xs text-[#2B3A55] leading-relaxed font-serif bg-white rounded-lg border border-[#E4DDD0] p-3">
                    {song.verbatimText}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Playable Weekly 3D Animated Bible Story Episode */}
          <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7">
              <video
                src={SAMPLE_SHOWCASE.sampleMovieUrl}
                poster={SAMPLE_SHOWCASE.samplePosterUrl}
                controls
                playsInline
                preload="metadata"
                className="w-full aspect-video rounded-xl bg-[#16213E] border border-[#E4DDD0]"
              />
            </div>
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-xl font-bold text-[#16213E]">
                Weekly 3D Animated Bible Story Episodes
              </h2>
              <p className="text-sm text-[#2B3A55] leading-relaxed">
                From the Star of Bethlehem and Noah&apos;s Ark to David in the Valley of Elah and Daniel&apos;s prayer window, every episode pairs reverent narration with the exact Scripture chapters to read alongside it.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {BIBLE_STORIES.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg bg-white border border-[#E4DDD0] px-3 py-2 text-xs font-semibold text-[#16213E]"
                  >
                    {s.shortLabel} ({s.scriptureRef})
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Upfront Transparent Membership Checkout (hidden once member is active) */}
        {!member && (
          <form
            onSubmit={handleJoinClub}
            className="bg-white rounded-2xl border-2 border-[#16213E] p-6 md:p-8 shadow-md space-y-6"
          >
            <div className="space-y-1.5">
              <h2 className="text-2xl md:text-3xl font-bold text-[#16213E]">
                Join the Weekly Animated Bible Stories &amp; Verbatim Scripture Songs Club
              </h2>
              <p className="text-sm text-[#5E667A]">
                Simple, transparent pricing shown upfront. No quiz paywalls, no weekly billing traps, and one-click cancellation anytime.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CLUB_PLANS.map((plan) => {
                const selected = planId === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setPlanId(plan.id)}
                    className={`text-left rounded-2xl border p-5 transition-all touch-manipulation flex flex-col justify-between ${
                      selected
                        ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                        : 'border-[#E4DDD0] bg-white hover:border-[#16213E]/40'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-base text-[#16213E]">{plan.label}</span>
                        {plan.badge && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#14533C]/15 text-[#14533C]">
                            {plan.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-2xl sm:text-3xl font-extrabold text-[#16213E] mt-2 tabular-nums">
                        {plan.priceLabel}
                      </p>
                      {plan.afterPriceLabel && (
                        <p className="text-xs font-semibold text-[#14533C] mt-0.5">
                          {plan.afterPriceLabel}
                        </p>
                      )}
                      <p className="text-xs text-[#5E667A] mt-2 leading-relaxed">{plan.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email for your shareable family link (optional)"
                className="flex-1 rounded-xl border border-[#D5CEC0] bg-white px-4 py-3.5 text-base text-[#16213E]"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-7 py-4 shadow transition-colors disabled:opacity-50"
              >
                <Music className="w-5 h-5 text-[#E9C46A]" />
                {busy ? 'Opening Checkout...' : `Join Club (${activePlan.priceLabel})`}
              </button>
            </div>

            <p className="text-xs text-[#5E667A] flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-[#14533C]" />
                Apple Pay, Google Pay &amp; Card via Stripe
              </span>
              <span>14-day full refund guarantee · Cancel by replying to your welcome email anytime</span>
            </p>
          </form>
        )}

        {/* Personalized Child Gift Cross-Link */}
        <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-[#16213E]">
              Want to put your child or grandchild inside their own 3D Bible movie?
            </h3>
            <p className="text-xs text-[#5E667A]">
              Preview their 3D character portrait and movie poster free in 25 seconds.
            </p>
          </div>
          <Link
            href="/create?from=/club"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAF6F0] border border-[#16213E]/30 px-5 py-3 text-xs font-bold text-[#16213E] hover:bg-[#F2ECE1] shrink-0"
          >
            <Sparkles className="w-4 h-4 text-[#C88A18]" />
            Open Personalized 3D Movie Studio
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ClubPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-[#FAF6F0]" />}>
      <ClubInner />
    </Suspense>
  );
}
