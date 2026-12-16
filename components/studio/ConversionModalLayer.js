'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Sparkles,
  Music,
  BookOpen,
  X,
  Check,
  Volume2,
  Square,
  Gift,
  FileText,
  Printer,
  ChevronRight,
} from 'lucide-react';
import {
  BIBLE_STORIES,
  SONG_OCCASIONS,
  SAMPLE_SHOWCASE,
  getStoryConfig,
  getSongOccasionConfig,
  matchStoryContextForPage,
  matchSongContextForPage,
} from '@/lib/studio/config';
import {
  trackStudioGoal,
  captureAttribution,
  getVisitorId,
  isLikelyBotClient,
} from '@/lib/studio/trackClient';

export const CONVERSION_MODAL_EVENT = 'bsa-open-conversion-modal';

const DISMISS_KEY = 'bsa_conv_modal_dismissed_v1';
const CONVERTED_KEY = 'bsa_conv_modal_converted_v1';
const SESSION_SHOWN_KEY = 'bsa_conv_bar_shown_session_v1';
const DISMISS_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

const EXCLUDED_PREFIXES = [
  '/create',
  '/song',
  '/study',
  '/studio',
  '/club',
  '/thanks',
  '/order',
  '/watch',
  '/admin',
  '/privacy',
  '/terms',
  '/about',
];

export function openConversionModal(detail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CONVERSION_MODAL_EVENT, { detail }));
}

