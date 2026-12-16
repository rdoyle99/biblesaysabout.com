'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Music,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  Clock,
  Gift,
} from 'lucide-react';
import { STUDY_QUIZ_GOALS, SAMPLE_SHOWCASE, getStudyGoalConfig } from '@/lib/studio/config';
import {
  trackStudioGoal,
  captureAttribution,
  getVisitorId,
  isLikelyBotClient,
} from '@/lib/studio/trackClient';

const MINUTE_OPTIONS = [
  { id: '5', label: '5 minutes a day', sub: 'Short, steady daily habit', daysMap: { bible: 365, nt: 180, gospels: 90, psalms: 60, proverbs: 31 } },
  { id: '10', label: '10 minutes a day', sub: 'Most popular pace', daysMap: { bible: 365, nt: 90, gospels: 45, psalms: 30, proverbs: 31 } },
  { id: '15', label: '15 minutes a day', sub: 'Deeper daily study', daysMap: { bible: 240, nt: 60, gospels: 30, psalms: 30, proverbs: 15 } },
  { id: '25', label: '20+ minutes a day', sub: 'Immersive chapter reading', daysMap: { bible: 120, nt: 30, gospels: 21, psalms: 15, proverbs: 10 } },
];

const SCOPE_OPTIONS = [
  { id: 'bible', label: 'The Whole Bible (66 Books)', sub: 'Genesis through Revelation' },
  { id: 'nt', label: 'New Testament (27 Books)', sub: 'Matthew through Revelation' },
  { id: 'gospels', label: 'The Four Gospels', sub: 'Matthew, Mark, Luke, and John' },
  { id: 'psalms', label: 'Book of Psalms (150 Chapters)', sub: 'Comfort, praise, and daily prayer' },
  { id: 'proverbs', label: 'Book of Proverbs (31 Chapters)', sub: 'Practical daily wisdom' },
];

const TRANSLATIONS = [
  { id: 'WEB', label: 'World English Bible (Modern)', sub: 'Clear, faithful modern English (public domain)' },
  { id: 'KJV', label: 'King James Version (Classic KJV)', sub: 'Timeless traditional wording' },
];

