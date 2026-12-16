'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Music,
  Play,
  Pause,
  Lock,
  Check,
  Sparkles,
  ShieldCheck,
  Heart,
  Volume2,
  Square,
  Download,
  Share2,
  Film,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import {
  SONG_OCCASIONS,
  SONG_STYLES,
  SAMPLE_SHOWCASE,
  getSongOccasionConfig,
  getSongStyleConfig,
} from '@/lib/studio/config';
import {
  trackStudioGoal,
  captureAttribution,
  getVisitorId,
  isLikelyBotClient,
} from '@/lib/studio/trackClient';

const SONG_STORAGE_KEY = 'bsa_active_song_order';
const RELATIONSHIPS = ['Child / Grandchild', 'Spouse', 'Mom / Dad', 'Friend', 'Myself'];
const CUTOFF_SECONDS = 30;

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function SongFunnel({ initialQuery = {} }) {
  const initOcc = SONG_OCCASIONS.some((o) => o.id === initialQuery.occ)
    ? initialQuery.occ
    : 'encouragement';
  const initStyle = SONG_STYLES.some((s) => s.id === initialQuery.style)
    ? initialQuery.style
    : 'warm_acoustic';
  const initOccCfg = getSongOccasionConfig(initOcc);

  const [step, setStep] = useState(1); // 1 = intake, 2 = composing, 3 = 30s cutoff preview & unlock
  const [recipientName, setRecipientName] = useState(initialQuery.name || '');
  const [relationship, setRelationship] = useState(
    initOcc === 'child_blessing'
      ? 'Child / Grandchild'
      : initOcc === 'love_marriage'
        ? 'Spouse'
        : 'Friend'
  );
  const [occasionId, setOccasionId] = useState(initOcc);
  const [styleId, setStyleId] = useState(initStyle);
  const [verseRef, setVerseRef] = useState(initialQuery.verse || initOccCfg.defaultVerseRef);
  const [verseTouched, setVerseTouched] = useState(Boolean(initialQuery.verse));
  const [personalNote, setPersonalNote] = useState('');
  const [giverName, setGiverName] = useState(initOccCfg.defaultGiver);
  const [giverTouched, setGiverTouched] = useState(false);

  // Order & Song Preview State
  const [order, setOrder] = useState(null);
  const [songState, setSongState] = useState('idle'); // idle | writing | composing | ready | failed
  const [composePct, setComposePct] = useState(10);
  const [songTitle, setSongTitle] = useState('');
  const [lyricsPreview, setLyricsPreview] = useState('');
  const [previewAudioUrl, setPreviewAudioUrl] = useState(null);
  const [estimatedTotalSec, setEstimatedTotalSec] = useState(175);
  const [isPaid, setIsPaid] = useState(false);
  const [fullAudioUrl, setFullAudioUrl] = useState(null);
  const [fullLyrics, setFullLyrics] = useState(null);
  const [watchUrl, setWatchUrl] = useState(null);
  const [orderUrl, setOrderUrl] = useState(null);

  // 30-Second Cliffhanger Player State
  const previewAudioRef = useRef(null);
  const sampleAudioRef = useRef(null);
  const [samplePlaying, setSamplePlaying] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);
  const [hitCutoff, setHitCutoff] = useState(false);

  // Email & Checkout Bump State
  const [email, setEmail] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState(null);
  const [emailSaved, setEmailSaved] = useState(false);
  const [emailSaving, setEmailSaving] = useState(false);
  const [addVideoBump, setAddVideoBump] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedGift, setCopiedGift] = useState(false);

  const startedTracked = useRef(false);
  const unlockRef = useRef(null);

  const occCfg = getSongOccasionConfig(occasionId);
  const styleCfg = getSongStyleConfig(styleId);
  const displayRecipient = recipientName.trim() || 'Your Loved One';

  useEffect(() => {
    if (!verseTouched) setVerseRef(occCfg.defaultVerseRef);
    if (!giverTouched) setGiverName(occCfg.defaultGiver);
  }, [occCfg, verseTouched, giverTouched]);

  function hydrateSongResponse(d) {
    if (!d?.ok) return;
    if (d.order) {
      setOrder(d.order);
      if (d.order.recipientName) setRecipientName(d.order.recipientName);
      if (d.order.relationship) setRelationship(d.order.relationship);
      if (d.order.occasionId) setOccasionId(d.order.occasionId);
      if (d.order.styleId) setStyleId(d.order.styleId);
      if (d.order.verseRef) {
        setVerseRef(d.order.verseRef);
        setVerseTouched(true);
      }
      if (d.order.email) {
        setEmail(d.order.email);
        setEmailSaved(true);
      }
    }
    if (d.songTitle) setSongTitle(d.songTitle);
    if (d.lyricsPreview) setLyricsPreview(d.lyricsPreview);
    if (d.previewAudioUrl) setPreviewAudioUrl(d.previewAudioUrl);
    if (d.estimatedTotalSec) setEstimatedTotalSec(d.estimatedTotalSec);
    setIsPaid(Boolean(d.isPaid));
    if (d.fullAudioUrl) setFullAudioUrl(d.fullAudioUrl);
    if (d.fullLyrics) setFullLyrics(d.fullLyrics);
    if (d.watchUrl) setWatchUrl(d.watchUrl);
    if (d.orderUrl) setOrderUrl(d.orderUrl);

    if (d.state === 'ready' || d.isPaid) {
      setSongState('ready');
      setStep(3);
    } else if (d.state === 'composing') {
      setSongState('composing');
      setStep(2);
    } else if (d.state === 'failed') {
      setSongState('failed');
      setStep(2);
    }
  }

  // Capture attribution, bot-safe start tracking, and resume saved preview if ?resume=
  useEffect(() => {
    const attr = captureAttribution({
      occ: initOcc,
      ...(initialQuery.from ? { entry_page: initialQuery.from } : {}),
      ...(initialQuery.verse ? { verse_ref: initialQuery.verse } : {}),
    });

    if (!startedTracked.current && !isLikelyBotClient()) {
      const fire = () => {
        if (startedTracked.current) return;
        startedTracked.current = true;
        trackStudioGoal('studio_start', {
          stepId: 'song_landing',
          occasion: initOcc,
          entryPage: attr.entry_page || '/song',
          meta: { productType: 'song' },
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

  useEffect(() => {
    const resumeId = initialQuery.resume;
    const resumeToken = initialQuery.k;
    if (resumeId && resumeToken) {
      fetch(`/api/studio/song-preview?order=${encodeURIComponent(resumeId)}&token=${encodeURIComponent(resumeToken)}`)
        .then((r) => r.json())
        .then((d) => hydrateSongResponse(d))
        .catch(() => {});
      return;
    }
    if (!initialQuery.name && !initialQuery.from) {
      try {
        const saved = JSON.parse(window.localStorage.getItem(SONG_STORAGE_KEY) || 'null');
        if (saved?.id && saved?.token) {
          fetch(`/api/studio/song-preview?order=${encodeURIComponent(saved.id)}&token=${encodeURIComponent(saved.token)}`)
            .then((r) => r.json())
            .then((d) => {
              if (d?.ok && (d.state === 'ready' || d.state === 'composing')) {
                hydrateSongResponse(d);
              }
            })
            .catch(() => {});
        }
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Creeping progress bar during Lyria 3.5 composition (~25 to 40s)
  useEffect(() => {
    if (songState !== 'composing') return undefined;
    setComposePct(14);
    const iv = setInterval(() => {
      setComposePct((p) => {
        if (p >= 96) return 96;
        return Math.min(96, p + (p < 65 ? 5 : p < 85 ? 2 : 1));
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [songState]);

  // Poll /api/studio/song-preview while composing
  useEffect(() => {
    if (songState !== 'composing' || !order?.id || !order?.token) return undefined;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(
          `/api/studio/song-preview?order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.token)}`
        );
        const d = await res.json();
        if (cancelled || !d?.ok) return;
        if (d.state === 'ready' || d.isPaid) {
          setComposePct(100);
          hydrateSongResponse(d);
          trackStudioGoal('song_preview', {
            orderId: order.id,
            stepId: occasionId,
            occasion: occasionId,
            skipServer: true, // server already logged song_preview
          });
        } else if (d.state === 'failed') {
          setSongState('failed');
        }
      } catch {}
    };
    const iv = setInterval(poll, 2400);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songState, order?.id, order?.token]);

  async function handleStartSongPreview(e) {
    e?.preventDefault();
    setErrorMsg('');
    if (!recipientName.trim()) {
      setErrorMsg('Please enter the first name of the person this song is for.');
      return;
    }
    if (sampleAudioRef.current) {
      sampleAudioRef.current.pause();
      setSamplePlaying(false);
    }

    setSongState('writing');
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const attr = captureAttribution();
      const res = await fetch('/api/studio/song-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          order: order?.id || undefined,
          token: order?.token || undefined,
          recipientName: recipientName.trim(),
          relationship,
          occasionId,
          styleId,
          verseRef: verseRef.trim() || occCfg.defaultVerseRef,
          verseText: occCfg.defaultVerseText,
          personalNote: personalNote.trim(),
          giverName: giverName.trim() || occCfg.defaultGiver,
          email: email.trim() || undefined,
          entryPage: attr.entry_page || initialQuery.from || '/song',
          attribution: attr,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) {
        throw new Error(d?.error || 'Could not start your personalized song preview.');
      }
      if (d.order?.id && d.order?.token) {
        try {
          window.localStorage.setItem(
            SONG_STORAGE_KEY,
            JSON.stringify({ id: d.order.id, token: d.order.token })
          );
        } catch {}
      }
      hydrateSongResponse(d);
    } catch (err) {
      setSongState('failed');
      setErrorMsg(err.message);
    }
  }

  async function handleSaveEmail(e, overrideEmail) {
    e?.preventDefault();
    if (!order?.id || !order?.token) return;
    setErrorMsg('');
    const target = (overrideEmail || email).trim();
    if (!target) return;
    setEmailSaving(true);
    try {
      const res = await fetch('/api/studio/song-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_email',
          order: order.id,
          token: order.token,
          email: target,
          visitorId: getVisitorId(),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) throw new Error(d?.error || 'Could not save email.');
      if (d.emailSuggestion && !overrideEmail) {
        setEmailSuggestion(d.emailSuggestion);
      } else {
        setEmailSuggestion(null);
      }
      setEmailSaved(true);
      if (d.order) setOrder(d.order);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setEmailSaving(false);
    }
  }

  function toggleSampleSong() {
    const el = sampleAudioRef.current;
    if (!el) return;
    if (samplePlaying) {
      el.pause();
      setSamplePlaying(false);
    } else {
      el.play()
        .then(() => setSamplePlaying(true))
        .catch(() => {});
    }
  }

  function togglePreviewPlayback() {
    const el = previewAudioRef.current;
    if (!el) return;
    if (previewPlaying) {
      el.pause();
      setPreviewPlaying(false);
      return;
    }
    if (el.currentTime >= CUTOFF_SECONDS - 0.3) {
      el.currentTime = 0;
      setHitCutoff(false);
    }
    el.volume = 1;
    el.play()
      .then(() => setPreviewPlaying(true))
      .catch(() => {});
  }

  function handlePreviewTimeUpdate() {
    const el = previewAudioRef.current;
    if (!el) return;
    const t = el.currentTime || 0;
    setPreviewTime(Math.min(CUTOFF_SECONDS, t));

    // Smooth emotional fade-out right before the chorus cutoff (26.5s to 30.0s)
    if (t >= CUTOFF_SECONDS - 3.5 && t < CUTOFF_SECONDS) {
      const remain = Math.max(0, CUTOFF_SECONDS - t);
      el.volume = Math.max(0.08, Math.min(1, remain / 3.5));
    } else if (t < CUTOFF_SECONDS - 3.5) {
      el.volume = 1;
    }

    if (t >= CUTOFF_SECONDS) {
      el.pause();
      el.volume = 1;
      setPreviewPlaying(false);
      if (!hitCutoff) {
        setHitCutoff(true);
        unlockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  async function handleUnlockCheckout() {
    if (!order?.id || !order?.token) return;
    setErrorMsg('');

    // Save email first if typed into checkout card
    if (email.trim() && !emailSaved) {
      try {
        await handleSaveEmail(null, email.trim());
      } catch {}
    }

    setCheckoutBusy(true);
    const chosenTierId = addVideoBump ? 'song_plus_video' : 'song_only';
    try {
      trackStudioGoal('checkout_open', {
        orderId: order.id,
        stepId: chosenTierId,
        occasion: occasionId,
        meta: { productType: 'song', tier: chosenTierId, videoBump: addVideoBump },
        skipServer: true,
      });

      const res = await fetch('/api/studio/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'song',
          orderId: order.id,
          token: order.token,
          tierId: chosenTierId,
          email: email.trim() || undefined,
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

  const totalPriceLabel = addVideoBump ? '$53.90' : '$24.90';

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] pb-20">
      <audio
        ref={sampleAudioRef}
        src={SAMPLE_SHOWCASE.sampleBlessingSongUrl}
        preload="none"
        onEnded={() => setSamplePlaying(false)}
      />

      {/* Top Progress Strip */}
      <div className="bg-white/95 border-b border-[#E4DDD0] sticky top-0 z-30 backdrop-blur">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {step > 1 && songState !== 'composing' && songState !== 'writing' && !isPaid && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#2B3A55] hover:text-[#16213E] px-2 py-1 rounded-lg border border-[#E4DDD0] bg-[#FAF6F0] shrink-0 touch-manipulation"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Edit Details
              </button>
            )}
            <span className="font-semibold text-sm md:text-base text-[#16213E] truncate">
              Personalized Bible Prayer Song Studio
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 text-xs font-semibold tabular-nums">
            {[
              { n: 1, label: '1. Details' },
              { n: 2, label: '2. Compose' },
              { n: 3, label: '3. 30s Preview' },
            ].map((s) => (
              <span
                key={s.n}
                className={`px-2.5 py-1 rounded-full whitespace-nowrap ${
                  step === s.n
                    ? 'bg-[#16213E] text-white'
                    : step > s.n
                      ? 'bg-[#14533C]/15 text-[#14533C]'
                      : 'bg-[#F2ECE1] text-[#5E667A]'
                }`}
              >
                {s.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 pt-6 md:pt-8 space-y-6">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          >
            {errorMsg}
          </div>
        )}

        {/* ==================== STEP 1: FAST 3-TAP PERSONALIZED SONG INTAKE ==================== */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[#16213E] leading-tight text-balance">
                    Turn Any Bible Verse Into a Custom Sung Prayer &amp; Blessing Song
                  </h1>
                  <p className="text-sm sm:text-base text-[#2B3A55] leading-relaxed">
                    Type their name and pick the Scripture promise they need right now. Hear a real 30-second vocal preview singing their exact name free in about 30 seconds before deciding.
                  </p>
                </div>

                <div className="shrink-0 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-3.5 space-y-2 md:w-64">
                  <div className="text-xs font-bold text-[#16213E]">
                    Hear a Real Sample Song
                  </div>
                  <p className="text-[11px] text-[#5E667A] leading-snug">
                    Acoustic vocal prayer singing a real name &amp; Numbers 6:24-26.
                  </p>
                  <button
                    type="button"
                    onClick={toggleSampleSong}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14533C] hover:bg-[#10422F] text-white font-bold text-xs px-3 py-2 touch-manipulation"
                  >
                    {samplePlaying ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        Pause Sample
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        Play Sample Song
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs sm:text-sm font-medium text-[#16213E]">
                <div className="flex items-center gap-2 bg-[#FAF6F0] px-3 py-2 rounded-lg border border-[#E4DDD0]">
                  <Check className="w-4 h-4 text-[#14533C] shrink-0" />
                  <span>Free 30-second vocal preview</span>
                </div>
                <div className="flex items-center gap-2 bg-[#FAF6F0] px-3 py-2 rounded-lg border border-[#E4DDD0]">
                  <Check className="w-4 h-4 text-[#14533C] shrink-0" />
                  <span>Full 3-min MP3 unlocks instantly ($24.90)</span>
                </div>
                <div className="flex items-center gap-2 bg-[#FAF6F0] px-3 py-2 rounded-lg border border-[#E4DDD0]">
                  <Check className="w-4 h-4 text-[#14533C] shrink-0" />
                  <span>Anchored faithfully to Scripture</span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleStartSongPreview}
              className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-6"
            >
              {/* 1. Recipient Name & Relationship */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label htmlFor="song-recipient-name" className="block text-base font-bold text-[#16213E]">
                    1. Who Is This Song For? (First Name)
                  </label>
                  <input
                    id="song-recipient-name"
                    type="text"
                    required
                    maxLength={40}
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="For example: Sarah, Mom, Caleb, David"
                    className="w-full rounded-xl border border-[#BFB39C] bg-white px-4 py-3 text-base text-[#16213E] placeholder:text-[#8A90A0] focus:border-[#16213E] focus:outline-none focus:ring-2 focus:ring-[#16213E]/15"
                  />
                  <p className="text-xs text-[#5E667A]">
                    Sung clearly in the opening verse and chorus so they hear their name right away.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-base font-bold text-[#16213E]">
                    Relationship
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {RELATIONSHIPS.map((rel) => (
                      <button
                        key={rel}
                        type="button"
                        onClick={() => setRelationship(rel)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors touch-manipulation ${
                          relationship === rel
                            ? 'bg-[#16213E] text-white border-[#16213E]'
                            : 'bg-[#FAF6F0] text-[#2B3A55] border-[#E4DDD0] hover:border-[#16213E]/40'
                        }`}
                      >
                        {rel}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 2. Occasion / Prayer Focus */}
              <div className="space-y-2.5 pt-2 border-t border-[#E4DDD0]">
                <label className="block text-base font-bold text-[#16213E]">
                  2. What Are They Walking Through or Celebrating?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {SONG_OCCASIONS.map((occ) => {
                    const active = occasionId === occ.id;
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => {
                          setOccasionId(occ.id);
                          setVerseTouched(false);
                          setGiverTouched(false);
                        }}
                        className={`text-left rounded-xl border p-3 transition-all touch-manipulation ${
                          active
                            ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                            : 'border-[#E4DDD0] bg-white hover:border-[#16213E]/40'
                        }`}
                      >
                        <div className="font-bold text-sm text-[#16213E]">{occ.shortLabel}</div>
                        <div className="text-[11px] text-[#5E667A] mt-0.5 truncate">
                          {occ.defaultVerseRef}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Musical Style */}
              <div className="space-y-2.5 pt-2 border-t border-[#E4DDD0]">
                <label className="block text-base font-bold text-[#16213E]">
                  3. Pick the Musical Sound
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SONG_STYLES.map((st) => {
                    const active = styleId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStyleId(st.id)}
                        className={`text-left rounded-xl border p-3 transition-all touch-manipulation ${
                          active
                            ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                            : 'border-[#E4DDD0] bg-white hover:border-[#16213E]/40'
                        }`}
                      >
                        <div className="font-bold text-sm text-[#16213E]">{st.label}</div>
                        <div className="text-xs text-[#5E667A] mt-0.5">{st.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Bible Verse & Optional Personal Detail */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E4DDD0]">
                <div className="space-y-1.5">
                  <label htmlFor="song-verse-ref" className="block text-sm font-bold text-[#16213E]">
                    Bible Verse to Anchor the Song
                  </label>
                  <input
                    id="song-verse-ref"
                    type="text"
                    maxLength={80}
                    value={verseRef}
                    onChange={(e) => {
                      setVerseRef(e.target.value);
                      setVerseTouched(true);
                    }}
                    className="w-full rounded-xl border border-[#D5CEC0] bg-white px-3.5 py-2.5 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="song-personal-note" className="block text-sm font-bold text-[#16213E]">
                    Personal Detail to Weave In (Optional)
                  </label>
                  <input
                    id="song-personal-note"
                    type="text"
                    maxLength={180}
                    value={personalNote}
                    onChange={(e) => setPersonalNote(e.target.value)}
                    placeholder="e.g. praying over your recovery, happy 10th anniversary"
                    className="w-full rounded-xl border border-[#D5CEC0] bg-white px-3.5 py-2.5 text-base text-[#16213E] placeholder:text-[#8A90A0] focus:border-[#16213E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#5E667A]">
                  No card required. Hear {recipientName.trim() || 'their'} custom lyrics in 3 seconds and vocal preview in ~30 seconds.
                </p>
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-7 py-4 shadow-md transition-colors touch-manipulation"
                >
                  <Music className="w-5 h-5 text-[#E9C46A]" />
                  Hear {recipientName.trim() ? `${recipientName.trim()}'s` : 'Free'} 30-Second Song Preview
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================== STEP 2: INSTANT LYRICS + 30-SECOND COMPOSE WAIT SCREEN ==================== */}
        {step === 2 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-6">
            {songState === 'failed' ? (
              <div className="py-8 max-w-lg mx-auto text-center space-y-4">
                <h2 className="text-xl font-bold text-[#16213E]">
                  Our Studio Hit a Brief Pause While Recording
                </h2>
                <p className="text-sm text-[#5E667A]">
                  Tap below to compose {displayRecipient}&apos;s free 30-second vocal preview again at no charge.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleStartSongPreview}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#16213E] text-white font-bold text-sm px-5 py-3"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Retry Free 30-Second Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#16213E] text-[#16213E] font-bold text-sm px-5 py-3"
                  >
                    Adjust Details
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#FAF6F0] border border-[#E4DDD0] flex items-center justify-center mx-auto">
                    <Music className="w-7 h-7 text-[#C88A18] animate-pulse" />
                  </div>
                  <h2 className="text-2xl font-bold text-[#16213E]">
                    {songState === 'writing'
                      ? `Writing ${displayRecipient}'s Custom Bible Lyrics...`
                      : `Recording "${songTitle || `A Prayer for ${displayRecipient}`}"...`}
                  </h2>
                  <p className="text-sm text-[#5E667A]">
                    {songState === 'writing'
                      ? `Anchoring your song to ${verseRef} in ${styleCfg.label} style...`
                      : `Vocals and ${styleCfg.label.toLowerCase()} arrangement take about 25 to 35 seconds.`}
                  </p>
                  <div className="w-full max-w-md mx-auto h-3 rounded-full bg-[#F2ECE1] overflow-hidden">
                    <div
                      className="h-full bg-[#14533C] transition-all duration-700 rounded-full"
                      style={{ width: `${songState === 'writing' ? 12 : composePct}%` }}
                    />
                  </div>
                  <p className="text-xs font-semibold text-[#16213E] tabular-nums">
                    {songState === 'writing' ? '12%' : `${composePct}%`} complete
                  </p>
                </div>

                {/* Instant Lyric Payoff while audio records */}
                {lyricsPreview && (
                  <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 sm:p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#14533C]">
                        Lyrics Written for {displayRecipient}
                      </span>
                      <span className="text-xs text-[#5E667A]">{verseRef}</span>
                    </div>
                    <p className="font-serif text-sm sm:text-base text-[#16213E] whitespace-pre-line leading-relaxed">
                      {lyricsPreview}
                    </p>
                  </div>
                )}

                {/* In-Wait Email Capture */}
                {order?.id && (
                  <div className="rounded-xl border-2 border-[#16213E]/20 bg-[#FAF6F0] p-4 sm:p-5 space-y-2.5">
                    {emailSaved ? (
                      <div className="flex items-start gap-2 text-sm font-semibold text-[#14533C]">
                        <Check className="w-5 h-5 shrink-0 mt-0.5" />
                        <span>
                          Saved to <strong>{email}</strong>. We will email {displayRecipient}&apos;s 30-second preview the second recording finishes too.
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleSaveEmail} className="space-y-2.5">
                        <p className="text-sm font-bold text-[#16213E]">
                          Want us to email {displayRecipient}&apos;s 30-second preview so you never lose it?
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="your.email@example.com"
                            className="flex-1 rounded-xl border border-[#D5CEC0] bg-white px-3.5 py-2.5 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={emailSaving}
                            className="rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-2.5 shadow touch-manipulation whitespace-nowrap disabled:opacity-50"
                          >
                            {emailSaving ? 'Saving...' : 'Email Preview Link'}
                          </button>
                        </div>
                        {emailSuggestion && (
                          <div className="text-xs text-[#2B3A55] bg-white border border-[#E4DDD0] rounded-lg px-3 py-2 flex items-center justify-between">
                            <span>Did you mean <strong>{emailSuggestion}</strong>?</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                setEmail(emailSuggestion);
                                handleSaveEmail(e, emailSuggestion);
                              }}
                              className="font-bold text-[#14533C] underline"
                            >
                              Use {emailSuggestion}
                            </button>
                          </div>
                        )}
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== STEP 3: 30-SECOND CLIFFHANGER PREVIEW & $24.90 UNLOCK + $29 VIDEO BUMP ==================== */}
        {step === 3 && (
          <div className="space-y-6">
            {isPaid && fullAudioUrl ? (
              /* INSTANTLY UNLOCKED FULL SONG EXPERIENCE */
              <div className="bg-white rounded-2xl border-2 border-[#14533C] p-5 md:p-7 shadow-sm space-y-5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-[#14533C]">
                  <Check className="w-4 h-4" />
                  Unlocked · Full 3-Minute Keepsake Song Ready
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#16213E]">{songTitle}</h1>
                <p className="text-sm text-[#5E667A]">
                  Written for {displayRecipient} · Anchored to {verseRef} · {styleCfg.label}
                </p>

                <audio controls src={fullAudioUrl} className="w-full h-12" />

                <div className="flex flex-wrap gap-3">
                  <a
                    href={`${fullAudioUrl}?download=1&name=${encodeURIComponent(`${displayRecipient.toLowerCase()}-bible-song.mp3`)}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-3 shadow"
                  >
                    <Download className="w-4 h-4 text-[#E9C46A]" />
                    Download Full MP3
                  </a>
                  {watchUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        const abs = `${window.location.origin}${watchUrl}`;
                        navigator.clipboard?.writeText(abs);
                        setCopiedGift(true);
                        setTimeout(() => setCopiedGift(false), 2500);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#16213E]/30 bg-[#FAF6F0] hover:bg-[#F2ECE1] text-[#16213E] font-bold text-sm px-5 py-3"
                    >
                      <Share2 className="w-4 h-4 text-[#14533C]" />
                      {copiedGift ? 'Copied Price-Free Gift Link!' : 'Copy Price-Free Gift Link'}
                    </button>
                  )}
                  {orderUrl && (
                    <Link
                      href={orderUrl}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E4DDD0] bg-white hover:bg-[#FAF6F0] text-[#16213E] font-semibold text-sm px-4 py-3"
                    >
                      Open Order &amp; Printable Keepsake
                    </Link>
                  )}
                </div>

                {fullLyrics && (
                  <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-5 space-y-2">
                    <h2 className="text-sm font-bold text-[#16213E]">Complete Song Lyrics</h2>
                    <p className="font-serif text-sm sm:text-base text-[#2B3A55] whitespace-pre-line leading-relaxed">
                      {fullLyrics}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              /* 30-SECOND CLIFFHANGER PREVIEW + UNLOCK PAYWALL */
              <>
                <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h1 className="text-2xl sm:text-3xl font-bold text-[#16213E] leading-tight">
                        &ldquo;{songTitle}&rdquo;
                      </h1>
                      <p className="text-sm text-[#5E667A]">
                        Written for <strong>{displayRecipient}</strong> · {verseRef} · {styleCfg.label}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#FAF6F0] border border-[#E4DDD0] px-3 py-1 text-xs font-bold text-[#16213E] tabular-nums">
                      Full song length: ~{fmtTime(estimatedTotalSec)}
                    </span>
                  </div>

                  {/* Custom 30-Second Cutoff Audio Player */}
                  {previewAudioUrl && (
                    <div className="rounded-2xl bg-[#16213E] text-[#FAF6F0] p-5 space-y-4 shadow-md">
                      <audio
                        ref={previewAudioRef}
                        src={previewAudioUrl}
                        preload="auto"
                        onTimeUpdate={handlePreviewTimeUpdate}
                        onEnded={() => {
                          setPreviewPlaying(false);
                          setHitCutoff(true);
                          unlockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                      />

                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={togglePreviewPlayback}
                          className="w-14 h-14 rounded-full bg-[#E9C46A] hover:bg-[#F3D382] text-[#16213E] flex items-center justify-center shadow-lg shrink-0 transition-transform active:scale-95 touch-manipulation"
                          aria-label={previewPlaying ? 'Pause 30-second preview' : 'Play 30-second preview'}
                        >
                          {previewPlaying ? (
                            <Pause className="w-6 h-6 fill-current" />
                          ) : (
                            <Play className="w-6 h-6 fill-current ml-0.5" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                            <span className="text-[#E9C46A]">
                              {hitCutoff
                                ? '30-second free preview ended right before the full chorus'
                                : previewPlaying
                                  ? `Playing ${displayRecipient}'s personalized preview...`
                                  : `Tap Play to hear ${displayRecipient}'s name sung`}
                            </span>
                            <span>
                              {fmtTime(previewTime)} / 0:{CUTOFF_SECONDS}
                            </span>
                          </div>

                          <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden relative">
                            <div
                              className="h-full bg-[#E9C46A] transition-all duration-150 rounded-full"
                              style={{ width: `${Math.min(100, (previewTime / CUTOFF_SECONDS) * 100)}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-white/70 tabular-nums">
                            <span>Free preview (0:00 to 0:30)</span>
                            <span className="inline-flex items-center gap-1 text-[#E9C46A]">
                              <Lock className="w-3 h-3" />
                              0:30 to {fmtTime(estimatedTotalSec)} unlocks below
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Synced Verse 1 Lyrics + Locked Continuation Teaser */}
                  {lyricsPreview && (
                    <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 sm:p-5 space-y-3">
                      <p className="font-serif text-sm sm:text-base text-[#16213E] whitespace-pre-line leading-relaxed">
                        {lyricsPreview}
                      </p>
                      <div className="rounded-lg border border-dashed border-[#BFB39C] bg-white/80 px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#5E667A]">
                          <Lock className="w-4 h-4 text-[#C88A18] shrink-0" />
                          <span>
                            Full Chorus, Verse 2, Bridge &amp; Outro ({fmtTime(Math.max(120, estimatedTotalSec - 30))} remaining) unlock instantly below.
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* UNLOCK PAYWALL + ONE-CLICK $29 3D VIDEO ORDER BUMP */}
                <div
                  id="unlock"
                  ref={unlockRef}
                  className={`bg-white rounded-2xl border-2 p-5 md:p-7 shadow-md space-y-5 transition-colors ${
                    hitCutoff ? 'border-[#16213E] ring-2 ring-[#E9C46A]/60' : 'border-[#E4DDD0]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-2xl font-bold text-[#16213E]">
                        Unlock {displayRecipient}&apos;s Complete {fmtTime(estimatedTotalSec)} Song
                      </h2>
                      <p className="text-sm text-[#5E667A]">
                        Delivered instantly right after checkout. Download forever, text a private gift link, or print the lyric keepsake card.
                      </p>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-3xl font-extrabold text-[#16213E]">$24.90</div>
                      <div className="text-xs text-[#5E667A]">One-time keepsake</div>
                    </div>
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#2B3A55]">
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>Full {fmtTime(estimatedTotalSec)} studio-quality MP3 download (instant)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>Private price-free gift link to text or email {displayRecipient}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>Complete printable lyric &amp; Scripture keepsake card</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                      <span>14-day full refund guarantee if they do not love it</span>
                    </li>
                  </ul>

                  {/* One-Click Order Bump: +$29 3D Animated Bible Keepsake Video */}
                  <label
                    className={`block cursor-pointer rounded-xl border-2 p-4 transition-all touch-manipulation ${
                      addVideoBump
                        ? 'border-[#C88A18] bg-[#FAF6F0] shadow-sm'
                        : 'border-dashed border-[#C88A18]/60 bg-[#FAF6F0]/60 hover:bg-[#FAF6F0]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={addVideoBump}
                        onChange={(e) => setAddVideoBump(e.target.checked)}
                        className="mt-1 h-5 w-5 rounded border-[#16213E] accent-[#16213E] shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-sm sm:text-base text-[#16213E] inline-flex items-center gap-1.5">
                            <Film className="w-4 h-4 text-[#C88A18] shrink-0" />
                            Yes, Add a Matching 3D Animated Bible Keepsake Video (+$29.00)
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#C88A18]/20 text-[#16213E]">
                            Save $15.90 (Normally $44.90)
                          </span>
                        </div>
                        <p className="text-xs text-[#2B3A55] leading-relaxed">
                          Your full song unlocks immediately today, and our studio also crafts a 3D animated Bible storybook video &amp; printable Golden Gift Ticket for your TV.
                        </p>
                      </div>
                    </div>
                  </label>

                  {/* Email field if not captured during wait */}
                  {!emailSaved && (
                    <div className="space-y-1.5">
                      <label htmlFor="song-checkout-email" className="block text-xs font-bold text-[#2B3A55]">
                        Where should we send your instant MP3 &amp; gift link?
                      </label>
                      <input
                        id="song-checkout-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="your.email@example.com"
                        className="w-full rounded-xl border border-[#D5CEC0] bg-white px-4 py-3 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={checkoutBusy}
                    onClick={handleUnlockCheckout}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-lg px-6 py-4 shadow-lg transition-colors touch-manipulation disabled:opacity-50"
                  >
                    <Sparkles className="w-5 h-5 text-[#E9C46A]" />
                    {checkoutBusy
                      ? 'Opening Secure Checkout...'
                      : addVideoBump
                        ? `Unlock ${displayRecipient}'s Full Song + 3D Video (${totalPriceLabel})`
                        : `Unlock ${displayRecipient}'s Full Song (${totalPriceLabel})`}
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-[#2B3A55] font-medium text-center">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-[#14533C]" />
                      Apple Pay, Google Pay &amp; Card via Stripe
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Music className="w-4 h-4 text-[#14533C]" />
                      Instant MP3 &amp; gift link delivery
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-4 h-4 text-[#14533C]" />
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