function pageContextFor(pathname) {
  const clean = pathname || '/';
  const slug = clean === '/' ? 'home' : clean.replace(/^\/+/, '');
  const niceName =
    slug
      .split('/')
      .pop()
      ?.replace(/-/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Bible Reference';

  const storyCtx = matchStoryContextForPage({
    slug,
    label: niceName,
    returnPath: clean,
  });
  const songCtx = matchSongContextForPage({
    slug,
    label: niceName,
    returnPath: clean,
  });

  if (clean.startsWith('/bible-reading-plan')) {
    return {
      kind: 'reading_plan',
      resourceLabel: 'Custom Bible Reading Plan',
      sheetHeading: 'Email Your Custom Reading Plan & Daily Scripture Songs',
      sheetSub:
        'Keep your reading schedule in your inbox plus two free word-for-word World English Bible songs you can play on walks.',
      barPrompt: 'Want this reading plan emailed to you with free Scripture songs?',
      defaultMode: 'study',
      storyCtx,
      songCtx,
    };
  }

  if (
    /books-of-the-bible|old-testament-books|new-testament-books|bible-statistics|biblical-numbers|twelve-apostles|kings-of-israel|women-of-the-bible|judges-of-israel|major-and-minor-prophets|miracles-of-jesus|parables-of-jesus|gifts-of-the-spirit|how-many-|how-long-/.test(
      clean
    )
  ) {
    return {
      kind: 'study_sheet',
      resourceLabel: `${niceName} Study Sheet`,
      sheetHeading: `Save the ${niceName} Sheet & Free Verbatim Scripture Songs`,
      sheetSub:
        'Get a clean bookmarkable copy of this page in your inbox plus Psalm 23 and Luke 2 sung word-for-word from Scripture.',
      barPrompt: `Take ${niceName} with you or preview a free custom Bible song`,
      defaultMode: 'choose',
      storyCtx,
      songCtx,
    };
  }

  return {
    kind: 'scripture',
    resourceLabel: niceName === 'Home' ? 'Bible Study & Scripture Songs' : `${niceName} Scripture Guide`,
    sheetHeading: 'Hear Scripture Sung Word-for-Word & Get Weekly Verses',
    sheetSub:
      'Listen to Psalm 23 and Luke 2 sung word-for-word from the World English Bible, plus our clean printable study guides.',
    barPrompt: 'Turn this Scripture into a free 30-second song preview or study sheet',
    defaultMode: 'choose',
    storyCtx,
    songCtx,
  };
}

export default function ConversionModalLayer() {
  const pathname = usePathname() || '/';
  const router = useRouter();

  const excluded = EXCLUDED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  const pageCtx = pageContextFor(pathname);
  const [barVisible, setBarVisible] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState('choose'); // 'choose' | 'kids' | 'study' | 'done'
  const [triggerSource, setTriggerSource] = useState('engagement');

  // Dynamic overrides passed by page-specific triggers (e.g., exact reading plan summary)
  const [customResourceLabel, setCustomResourceLabel] = useState('');
  const [customPlanSummary, setCustomPlanSummary] = useState('');

  // Kids 3D Poster & Custom Song Quick Builder state
  const [selectedStoryId, setSelectedStoryId] = useState(pageCtx.storyCtx.storyId);
  const [selectedSongOccId, setSelectedSongOccId] = useState(pageCtx.songCtx.occasionId);
  const [childName, setChildName] = useState('');

  // Study / Reading Plan Email Lead state
  const [email, setEmail] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedEmail, setSavedEmail] = useState('');

  // Inline Verbatim Psalm 23 Song Sample
  const [songPlaying, setSongPlaying] = useState(false);
  const audioRef = useRef(null);
  const shownLoggedRef = useRef(false);
  const autoTriggeredRef = useRef(false);

  // Sync story & song occasion selection when navigating between pages
  useEffect(() => {
    const nextCtx = pageContextFor(pathname);
    setSelectedStoryId(nextCtx.storyCtx.storyId);
    setSelectedSongOccId(nextCtx.songCtx.occasionId);
    setCustomResourceLabel('');
    setCustomPlanSummary('');
    autoTriggeredRef.current = false;
    shownLoggedRef.current = false;
    setBarVisible(false);
  }, [pathname]);

  const isSuppressed = useCallback(() => {
    try {
      if (window.localStorage.getItem(CONVERTED_KEY)) return true;
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) return true;
      if (window.sessionStorage.getItem(SESSION_SHOWN_KEY)) return true;
    } catch {}
    return false;
  }, []);

  const markDismissed = useCallback(() => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  }, []);

  const logModalShown = useCallback(
    (sourceLabel) => {
      if (shownLoggedRef.current || isLikelyBotClient()) return;
      shownLoggedRef.current = true;
      trackStudioGoal('modal_shown', {
        stepId: sourceLabel,
        entryPage: pathname,
        storySlug: selectedStoryId,
        meta: { pageKind: pageCtx.kind },
      });
    },
    [pathname, selectedStoryId, pageCtx.kind]
  );

  // Listen for explicit open events from top ribbon, reading plan tool, cheat-sheet buttons, etc.
  useEffect(() => {
    if (excluded) return undefined;
    const onOpen = (ev) => {
      const d = ev.detail || {};
      const nextMode = d.mode || pageContextFor(pathname).defaultMode || 'choose';
      const nextTrigger = d.trigger || 'button';
      if (d.storyId && BIBLE_STORIES.some((s) => s.id === d.storyId)) {
        setSelectedStoryId(d.storyId);
      }
      if (d.occasionId && SONG_OCCASIONS.some((o) => o.id === d.occasionId)) {
        setSelectedSongOccId(d.occasionId);
      }
      setCustomResourceLabel(d.resourceLabel || '');
      setCustomPlanSummary(d.planSummary || '');
      setTriggerSource(nextTrigger);
      setMode(nextMode);
      setErrorMsg('');
      setBarVisible(false);
      setModalOpen(true);
      logModalShown(nextTrigger);
    };
    window.addEventListener(CONVERSION_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(CONVERSION_MODAL_EVENT, onOpen);
  }, [excluded, pathname, logModalShown]);

  // Google-safe engagement triggers:
  // 1) Compact bottom bar after 8s + light scroll (140px), capped ONCE per session so multi-page readers are never spammed
  // 2) Desktop exit-intent after 10s on page
  useEffect(() => {
    if (excluded || isLikelyBotClient()) return undefined;
    if (isSuppressed()) return undefined;

    const mountedAt = Date.now();
    let scrolledEnough = false;
    let timeReady = false;

    const tryShowBar = () => {
      if (autoTriggeredRef.current || modalOpen || isSuppressed()) return;
      if (scrolledEnough && timeReady) {
        autoTriggeredRef.current = true;
        try {
          window.sessionStorage.setItem(SESSION_SHOWN_KEY, '1');
        } catch {}
        setBarVisible(true);
        setTriggerSource('engagement_bar');
        logModalShown('engagement_bar');
      }
    };

    const timer = setTimeout(() => {
      timeReady = true;
      tryShowBar();
    }, 8000);

    const onScroll = () => {
      const y = window.scrollY || 0;
      const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (y >= 140 || y / docH >= 0.18) {
        scrolledEnough = true;
        tryShowBar();
      }
    };

    const onMouseLeave = (e) => {
      if (autoTriggeredRef.current || modalOpen || isSuppressed()) return;
      if (window.innerWidth < 768) return;
      if (Date.now() - mountedAt < 10000) return;
      if (e.clientY <= 6) {
        autoTriggeredRef.current = true;
        try {
          window.sessionStorage.setItem(SESSION_SHOWN_KEY, '1');
        } catch {}
        setBarVisible(false);
        setMode(pageCtx.defaultMode);
        setTriggerSource('exit_intent');
        setModalOpen(true);
        logModalShown('exit_intent');
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [excluded, modalOpen, isSuppressed, pageCtx.defaultMode, logModalShown]);

  // Close on Escape
  useEffect(() => {
    if (!modalOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (excluded) return null;

  const activeStory = getStoryConfig(selectedStoryId);
  const sampleSong = SAMPLE_SHOWCASE.verbatimSongs[0];
  const resourceLabel = customResourceLabel || pageCtx.resourceLabel;
  const trimmedName = childName.trim().slice(0, 40);

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      setSongPlaying(false);
    }
  }

  function handleDismissBar() {
    setBarVisible(false);
    markDismissed();
  }

  function handleCloseModal() {
    stopAudio();
    setModalOpen(false);
    if (mode !== 'done') markDismissed();
  }

  function handleStep1Pick(nextMode, sourceTag) {
    setErrorMsg('');
    setBarVisible(false);
    setMode(nextMode);
    setModalOpen(true);
    trackStudioGoal('modal_interact', {
      stepId: `${sourceTag}_${nextMode}`,
      entryPage: pathname,
      storySlug: selectedStoryId,
      meta: { nextMode, trigger: sourceTag },
    });
  }

  function handleSongSubmit(e) {
    e.preventDefault();
    const p = new URLSearchParams({
      occ: selectedSongOccId,
      from: pathname,
    });
    if (trimmedName) p.set('name', trimmedName);
    trackStudioGoal('cta_click', {
      stepId: trimmedName ? 'modal_song_name' : 'modal_song_start',
      entryPage: pathname,
      occasion: selectedSongOccId,
      meta: { hasTypedName: Boolean(trimmedName), trigger: triggerSource, productType: 'song' },
    });
    try {
      window.localStorage.setItem(CONVERTED_KEY, '1');
    } catch {}
    stopAudio();
    setModalOpen(false);
    router.push(`/song?${p.toString()}`);
  }

  function handleKidsSubmit(e) {
    e.preventDefault();
    const p = new URLSearchParams({
      story: selectedStoryId,
      occ: pageCtx.storyCtx.occasionId,
      from: pathname,
    });
    if (trimmedName) {
      p.set('name', trimmedName);
      p.set('step', '2');
    }
    trackStudioGoal('cta_click', {
      stepId: trimmedName ? 'modal_kids_magic_name' : 'modal_kids_start',
      entryPage: pathname,
      storySlug: selectedStoryId,
      occasion: pageCtx.storyCtx.occasionId,
      meta: { hasTypedName: Boolean(trimmedName), trigger: triggerSource },
    });
    try {
      window.localStorage.setItem(CONVERTED_KEY, '1');
    } catch {}
    stopAudio();
    setModalOpen(false);
    router.push(`/create?${p.toString()}`);
  }

  async function handleStudyEmailSubmit(e, overrideEmail) {
    e?.preventDefault();
    setErrorMsg('');
    const targetEmail = (overrideEmail || email).trim();
    if (!targetEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    setSubmitting(true);
    try {
      const attr = captureAttribution({ entry_page: pathname });
      const res = await fetch('/api/studio/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: targetEmail,
          source: `modal_${pageCtx.kind}_${triggerSource}`,
          entryPage: pathname,
          resourceLabel,
          planSummary: customPlanSummary,
          visitorId: getVisitorId(),
          storySlug: selectedStoryId,
          attribution: attr,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) {
        throw new Error(d?.error || 'Could not save your email. Please check the address and try again.');
      }
      if (d.emailSuggestion && !overrideEmail) {
        setEmailSuggestion(d.emailSuggestion);
      } else {
        setEmailSuggestion(null);
      }
      setSavedEmail(d.email || targetEmail);
      try {
        window.localStorage.setItem(CONVERTED_KEY, '1');
      } catch {}
      trackStudioGoal('modal_lead', {
        stepId: `modal_${pageCtx.kind}`,
        entryPage: pathname,
        storySlug: selectedStoryId,
        skipServer: true, // server already logged modal_lead
      });
      setMode('done');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function toggleSampleSong() {
    const el = audioRef.current;
    if (!el) return;
    if (songPlaying) {
      el.pause();
      setSongPlaying(false);
    } else {
      trackStudioGoal('modal_interact', {
        stepId: 'modal_play_psalm23',
        entryPage: pathname,
        storySlug: selectedStoryId,
      });
      el.play()
        .then(() => setSongPlaying(true))
        .catch(() => {});
    }
  }

  return (
    <>
      <audio
        ref={audioRef}
        src={sampleSong.audioUrl}
        preload="none"
        onEnded={() => setSongPlaying(false)}
      />

      {/* 1. Compact Google-Safe Mobile/Desktop Engagement Bottom Sheet (Two-Step Micro-Commitment) */}
      {barVisible && !modalOpen && (
        <div
          role="region"
          aria-label="Quick Bible Keepsake & Study Options"
          className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-4 sm:pb-4 pointer-events-none"
        >
          <div className="pointer-events-auto max-w-2xl mx-auto rounded-2xl border-2 border-[#16213E]/20 bg-[#FAF6F0] text-[#16213E] shadow-2xl p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#16213E] text-[#E9C46A] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <p className="text-xs sm:text-sm font-bold text-[#16213E] leading-snug">
                  {pageCtx.barPrompt}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDismissBar}
                aria-label="Close bar"
                className="rounded-lg p-1 text-[#5E667A] hover:text-[#16213E] hover:bg-[#E4DDD0]/60 touch-manipulation shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  toggleSampleSong();
                  if (!songPlaying) {
                    trackStudioGoal('modal_interact', {
                      stepId: 'bar_live_audio_play',
                      entryPage: pathname,
                      storySlug: selectedStoryId,
                    });
                  }
                }}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#14533C] hover:bg-[#10422F] text-white px-3.5 py-2.5 text-left transition-colors touch-manipulation"
              >
                <span className="flex items-center gap-2 min-w-0">
                  {songPlaying ? (
                    <Square className="w-4 h-4 fill-current text-[#E9C46A] shrink-0" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#E9C46A] shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-xs font-bold leading-tight">
                      {songPlaying ? 'Playing Psalm 23 (Tap to Pause)' : 'Hear Psalm 23 Sung Word-for-Word'}
                    </span>
                    <span className="block text-[11px] text-[#E9C46A] truncate">
                      1-tap live audio · Full library $1 for 7 days
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#E9C46A] shrink-0" />
              </button>

              {pageCtx.kind === 'study_sheet' || pageCtx.kind === 'reading_plan' ? (
                <Link
                  href={`/study?from=${encodeURIComponent(pathname)}`}
                  prefetch={false}
                  rel="nofollow"
                  onClick={() => {
                    trackStudioGoal('modal_interact', {
                      stepId: 'bar_study_quiz',
                      entryPage: pathname,
                    });
                    setBarVisible(false);
                  }}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white px-3.5 py-2.5 text-left transition-colors touch-manipulation"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <BookOpen className="w-4 h-4 text-[#E9C46A] shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold leading-tight">
                        30-Second Bible Plan Quiz
                      </span>
                      <span className="block text-[11px] text-[#E9C46A] truncate">
                        Custom schedule + 66-book binder ($9)
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#E9C46A] shrink-0" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStep1Pick('song', 'bar')}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white px-3.5 py-2.5 text-left transition-colors touch-manipulation"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Music className="w-4 h-4 text-[#E9C46A] shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold leading-tight">
                        Hear a Loved One&apos;s Name Sung
                      </span>
                      <span className="block text-[11px] text-[#E9C46A] truncate">
                        Free 30-second custom Bible song preview
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#E9C46A] shrink-0" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Persistent Subtle Floating Teaser Pill (non-blocking, always reachable after reading) */}
      {!barVisible && !modalOpen && (
        <button
          type="button"
          onClick={() => {
            setMode(pageCtx.defaultMode);
            setTriggerSource('teaser_pill');
            setModalOpen(true);
            logModalShown('teaser_pill');
            trackStudioGoal('modal_interact', {
              stepId: 'teaser_pill_open',
              entryPage: pathname,
              storySlug: selectedStoryId,
            });
          }}
          className="fixed right-3 bottom-3 sm:right-5 sm:bottom-5 z-30 inline-flex items-center gap-2 rounded-full bg-[#16213E] hover:bg-[#22325C] text-white border border-[#E9C46A]/50 px-3.5 py-2.5 text-xs font-bold shadow-lg transition-transform hover:scale-[1.02] touch-manipulation"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#E9C46A] shrink-0" />
          <span className="hidden sm:inline">Free 3D Poster &amp; Verse Songs</span>
          <span className="sm:hidden">Free Poster &amp; Songs</span>
        </button>
      )}

      {/* 3. Focused Two-Step Conversion Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bible Says About Keepsake & Study Options"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1222]/65 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
        >
          <div className="relative w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-[#E4DDD0] bg-[#FAF6F0] text-[#16213E] shadow-2xl max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 z-10 rounded-lg p-1.5 text-[#5E667A] hover:text-[#16213E] hover:bg-[#E4DDD0]/70 touch-manipulation"
            >
              <X className="w-5 h-5" />
            </button>

            {/* STEP 1: TWO-STEP MICRO-COMMITMENT CHOICE */}
            {mode === 'choose' && (
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-3.5 pr-7">
                  <img
                    src={SAMPLE_SHOWCASE.samplePosterUrl}
                    alt="Sample 3D Bible Movie Poster"
                    className="w-14 h-20 rounded-xl object-cover border border-[#C9BFA9] shadow-sm shrink-0 bg-[#16213E]"
                  />
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-[#16213E] leading-tight text-balance">
                      Who Are You Reading Scripture For Today?
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E667A]">
                      Pick one option below for a free custom keepsake or printable study sheet.
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => handleStep1Pick('song', 'modal_choose')}
                    className="w-full rounded-xl border-2 border-[#16213E] bg-white hover:bg-[#F2ECE1]/60 p-4 text-left transition-colors flex items-center justify-between gap-3 touch-manipulation"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-bold text-base text-[#16213E]">
                        <Music className="w-4 h-4 text-[#C88A18] shrink-0" />
                        Custom Bible Prayer Song for someone you love
                      </div>
                      <p className="text-xs text-[#5E667A] leading-relaxed">
                        Hear their exact name &amp; a Bible promise sung in a free 30-second vocal preview (no card needed).
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#16213E] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStep1Pick('kids', 'modal_choose')}
                    className="w-full rounded-xl border border-[#D5CEC0] bg-white hover:border-[#16213E]/50 hover:bg-[#F2ECE1]/50 p-4 text-left transition-colors flex items-center justify-between gap-3 touch-manipulation"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-bold text-base text-[#16213E]">
                        <Gift className="w-4 h-4 text-[#C88A18] shrink-0" />
                        3D Bible Movie Poster for a child or grandchild
                      </div>
                      <p className="text-xs text-[#5E667A] leading-relaxed">
                        Preview their name inside a free 3D animated Bible movie poster (photo or 3-tap lookalike).
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#5E667A] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStep1Pick('study', 'modal_choose')}
                    className="w-full rounded-xl border border-[#D5CEC0] bg-white hover:border-[#16213E]/50 hover:bg-[#F2ECE1]/50 p-4 text-left transition-colors flex items-center justify-between gap-3 touch-manipulation"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-bold text-base text-[#16213E]">
                        <BookOpen className="w-4 h-4 text-[#14533C] shrink-0" />
                        My own Bible study &amp; listening
                      </div>
                      <p className="text-xs text-[#5E667A] leading-relaxed">
                        Get this page&apos;s free study sheet by email plus two free word-for-word World English Bible songs.
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#5E667A] shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2S: CUSTOM BIBLE PRAYER SONG 30-SECOND PREVIEW QUICK STARTER */}
            {mode === 'song' && (
              <form onSubmit={handleSongSubmit} className="p-5 sm:p-6 space-y-4">
                <div className="space-y-1.5 pr-7">
                  <h2 className="text-xl font-bold text-[#16213E] leading-tight text-balance">
                    Hear {trimmedName ? `${trimmedName}'s` : 'Their'} Name Sung in a Custom Bible Prayer Song
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E667A] leading-relaxed">
                    Free 30-second vocal preview anchored to {getSongOccasionConfig(selectedSongOccId).defaultVerseRef}. Ready to listen in ~30 seconds.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#2B3A55]">
                    1. Pick the prayer or occasion
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SONG_OCCASIONS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setSelectedSongOccId(o.id)}
                        className={`px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors touch-manipulation ${
                          selectedSongOccId === o.id
                            ? 'bg-[#16213E] text-white border-[#16213E]'
                            : 'bg-white text-[#2B3A55] border-[#D5CEC0] hover:bg-[#F2ECE1]'
                        }`}
                      >
                        {o.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="modal-song-name" className="block text-xs font-bold text-[#2B3A55]">
                    2. Enter their first name (spouse, child, parent, friend, or yourself)
                  </label>
                  <input
                    id="modal-song-name"
                    type="text"
                    required
                    autoFocus
                    maxLength={40}
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="For example: Sarah, Mom, Caleb, David"
                    className="w-full rounded-xl border border-[#BFB39C] bg-white px-4 py-3 text-base text-[#16213E] placeholder:text-[#8A90A0] focus:border-[#16213E] focus:outline-none focus:ring-2 focus:ring-[#16213E]/15"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-5 py-3.5 shadow-md transition-colors touch-manipulation"
                >
                  <Music className="w-4 h-4 text-[#E9C46A]" />
                  {trimmedName ? `Hear ${trimmedName}'s Free 30s Song Preview` : 'Create Free 30-Second Song Preview'}
                </button>

                <p className="text-[11px] font-semibold text-[#14533C] text-center">
                  No card required · Full 3-minute song MP3 &amp; gift link unlocks for $24.90 only if you love it
                </p>

                <div className="pt-2 border-t border-[#E4DDD0] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => handleStep1Pick('kids', 'modal_switch')}
                    className="font-semibold text-[#5E667A] hover:text-[#16213E] underline underline-offset-2"
                  >
                    Make a 3D kids movie poster
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStep1Pick('study', 'modal_switch')}
                    className="font-semibold text-[#5E667A] hover:text-[#16213E] underline underline-offset-2"
                  >
                    Email printable study sheet
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2A: KIDS 3D MOVIE POSTER QUICK STARTER */}
            {mode === 'kids' && (
              <form onSubmit={handleKidsSubmit} className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-3.5 pr-7">
                  <img
                    src={SAMPLE_SHOWCASE.samplePosterUrl}
                    alt="Sample 3D Bible Movie Poster"
                    className="w-16 h-24 rounded-xl object-cover border-2 border-[#E9C46A] shadow shrink-0 bg-[#16213E]"
                  />
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-[#16213E] leading-tight text-balance">
                      Preview {trimmedName ? `${trimmedName}'s` : 'a Free'} 3D Bible Movie Poster
                    </h2>
                    <p className="text-xs text-[#5E667A] leading-relaxed">
                      Poster title: <strong>{trimmedName || 'Caleb'}: {activeStory.posterSuffix}</strong> ({activeStory.scriptureRef})
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#2B3A55]">
                    1. Pick their Bible adventure
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {BIBLE_STORIES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedStoryId(s.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors touch-manipulation ${
                          selectedStoryId === s.id
                            ? 'bg-[#16213E] text-white border-[#16213E]'
                            : 'bg-white text-[#2B3A55] border-[#D5CEC0] hover:bg-[#F2ECE1]'
                        }`}
                      >
                        {s.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="modal-child-name" className="block text-xs font-bold text-[#2B3A55]">
                    2. Enter child or grandchild&apos;s first name
                  </label>
                  <input
                    id="modal-child-name"
                    type="text"
                    required
                    autoFocus
                    maxLength={40}
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="For example: Caleb, Hannah, Noah, Mia"
                    className="w-full rounded-xl border border-[#BFB39C] bg-white px-4 py-3 text-base text-[#16213E] placeholder:text-[#8A90A0] focus:border-[#16213E] focus:outline-none focus:ring-2 focus:ring-[#16213E]/15"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-5 py-3.5 shadow-md transition-colors touch-manipulation"
                >
                  <Sparkles className="w-4 h-4 text-[#E9C46A]" />
                  {trimmedName ? `See ${trimmedName}'s Free 3D Poster` : 'Continue to Free 3D Poster'}
                </button>

                <p className="text-[11px] font-semibold text-[#14533C] text-center">
                  Upload 1 photo or use our 3-tap lookalike (no photo required) · Instant printable Golden Gift Ticket available
                </p>

                <div className="pt-2 border-t border-[#E4DDD0] text-center">
                  <button
                    type="button"
                    onClick={() => handleStep1Pick('study', 'modal_switch')}
                    className="text-xs font-semibold text-[#5E667A] hover:text-[#16213E] underline underline-offset-2"
                  >
                    Reading for yourself instead? Hear Psalm 23 sung word-for-word
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2B: ADULT STUDY SHEET / READING PLAN + VERBATIM SCRIPTURE SONGS */}
            {mode === 'study' && (
              <div className="p-5 sm:p-6 space-y-4">
                <div className="space-y-1.5 pr-7">
                  <h2 className="text-xl font-bold text-[#16213E] leading-tight text-balance">
                    {customResourceLabel
                      ? `Email Your ${customResourceLabel} & Free Scripture Songs`
                      : pageCtx.sheetHeading}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E667A] leading-relaxed">
                    {pageCtx.sheetSub}
                  </p>
                </div>

                {/* Instant 1-tap verbatim Scripture song sample right inside the modal */}
                <div className="rounded-xl border border-[#D8CEBE] bg-white p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#16213E] truncate">
                      {sampleSong.title}
                    </div>
                    <div className="text-[11px] text-[#5E667A]">
                      Unaltered World English Bible passage set to acoustic music
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleSampleSong}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#14533C] hover:bg-[#10422F] text-white font-bold text-xs px-3 py-2 shrink-0 touch-manipulation"
                  >
                    {songPlaying ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        Play Sample
                      </>
                    )}
                  </button>
                </div>

                {errorMsg && (
                  <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleStudyEmailSubmit} className="space-y-2.5">
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.email@example.com"
                    className="w-full rounded-xl border border-[#BFB39C] bg-white px-4 py-3 text-base text-[#16213E] placeholder:text-[#8A90A0] focus:border-[#16213E] focus:outline-none focus:ring-2 focus:ring-[#16213E]/15"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-5 py-3.5 shadow-md transition-colors touch-manipulation disabled:opacity-50"
                  >
                    <FileText className="w-4 h-4 text-[#E9C46A]" />
                    {submitting ? 'Sending...' : 'Email My Free Sheet & Songs'}
                  </button>
                  {emailSuggestion && (
                    <div className="text-xs text-[#2B3A55] bg-white border border-[#E4DDD0] rounded-lg px-3 py-2 flex items-center justify-between">
                      <span>Did you mean <strong>{emailSuggestion}</strong>?</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          setEmail(emailSuggestion);
                          handleStudyEmailSubmit(e, emailSuggestion);
                        }}
                        className="font-bold text-[#14533C] underline"
                      >
                        Use {emailSuggestion}
                      </button>
                    </div>
                  )}
                </form>

                <div className="pt-2 border-t border-[#E4DDD0] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#5E667A]">Free, unsubscribe in 1 click.</span>
                  <button
                    type="button"
                    onClick={() => handleStep1Pick('kids', 'modal_switch')}
                    className="font-bold text-[#16213E] hover:text-[#14533C] underline underline-offset-2"
                  >
                    Make a free 3D kids Bible poster instead
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: INSTANT CONFIRMATION + SCRIPTURE SONGS CLUB OFFER */}
            {mode === 'done' && (
              <div className="p-5 sm:p-6 space-y-5">
                <div className="space-y-2 pr-7">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-[#14533C]">
                    <Check className="w-3.5 h-3.5" />
                    Sent to {savedEmail}
                  </div>
                  <h2 className="text-xl font-bold text-[#16213E] leading-tight">
                    Your {resourceLabel} Is On Its Way
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E667A] leading-relaxed">
                    Want the full library of word-for-word Scripture songs and 52 weekly animated Bible stories for your walks, commutes, and family reading?
                  </p>
                </div>

                <div className="rounded-xl border-2 border-[#16213E] bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-base text-[#16213E]">
                        Scripture Songs &amp; Stories Club
                      </div>
                      <p className="text-xs text-[#5E667A] mt-0.5">
                        Word-for-word WEB &amp; KJV Scripture songs + weekly animated Bible episodes, shareable across family devices.
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-lg font-extrabold text-[#14533C]">$39/yr</div>
                      <div className="text-[11px] text-[#5E667A]">$3.25/mo</div>
                    </div>
                  </div>

                  <Link
                    href={`/club?from=${encodeURIComponent(pathname)}`}
                    onClick={() => {
                      trackStudioGoal('cta_click', {
                        stepId: 'modal_done_club',
                        entryPage: pathname,
                        storySlug: selectedStoryId,
                      });
                      stopAudio();
                      setModalOpen(false);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-3 shadow transition-colors"
                  >
                    <Music className="w-4 h-4 text-[#E9C46A]" />
                    Try Full Song Library ($1 for 7 Days)
                  </Link>
                </div>

                <Link
                  href={`/study?from=${encodeURIComponent(pathname)}`}
                  prefetch={false}
                  rel="nofollow"
                  onClick={() => {
                    stopAudio();
                    setModalOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#16213E]/25 bg-white hover:bg-[#F2ECE1] text-[#16213E] font-bold text-xs px-4 py-2.5 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-[#14533C]" />
                  Build My 8-Page 66-Book Study Binder ($9 Printable PDF)
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseModal();
                      window.print();
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#2B3A55] hover:text-[#16213E]"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print this page now
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStep1Pick('kids', 'modal_done_kids')}
                    className="font-bold text-[#14533C] underline underline-offset-2"
                  >
                    Also preview a free 3D kids Bible poster
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