export default function StudyQuizFunnel({ initialQuery = {} }) {
  const hasOrderLink = Boolean(initialQuery.o && initialQuery.k);
  const initGoal = STUDY_QUIZ_GOALS.some((g) => g.id === initialQuery.goal)
    ? initialQuery.goal
    : '';

  // Steps: 1..5 quiz, 6 building animation, 7 results & $9 offer (or unlocked downloads!)
  const [step, setStep] = useState(hasOrderLink ? 7 : initGoal ? 2 : 1);
  const [goalId, setGoalId] = useState(initGoal || 'read_whole_bible');
  const [minutesPerDay, setMinutesPerDay] = useState('10');
  const [scope, setScope] = useState(
    initGoal ? getStudyGoalConfig(initGoal).defaultScope : 'bible'
  );
  const [translation, setTranslation] = useState('WEB');
  const [readerName, setReaderName] = useState('');
  const [email, setEmail] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState(null);

  const [order, setOrder] = useState(null);
  const [preview, setPreview] = useState(null);
  const [downloads, setDownloads] = useState(null);
  const [isPaid, setIsPaid] = useState(false);
  const [loadingOrder, setLoadingOrder] = useState(hasOrderLink);

  // Offer & Bump state
  const [addKidsBump, setAddKidsBump] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [clubBusy, setClubBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const startedTracked = useRef(false);

  // Compute smart days from minutes + scope
  const minuteObj = MINUTE_OPTIONS.find((m) => m.id === minutesPerDay) || MINUTE_OPTIONS[1];
  const computedDays = minuteObj.daysMap[scope] || 90;

  useEffect(() => {
    const attr = captureAttribution({
      ...(initialQuery.from ? { entry_page: initialQuery.from } : {}),
    });

    if (!startedTracked.current && !isLikelyBotClient()) {
      const fire = () => {
        if (startedTracked.current) return;
        startedTracked.current = true;
        trackStudioGoal('studio_start', {
          stepId: 'study_quiz_start',
          entryPage: attr.entry_page || '/study',
          meta: { productType: 'study' },
        });
      };
      const t = setTimeout(() => {
        if (document.visibilityState === 'visible') fire();
      }, 1200);
      window.addEventListener('pointerdown', fire, { once: true, passive: true });
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load / verify existing order (e.g., returning from Stripe Checkout)
  useEffect(() => {
    if (!initialQuery.o || !initialQuery.k) return;
    setLoadingOrder(true);
    const qs = new URLSearchParams({ o: initialQuery.o, k: initialQuery.k });
    if (initialQuery.session_id) qs.set('session_id', initialQuery.session_id);
    fetch(`/api/studio/study-order?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) {
          setOrder(d.order);
          setPreview(d.preview);
          setIsPaid(Boolean(d.isPaid));
          setDownloads(d.downloads || null);
          if (d.order?.readerName) setReaderName(d.order.readerName);
          if (d.order?.email) setEmail(d.order.email);
          setStep(7);
        } else {
          setErrorMsg(d?.error || 'Could not load your study binder.');
        }
      })
      .catch(() => setErrorMsg('Could not load your study binder.'))
      .finally(() => setLoadingOrder(false));
  }, [initialQuery.o, initialQuery.k, initialQuery.session_id]);

  async function handleBuildRoadmap(e, overrideEmail) {
    e?.preventDefault();
    setErrorMsg('');
    const targetEmail = (overrideEmail || email).trim();
    if (!targetEmail) {
      setErrorMsg('Please enter your email so we can save your custom reading roadmap.');
      return;
    }

    setStep(6);
    try {
      const attr = captureAttribution();
      const [res] = await Promise.all([
        fetch('/api/studio/study-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: order?.id || undefined,
            token: order?.token || undefined,
            readerName: readerName.trim() || 'Reader',
            goalId,
            scope,
            days: computedDays,
            translation,
            minutesPerDay,
            email: targetEmail,
            entryPage: attr.entry_page || initialQuery.from || '/study',
            attribution: attr,
          }),
        }),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
      const d = await res.json();
      if (!res.ok || !d?.ok) {
        setStep(5);
        throw new Error(d?.error || 'Could not build your personalized roadmap.');
      }
      if (d.emailSuggestion && !overrideEmail) {
        setEmailSuggestion(d.emailSuggestion);
      } else {
        setEmailSuggestion(null);
      }
      setOrder(d.order);
      setPreview(d.preview);
      setIsPaid(Boolean(d.isPaid));
      setDownloads(d.downloads || null);
      setStep(7);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(err.message);
      setStep(5);
    }
  }

  async function handleStudyCheckout() {
    if (!order?.id || !order?.token) return;
    setErrorMsg('');
    setCheckoutBusy(true);
    const chosenTierId = addKidsBump ? 'study_bundle' : 'study_binder';
    try {
      trackStudioGoal('checkout_open', {
        orderId: order.id,
        stepId: chosenTierId,
        occasion: goalId,
        meta: { productType: 'study', tier: chosenTierId, kidsBump: addKidsBump },
        skipServer: true,
      });

      const res = await fetch('/api/studio/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'study',
          orderId: order.id,
          token: order.token,
          tierId: chosenTierId,
          email: email.trim() || order.email || undefined,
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
      setCheckoutBusy(false);
    }
  }

  async function handleStartDollarClubTrial() {
    setErrorMsg('');
    setClubBusy(true);
    try {
      const res = await fetch('/api/studio/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'club',
          planId: 'trial_annual',
          email: order?.email || email || undefined,
          source: 'study_oto_trial',
          entryPage: order?.entryPage || '/study',
          visitorId: getVisitorId(),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.checkoutUrl) {
        throw new Error(d?.error || 'Could not open Club checkout.');
      }
      window.location.assign(d.checkoutUrl);
    } catch (err) {
      setErrorMsg(err.message);
      setClubBusy(false);
    }
  }

  const activeGoal = getStudyGoalConfig(goalId);
  const displayName = (readerName || order?.readerName || 'Your').trim();
  const possessiveName =
    displayName.toLowerCase() === 'your' || displayName.toLowerCase() === 'reader'
      ? 'Your'
      : `${displayName}'s`;
  const progressPct = step <= 5 ? Math.round((step / 5) * 100) : 100;

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] pb-20">
      {/* Top Quiz Progress Bar */}
      <div className="bg-white/95 border-b border-[#E4DDD0] sticky top-0 z-30 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {step > 1 && step <= 5 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2B3A55] hover:text-[#16213E] px-2.5 py-1 rounded-lg border border-[#E4DDD0] bg-[#FAF6F0]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            <span className="font-semibold text-sm text-[#16213E]">
              Personal Bible Study Roadmap
            </span>
          </div>
          {step <= 5 && (
            <span className="text-xs font-bold text-[#5E667A] tabular-nums">
              Step {step} of 5
            </span>
          )}
        </div>
        <div className="h-1 bg-[#F2ECE1] w-full">
          <div
            className="h-full bg-[#14533C] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 pt-6 md:pt-10 space-y-6">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          >
            {errorMsg}
          </div>
        )}

        {/* ==================== STEP 1: SPIRITUAL FOCUS ==================== */}
        {step === 1 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-6">
            <div className="space-y-2 text-center max-w-xl mx-auto">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#16213E] leading-tight text-balance">
                Build Your Custom Bible Reading Plan &amp; Printable 66-Book Study Binder
              </h1>
              <p className="text-sm sm:text-base text-[#5E667A]">
                Answer 5 quick questions (30 seconds). What would help your Bible time most right now?
              </p>
            </div>

            <div className="space-y-2.5">
              {STUDY_QUIZ_GOALS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGoalId(g.id);
                    setScope(g.defaultScope);
                    setStep(2);
                  }}
                  className="w-full rounded-xl border border-[#E4DDD0] hover:border-[#16213E] bg-[#FAF6F0]/60 hover:bg-[#FAF6F0] p-4 text-left transition-all flex items-center justify-between gap-3 touch-manipulation"
                >
                  <div>
                    <div className="font-bold text-base text-[#16213E]">{g.label}</div>
                    <div className="text-xs text-[#5E667A] mt-0.5">{g.tagline}</div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#5E667A] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ==================== STEP 2: DAILY TIME ==================== */}
        {step === 2 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-6">
            <div className="space-y-2 text-center max-w-xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#16213E] leading-tight">
                How Many Minutes a Day Can You Realistically Set Aside?
              </h2>
              <p className="text-sm text-[#5E667A]">
                We balance every day by actual word count so you never fall behind on long chapters.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MINUTE_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMinutesPerDay(m.id);
                    setStep(3);
                  }}
                  className="rounded-xl border border-[#E4DDD0] hover:border-[#16213E] bg-[#FAF6F0]/60 hover:bg-[#FAF6F0] p-4 text-left transition-all flex items-center justify-between gap-3 touch-manipulation"
                >
                  <div>
                    <div className="font-bold text-base text-[#16213E] inline-flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#14533C]" />
                      {m.label}
                    </div>
                    <div className="text-xs text-[#5E667A] mt-0.5">{m.sub}</div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#5E667A] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ==================== STEP 3: BIBLE SECTION ==================== */}
        {step === 3 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-6">
            <div className="space-y-2 text-center max-w-xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#16213E] leading-tight">
                Which Part of the Bible Do You Want to Start With?
              </h2>
              <p className="text-sm text-[#5E667A]">
                Recommended for {activeGoal.shortLabel}: <strong>{SCOPE_OPTIONS.find((s) => s.id === activeGoal.defaultScope)?.label}</strong>
              </p>
            </div>

            <div className="space-y-2.5">
              {SCOPE_OPTIONS.map((s) => {
                const daysForChoice = minuteObj.daysMap[s.id] || 90;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setScope(s.id);
                      setStep(4);
                    }}
                    className="w-full rounded-xl border border-[#E4DDD0] hover:border-[#16213E] bg-[#FAF6F0]/60 hover:bg-[#FAF6F0] p-4 text-left transition-all flex items-center justify-between gap-3 touch-manipulation"
                  >
                    <div>
                      <div className="font-bold text-base text-[#16213E]">{s.label}</div>
                      <div className="text-xs text-[#5E667A] mt-0.5">
                        {s.sub} · {daysForChoice}-day balanced schedule
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#5E667A] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== STEP 4: TRANSLATION ==================== */}
        {step === 4 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-6">
            <div className="space-y-2 text-center max-w-xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#16213E] leading-tight">
                Which Bible Translation Do You Prefer?
              </h2>
              <p className="text-sm text-[#5E667A]">
                Every Scripture passage in your printable binder is verified word-for-word from the public-domain text.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {TRANSLATIONS.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    setTranslation(tr.id);
                    setStep(5);
                  }}
                  className="rounded-xl border border-[#E4DDD0] hover:border-[#16213E] bg-[#FAF6F0]/60 hover:bg-[#FAF6F0] p-5 text-left transition-all space-y-1.5 touch-manipulation"
                >
                  <div className="font-bold text-base text-[#16213E]">{tr.label}</div>
                  <div className="text-xs text-[#5E667A] leading-relaxed">{tr.sub}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ==================== STEP 5: PERSONALIZE & CAPTURE EMAIL ==================== */}
        {step === 5 && (
          <form
            onSubmit={handleBuildRoadmap}
            className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-5 max-w-xl mx-auto"
          >
            <div className="space-y-2 text-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#16213E] leading-tight">
                Your Custom {computedDays}-Day Study Plan Is Ready to Build
              </h2>
              <p className="text-sm text-[#5E667A]">
                Enter your first name (for your printable cover page) and email so we can save your personalized roadmap.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="quiz-name" className="block text-xs font-bold text-[#2B3A55] mb-1">
                  First Name (printed on your binder cover)
                </label>
                <input
                  id="quiz-name"
                  type="text"
                  maxLength={40}
                  value={readerName}
                  onChange={(e) => setReaderName(e.target.value)}
                  placeholder="For example: Rachel, Mark, Hannah"
                  className="w-full rounded-xl border border-[#BFB39C] bg-white px-4 py-3 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="quiz-email" className="block text-xs font-bold text-[#2B3A55] mb-1">
                  Email Address
                </label>
                <input
                  id="quiz-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full rounded-xl border border-[#BFB39C] bg-white px-4 py-3 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-6 py-4 shadow-md transition-colors touch-manipulation"
            >
              <BookOpen className="w-5 h-5 text-[#E9C46A]" />
              Build My Custom Study Plan
            </button>
          </form>
        )}

        {/* ==================== STEP 6: BUILDING PERSONALIZED PLAN ==================== */}
        {step === 6 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-8 md:p-12 shadow-sm text-center space-y-4 max-w-lg mx-auto">
            <BookOpen className="w-10 h-10 text-[#14533C] animate-pulse mx-auto" />
            <h2 className="text-2xl font-bold text-[#16213E]">
              Building {possessiveName} Personalized {computedDays}-Day Bible Plan...
            </h2>
            <p className="text-sm text-[#5E667A]">
              Balancing chapters by exact word count and pulling verified {translation} Scripture promises for {activeGoal.shortLabel}...
            </p>
          </div>
        )}

        {/* ==================== STEP 7: RESULTS + $9 BINDER + $17 KIDS BUMP (OR UNLOCKED DOWNLOADS!) ==================== */}
        {step === 7 && (
          <div className="space-y-6">
            {loadingOrder ? (
              <div className="bg-white rounded-2xl border border-[#E4DDD0] p-10 text-center">
                <p className="text-base font-semibold text-[#16213E]">
                  Preparing your printable Bible study binder...
                </p>
              </div>
            ) : isPaid ? (
              /* INSTANT UNLOCKED DOWNLOADS + $1 7-DAY CLUB TRIAL OTO */
              <>
                <div className="bg-white rounded-2xl border-2 border-[#14533C] p-6 md:p-8 shadow-md space-y-5">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-[#14533C]">
                    <CheckCircle2 className="w-4 h-4" />
                    Unlocked · Instant Printable PDF Downloads Ready
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#16213E]">
                    {possessiveName} Complete 66-Book Bible Study Binder Is Ready
                  </h1>
                  <p className="text-sm text-[#5E667A]">
                    Download and print at home on standard US Letter paper, or save to your tablet. We also emailed this permanent download link to {order?.email || email}.
                  </p>

                  <div className="flex flex-wrap gap-3">
                    {downloads?.binderUrl && (
                      <a
                        href={`${downloads.binderUrl}?download=1&name=complete-66-book-bible-study-binder.pdf`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-6 py-3.5 shadow"
                      >
                        <Download className="w-4 h-4 text-[#E9C46A]" />
                        Download 8-Page Study Binder (PDF)
                      </a>
                    )}
                    {downloads?.kidsPackUrl && (
                      <a
                        href={`${downloads.kidsPackUrl}?download=1&name=kids-family-bible-activity-pack.pdf`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#14533C] hover:bg-[#10422F] text-white font-bold text-sm px-6 py-3.5 shadow"
                      >
                        <Download className="w-4 h-4 text-[#E9C46A]" />
                        Download 6-Page Kids &amp; Family Pack (PDF)
                      </a>
                    )}
                  </div>
                </div>

                {/* ONE-TIME POST-PURCHASE UPSELL: $1 7-DAY TRIAL TO VERBATIM SCRIPTURE SONGS CLUB */}
                <div className="bg-white rounded-2xl border-2 border-[#C88A18] p-6 md:p-8 shadow-md space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#C88A18]/20 text-[#16213E]">
                        Reader-Only Companion Offer
                      </span>
                      <h2 className="text-xl sm:text-2xl font-bold text-[#16213E]">
                        Pair Your Reading Plan With Word-for-Word Sung Scripture for $1 Today
                      </h2>
                      <p className="text-sm text-[#5E667A] leading-relaxed">
                        Try the full 52-week library of unaltered World English Bible &amp; KJV Scripture songs and weekly animated Bible episodes for <strong>$1 for 7 days</strong>, then $39/year ($3.25/mo). Cancel anytime in one click.
                      </p>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-3xl font-extrabold text-[#14533C]">$1.00</div>
                      <div className="text-xs text-[#5E667A]">for 7 full days</div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 space-y-2">
                    <p className="text-xs font-bold text-[#16213E]">
                      Hear a real verbatim track ({SAMPLE_SHOWCASE.verbatimSongs[0].title}):
                    </p>
                    <audio
                      controls
                      preload="none"
                      src={SAMPLE_SHOWCASE.verbatimSongs[0].audioUrl}
                      className="w-full h-10"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={clubBusy}
                      onClick={handleStartDollarClubTrial}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-7 py-4 shadow-md transition-colors disabled:opacity-50"
                    >
                      <Music className="w-5 h-5 text-[#E9C46A]" />
                      {clubBusy ? 'Opening Checkout...' : 'Start 7-Day Full Access for $1 Today'}
                    </button>
                    <Link
                      href="/song?from=/study"
                      className="text-xs font-bold text-[#14533C] underline underline-offset-2"
                    >
                      Or make a custom Bible prayer song for someone you love (free 30s preview)
                    </Link>
                  </div>
                </div>
              </>
            ) : (
              /* FREE PERSONALIZED ROADMAP PREVIEW + $9 BINDER & $17 ORDER BUMP */
              <>
                {preview && (
                  <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-7 shadow-sm space-y-5">
                    <div className="space-y-1">
                      <h1 className="text-2xl sm:text-3xl font-bold text-[#16213E]">
                        {possessiveName} Custom {preview.days}-Day {preview.scopeLabel} Plan
                      </h1>
                      <p className="text-sm text-[#5E667A]">
                        Focus: <strong>{preview.goal.label}</strong> · About {preview.avgWords.toLocaleString('en-US')} words a day ({preview.avgMinutesLabel}/day, {preview.minChapters === preview.maxChapters ? preview.minChapters : `${preview.minChapters} to ${preview.maxChapters}`} chapters/day)
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 space-y-2">
                        <p className="text-xs font-bold text-[#14533C]">Your First 5 Days Preview</p>
                        <ul className="space-y-1.5 text-sm text-[#16213E]">
                          {preview.firstDays.map((d) => (
                            <li key={d.day} className="flex items-center justify-between gap-2 border-b border-[#E4DDD0]/70 pb-1 last:border-0">
                              <span className="font-bold text-xs text-[#5E667A]">Day {d.day}</span>
                              <span className="font-medium">{d.ref}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 space-y-2.5">
                        <p className="text-xs font-bold text-[#14533C]">Matched Scripture Promises ({order?.translation || translation})</p>
                        {preview.sampleVerses.slice(0, 2).map((v) => (
                          <div key={v.reference} className="text-xs text-[#2B3A55] leading-relaxed">
                            <span className="font-bold text-[#16213E]">{v.reference}: </span>
                            &ldquo;{v.text.slice(0, 150)}{v.text.length > 150 ? '...' : ''}&rdquo;
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {emailSuggestion && (
                  <div className="text-xs text-[#2B3A55] bg-white border border-[#E4DDD0] rounded-xl px-4 py-2.5 flex items-center justify-between">
                    <span>Did you mean <strong>{emailSuggestion}</strong>?</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        setEmail(emailSuggestion);
                        handleBuildRoadmap(e, emailSuggestion);
                      }}
                      className="font-bold text-[#14533C] underline"
                    >
                      Update to {emailSuggestion}
                    </button>
                  </div>
                )}

                {/* $9 FRONT-END STUDY BINDER + $17 KIDS ORDER BUMP */}
                <div id="offer" className="bg-white rounded-2xl border-2 border-[#16213E] p-6 md:p-8 shadow-md space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-2xl font-bold text-[#16213E]">
                        Download {possessiveName} Complete 66-Book Study &amp; Reading Binder
                      </h2>
                      <p className="text-sm text-[#5E667A]">
                        Instant 8-page US Letter printable PDF personalized with your exact {preview?.days || computedDays}-day plan, all 66 Bible books mapped with checkboxes, SOAP verse-mapping study sheets, and a 30-day prayer tracker.
                      </p>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-3xl font-extrabold text-[#16213E]">$9.00</div>
                      <div className="text-xs text-[#5E667A]">One-time instant PDF</div>
                    </div>
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#2B3A55]">
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>Personalized cover &amp; {preview?.days || computedDays}-day balanced reading checklist</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>All 66 Bible books in order (chapters, verses, read times &amp; checkboxes)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>10 curated {order?.translation || translation} verses + SOAP study write-in sheets</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>30-day daily prayer, gratitude &amp; Bible reading habit tracker</span>
                    </li>
                  </ul>

                  {/* One-Click +$17 Order Bump: Kids & Family Activity Pack */}
                  <label
                    className={`block cursor-pointer rounded-xl border-2 p-4 transition-all touch-manipulation ${
                      addKidsBump
                        ? 'border-[#C88A18] bg-[#FAF6F0] shadow-sm'
                        : 'border-dashed border-[#C88A18]/65 bg-[#FAF6F0]/60 hover:bg-[#FAF6F0]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={addKidsBump}
                        onChange={(e) => setAddKidsBump(e.target.checked)}
                        className="mt-1 h-5 w-5 rounded border-[#16213E] accent-[#16213E] shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-sm sm:text-base text-[#16213E] inline-flex items-center gap-1.5">
                            <Gift className="w-4 h-4 text-[#C88A18] shrink-0" />
                            Yes, Add the Kids &amp; Family Bible Activity, Memory Cards &amp; Trivia Pack (+$17.00)
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#C88A18]/20 text-[#16213E]">
                            6 Extra Printable Pages
                          </span>
                        </div>
                        <p className="text-xs text-[#2B3A55] leading-relaxed">
                          Includes 12 cut-out verbatim Scripture memory flashcards, a kids 66-book treasure checklist, 12 family dinner/bedtime Bible story discussion prompts, and a verified Bible trivia night pack with answer key.
                        </p>
                      </div>
                    </div>
                  </label>

                  <button
                    type="button"
                    disabled={checkoutBusy}
                    onClick={handleStudyCheckout}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-lg px-6 py-4 shadow-lg transition-colors touch-manipulation disabled:opacity-50"
                  >
                    <FileText className="w-5 h-5 text-[#E9C46A]" />
                    {checkoutBusy
                      ? 'Opening Secure Checkout...'
                      : addKidsBump
                        ? 'Download Complete Binder + Kids Pack ($26.00)'
                        : 'Download My 8-Page Study Binder ($9.00)'}
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-[#2B3A55] font-medium text-center">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-[#14533C]" />
                      Apple Pay, Google Pay &amp; Card via Stripe
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Download className="w-4 h-4 text-[#14533C]" />
                      Instant PDF download right after checkout
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-4 h-4 text-[#14533C]" />
                      14-day full refund guarantee
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
