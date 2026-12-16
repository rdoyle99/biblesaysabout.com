'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Play,
  Volume2,
  VolumeX,
  Upload,
  Sparkles,
  Check,
  ShieldCheck,
  Gift,
  Music,
  BookOpen,
  Film,
  Mic,
  Square,
  RefreshCw,
  ArrowLeft,
  Tv,
  Heart,
  HelpCircle,
} from 'lucide-react';
import {
  BIBLE_STORIES,
  GIFT_OCCASIONS,
  GIFT_GIVER_PRESETS,
  LOOKALIKE_OPTIONS,
  PRICING_TIERS,
  SAMPLE_SHOWCASE,
  getStoryConfig,
  getOccasionConfig,
  getTierConfig,
  buildLookalikeTraits,
} from '@/lib/studio/config';
import { trackStudioGoal, captureAttribution, getVisitorId, isLikelyBotClient } from '@/lib/studio/trackClient';

const STORAGE_KEY = 'bsa_active_studio_order';

export default function StudioFunnel({ initialQuery = {} }) {
  const initStory = BIBLE_STORIES.some((s) => s.id === initialQuery.story)
    ? initialQuery.story
    : 'nativity';
  const initOcc = GIFT_OCCASIONS.some((o) => o.id === initialQuery.occ)
    ? initialQuery.occ
    : 'christmas';

  // Step state: 1 = Story & Name, 2 = Photo or Lookalike, 3 = Drawing / Portrait + Poster + Email, 4 = Offer & Checkout
  const fastTrackStep2 = Boolean(initialQuery.name && initialQuery.name.trim() && initialQuery.step === '2');
  const [step, setStep] = useState(fastTrackStep2 ? 2 : 1);
  const [storySlug, setStorySlug] = useState(initStory);
  const [occasion, setOccasion] = useState(initOcc);
  const [childName, setChildName] = useState(initialQuery.name || '');
  const [giftGiver, setGiftGiver] = useState(getOccasionConfig(initOcc).defaultGiver);
  const [dedication, setDedication] = useState('');
  const [dedicationTouched, setDedicationTouched] = useState(false);
  const [giftDetailsOpen, setGiftDetailsOpen] = useState(false);

  // Step 2: Photo vs 3-Tap Lookalike Builder
  const [characterMode, setCharacterMode] = useState('lookalike'); // 'photo' | 'lookalike'
  const [photoUploading, setPhotoUploading] = useState(false);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState(null);
  const [recognizedTraits, setRecognizedTraits] = useState('');
  const [lookalike, setLookalike] = useState({
    gender: 'boy',
    age: 'little',
    hair: 'warm_brown',
    skin: 'light_warm',
    eyes: 'brown',
    details: ['dimple_smile', 'cozy_sweater'],
  });

  // Order & Preview State
  const [order, setOrder] = useState(null);
  const [previewState, setPreviewState] = useState('idle'); // idle | drawing | ready | failed
  const [drawPct, setDrawPct] = useState(4);
  const [characters, setCharacters] = useState([]);
  const [poster, setPoster] = useState(null);
  const [chapter1Teaser, setChapter1Teaser] = useState('');
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustText, setAdjustText] = useState('');
  const [adjustBusy, setAdjustBusy] = useState(false);

  // Email Lead Gate (also offered inline during the render wait so nobody is lost waiting)
  const [email, setEmail] = useState('');
  const [emailSuggestion, setEmailSuggestion] = useState(null);
  const [emailSaving, setEmailSaving] = useState(false);
  const [waitEmailSaved, setWaitEmailSaved] = useState(false);

  // Offer & Checkout State
  const [tierId, setTierId] = useState('heirloom');
  const [promoInput, setPromoInput] = useState(initialQuery.promo || '');
  const [showPromo, setShowPromo] = useState(Boolean(initialQuery.promo));
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Media Players
  const [heroMuted, setHeroMuted] = useState(true);
  const [showFullSampleModal, setShowFullSampleModal] = useState(false);
  const [sampleSongPlaying, setSampleSongPlaying] = useState(false);
  const songAudioRef = useRef(null);

  // Voice Dictation
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef(null);

  // Fix Request Drawer
  const [fixOpen, setFixOpen] = useState(false);
  const [fixText, setFixText] = useState('');
  const [fixSent, setFixSent] = useState(false);

  const startedTracked = useRef(false);
  const previewGoalTracked = useRef(false);

  const story = getStoryConfig(storySlug);
  const occCfg = getOccasionConfig(occasion);
  const activeTier = getTierConfig(tierId);

  // Keep dedication synced until buyer edits manually
  useEffect(() => {
    if (!dedicationTouched) {
      const hero = childName.trim() || 'Your Child';
      setDedication(occCfg.dedicationTemplate(hero, giftGiver));
    }
  }, [childName, giftGiver, occasion, dedicationTouched, occCfg]);

  // Capture attribution & resume order if ?resume=<id>&k=<token>
  useEffect(() => {
    const attr = captureAttribution({
      story: initStory,
      occ: initOcc,
      ...(initialQuery.from ? { entry_page: initialQuery.from } : {}),
      ...(initialQuery.verse ? { verse_ref: initialQuery.verse } : {}),
    });

    if (!startedTracked.current && !isLikelyBotClient()) {
      const fireStart = () => {
        if (startedTracked.current) return;
        startedTracked.current = true;
        trackStudioGoal('studio_start', {
          stepId: fastTrackStep2 ? 'fast_track_step2' : 'landing',
          storySlug: initStory,
          occasion: initOcc,
          entryPage: attr.entry_page,
        });
      };
      if (fastTrackStep2) {
        fireStart();
      } else {
        // Require brief real visibility or human gesture so ephemeral headless crawlers never inflate starts
        const onHuman = () => {
          fireStart();
          cleanup();
        };
        const timer = setTimeout(() => {
          if (document.visibilityState === 'visible') fireStart();
          cleanup();
        }, 1400);
        const cleanup = () => {
          clearTimeout(timer);
          window.removeEventListener('pointerdown', onHuman);
          window.removeEventListener('keydown', onHuman);
          window.removeEventListener('touchstart', onHuman);
        };
        window.addEventListener('pointerdown', onHuman, { once: true, passive: true });
        window.addEventListener('keydown', onHuman, { once: true, passive: true });
        window.addEventListener('touchstart', onHuman, { once: true, passive: true });
      }
    }

    const resumeId = initialQuery.resume;
    const resumeToken = initialQuery.k;
    if (resumeId && resumeToken) {
      fetch(`/api/studio/order?id=${encodeURIComponent(resumeId)}&k=${encodeURIComponent(resumeToken)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok && d.order) {
            hydrateOrder(d.order, Boolean(initialQuery.secondFrom));
          }
        })
        .catch(() => {});
    } else if (!initialQuery.story && !initialQuery.from) {
      try {
        const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
        if (saved?.id && saved?.token) {
          fetch(`/api/studio/order?id=${encodeURIComponent(saved.id)}&k=${encodeURIComponent(saved.token)}`)
            .then((r) => r.json())
            .then((d) => {
              if (d?.ok && d.order && d.order.status === 'draft') {
                hydrateOrder(d.order, false);
              }
            })
            .catch(() => {});
        }
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function hydrateOrder(o, keepStep1) {
    setOrder(o);
    const a = o.answers || {};
    if (a.storySlug) setStorySlug(a.storySlug);
    if (a.occasion) setOccasion(a.occasion);
    if (a.childName) setChildName(a.childName);
    if (a.giftGiver) setGiftGiver(a.giftGiver);
    if (a.dedication) {
      setDedication(a.dedication);
      setDedicationTouched(true);
    }
    if (a.lookalike) setLookalike((prev) => ({ ...prev, ...a.lookalike }));
    if (o.hasPhoto && o.photos?.child?.r2Key) {
      setCharacterMode('photo');
      setUploadedPhotoUrl(`/api/media/${o.photos.child.r2Key}`);
    }
    if (o.tierId) setTierId(o.tierId);
    if (o.email) setEmail(o.email);
    if (o.characters?.length) setCharacters(o.characters);
    if (o.poster) setPoster(o.poster);
    if (o.chapter1Teaser) setChapter1Teaser(o.chapter1Teaser);

    if (!keepStep1) {
      if (o.poster?.state === 'done' && o.email) {
        setPreviewState('ready');
        setStep(4);
      } else if (o.poster?.state === 'done') {
        setPreviewState('ready');
        setStep(3);
      } else if (o.poster?.state === 'drawing') {
        setPreviewState('drawing');
        setStep(3);
      }
    }
  }

  // Creeping 0-97% progress animation while drawing 3D portrait + movie poster
  useEffect(() => {
    if (previewState !== 'drawing') return;
    setDrawPct(8);
    const iv = setInterval(() => {
      setDrawPct((p) => {
        if (p >= 96) return 96;
        const stepInc = p < 55 ? 4 : p < 82 ? 2 : 1;
        return Math.min(96, p + stepInc);
      });
    }, 900);
    return () => clearInterval(iv);
  }, [previewState]);

  // Poll /api/studio/preview while drawing
  useEffect(() => {
    if (previewState !== 'drawing' || !order?.id || !order?.token) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(
          `/api/studio/preview?order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.token)}`
        );
        const d = await res.json();
        if (cancelled || !d?.ok) return;
        if (d.characters) setCharacters(d.characters);
        if (d.poster) setPoster(d.poster);
        if (d.chapter1Teaser) setChapter1Teaser(d.chapter1Teaser);
        if (d.state === 'ready') {
          setDrawPct(100);
          setPreviewState('ready');
          setAdjustBusy(false);
          if (!previewGoalTracked.current) {
            previewGoalTracked.current = true;
            trackStudioGoal('character_preview', {
              orderId: order.id,
              stepId: 'preview_ready',
              storySlug,
              occasion,
              meta: { mode: characterMode },
              skipServer: true, // server already logged character_preview to bsa_events
            });
          }
        } else if (d.state === 'failed') {
          setPreviewState('failed');
          setAdjustBusy(false);
        }
      } catch {}
    };
    const iv = setInterval(poll, 2400);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [previewState, order?.id, order?.token, storySlug, occasion, characterMode]);

  async function saveDraftOrder(extra = {}) {
    const attr = captureAttribution();
    const answersPayload = {
      storySlug,
      occasion,
      childName: childName.trim(),
      giftGiver,
      dedication: dedication.trim(),
      lookalike,
      hasPhoto: characterMode === 'photo' && Boolean(uploadedPhotoUrl),
      childTraits:
        characterMode === 'photo' && recognizedTraits
          ? recognizedTraits
          : buildLookalikeTraits(lookalike),
      entryPage: attr.entry_page || initialQuery.from || '/create',
      verseRef: initialQuery.verse || story.memoryVerseRef,
      ...(extra.answers || {}),
    };

    const res = await fetch('/api/studio/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: order?.id || undefined,
        token: order?.token || undefined,
        answers: answersPayload,
        email: extra.email !== undefined ? extra.email : undefined,
        tierId: extra.tierId || tierId,
        promoCode: extra.promoCode !== undefined ? extra.promoCode : promoInput || undefined,
        parentOrderId: initialQuery.secondFrom || undefined,
        attribution: attr,
      }),
    });
    const d = await res.json();
    if (!res.ok || !d?.ok) {
      throw new Error(d?.error || 'Could not save your story details.');
    }
    setOrder(d.order);
    if (d.order.chapter1Teaser) setChapter1Teaser(d.order.chapter1Teaser);
    if (d.order.emailSuggestion) setEmailSuggestion(d.order.emailSuggestion);
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ id: d.order.id, token: d.order.token })
      );
    } catch {}
    return d.order;
  }

  async function handleStep1Continue(e) {
    e?.preventDefault();
    setErrorMsg('');
    if (!childName.trim()) {
      setErrorMsg("Please enter the child's first name so we can put their name on the movie poster.");
      return;
    }
    try {
      await saveDraftOrder();
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setPhotoUploading(true);
    try {
      const saved = order?.id ? order : await saveDraftOrder();
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(
        `/api/studio/photo?order=${encodeURIComponent(saved.id)}&token=${encodeURIComponent(saved.token)}&slot=child`,
        { method: 'POST', body: fd }
      );
      const d = await res.json();
      if (!res.ok || !d?.ok) {
        throw new Error(d?.error || 'Could not upload photo. Try another photo or use the 3-tap Lookalike Builder.');
      }
      setUploadedPhotoUrl(d.url);
      setCharacterMode('photo');
      if (d.childInfo?.traits) {
        setRecognizedTraits(d.childInfo.traits);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handleGenerateFreePreview() {
    setErrorMsg('');
    if (characterMode === 'photo' && !uploadedPhotoUrl) {
      setErrorMsg('Please choose a photo first, or switch to the 3-tap Lookalike Builder right beside it.');
      return;
    }
    try {
      const saved = await saveDraftOrder();
      setStep(3);
      setPreviewState('drawing');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      const res = await fetch('/api/studio/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: saved.id, token: saved.token, action: 'start' }),
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) {
        throw new Error(d?.error || 'Could not start preview illustration.');
      }
      if (d.characters) setCharacters(d.characters);
      if (d.poster) setPoster(d.poster);
      if (d.state === 'ready') {
        setPreviewState('ready');
      } else if (d.state === 'off') {
        setPreviewState('failed');
      }
    } catch (err) {
      setPreviewState('failed');
      setErrorMsg(err.message);
    }
  }

  async function handleAdjustCharacter(customPrompt) {
    const promptToUse = (customPrompt || adjustText).trim();
    if (!promptToUse || !order?.id) return;
    setErrorMsg('');
    setAdjustBusy(true);
    try {
      setPreviewState('drawing');
      const res = await fetch('/api/studio/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: order.id,
          token: order.token,
          action: 'adjust',
          slot: 'child',
          text: promptToUse,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) {
        setPreviewState('ready');
        setAdjustBusy(false);
        throw new Error(d?.error || 'Could not adjust portrait.');
      }
      setAdjustText('');
      setAdjustOpen(false);
      if (d.characters) setCharacters(d.characters);
      if (d.poster) setPoster(d.poster);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveWaitEmail(e, overrideEmail) {
    e?.preventDefault();
    setErrorMsg('');
    const targetEmail = (overrideEmail || email).trim();
    if (!targetEmail) {
      setErrorMsg('Please enter your email address so we can send your finished 3D poster.');
      return;
    }
    setEmailSaving(true);
    try {
      const updated = await saveDraftOrder({ email: targetEmail });
      if (updated.emailSuggestion && !overrideEmail) {
        setEmailSuggestion(updated.emailSuggestion);
      } else {
        setEmailSuggestion(null);
      }
      setWaitEmailSaved(true);
      trackStudioGoal('poster_email_lead', {
        orderId: updated.id,
        stepId: 'wait_screen_saved',
        storySlug,
        occasion,
        skipServer: true, // server already logged poster_email_lead
      });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setEmailSaving(false);
    }
  }

  async function handleSaveEmailLead(e, overrideEmail) {
    e?.preventDefault();
    setErrorMsg('');
    const targetEmail = (overrideEmail || email).trim();
    if (!targetEmail) {
      setErrorMsg('Please enter your email address so we can save your poster and send your movie link.');
      return;
    }
    setEmailSaving(true);
    try {
      const updated = await saveDraftOrder({ email: targetEmail });
      if (updated.emailSuggestion && !overrideEmail) {
        setEmailSuggestion(updated.emailSuggestion);
      } else {
        setEmailSuggestion(null);
      }
      trackStudioGoal('poster_email_lead', {
        orderId: updated.id,
        stepId: 'email_saved',
        storySlug,
        occasion,
        skipServer: true, // server already logged poster_email_lead
      });
      setStep(4);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setEmailSaving(false);
    }
  }

  async function handleStartCheckout() {
    if (!order?.id) return;
    setErrorMsg('');
    setCheckoutBusy(true);
    try {
      trackStudioGoal('checkout_open', {
        orderId: order.id,
        stepId: tierId,
        storySlug,
        occasion,
        meta: { tier: tierId },
        skipServer: true,
      });
      const res = await fetch('/api/studio/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'movie',
          orderId: order.id,
          token: order.token,
          tierId,
          promoCode: promoInput.trim() || undefined,
          secondFilmFromOrderId: initialQuery.secondFrom || undefined,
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

  function toggleSampleSong() {
    const el = songAudioRef.current;
    if (!el) return;
    if (sampleSongPlaying) {
      el.pause();
      setSampleSongPlaying(false);
    } else {
      el.play().then(() => setSampleSongPlaying(true)).catch(() => {});
    }
  }

  async function toggleDictation() {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append('file', blob, 'dedication.webm');
          fd.append('names', [childName, giftGiver].filter(Boolean).join(','));
          const res = await fetch('/api/studio/dictate', { method: 'POST', body: fd });
          const d = await res.json();
          if (d?.ok && d.text) {
            setDedication(d.text);
            setDedicationTouched(true);
          }
        } catch {}
        setTranscribing(false);
      };
      recorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setErrorMsg('Microphone permission was declined. You can type your dedication right in the box.');
    }
  }

  async function submitFixRequest(e) {
    e.preventDefault();
    if (!fixText.trim()) return;
    await fetch('/api/studio/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order?.id || null,
        visitorId: getVisitorId(),
        eventName: 'fix_request',
        stepId: `step_${step}`,
        fixMessage: fixText.trim(),
        email: email || order?.email || null,
      }),
    }).catch(() => {});
    setFixSent(true);
    setFixText('');
  }

  const childHero = childName.trim() || 'Caleb';
  const mainChar = characters[0] || null;
  const editsLeft = mainChar?.editsLeft ?? 3;

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] pb-20">
      <audio
        ref={songAudioRef}
        src={SAMPLE_SHOWCASE.sampleBlessingSongUrl}
        preload="none"
        onEnded={() => setSampleSongPlaying(false)}
      />

      {/* Top Step Progress Strip */}
      <div className="bg-white/95 border-b border-[#E4DDD0] sticky top-0 z-30 backdrop-blur">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {step > 1 && previewState !== 'drawing' && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#2B3A55] hover:text-[#16213E] px-2 py-1 rounded-lg border border-[#E4DDD0] bg-[#FAF6F0] shrink-0 touch-manipulation"
              >
                <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Back
              </button>
            )}
            <span className="hidden sm:inline font-semibold text-sm md:text-base text-[#16213E] truncate">
              3D Bible Storybook Film Studio
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0" aria-label="Studio progress">
            {[
              { n: 1, short: 'Story', label: 'Story' },
              { n: 2, short: 'Look', label: 'Look' },
              { n: 3, short: 'Poster', label: 'Free Poster' },
              { n: 4, short: 'Movie', label: 'Film & Song' },
            ].map((s) => (
              <div
                key={s.n}
                className={`px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                  step === s.n
                    ? 'bg-[#16213E] text-white'
                    : step > s.n
                      ? 'bg-[#14533C]/15 text-[#14533C]'
                      : 'bg-[#F2ECE1] text-[#5E667A]'
                }`}
              >
                <span className="sm:hidden">
                  {s.n}. {s.short}
                </span>
                <span className="hidden sm:inline">
                  {s.n}. {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 pt-6 md:pt-8">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          >
            {errorMsg}
          </div>
        )}

        {/* ==================== STEP 1: INSTANT PREVIEW + 1-TAP ADVENTURE + NAME ==================== */}
        {step === 1 && (
          <div className="space-y-7">
            {/* Above-the-fold Hero + Instant Auto-Playing Muted 3D Preview Loop */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm">
              <div className="lg:col-span-7 space-y-4">
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[#16213E] text-balance leading-tight">
                  Put Your Child or Grandchild Inside a 3D Animated Bible Movie &amp; Blessing Song
                </h1>
                <p className="text-base text-[#2B3A55] leading-relaxed">
                  Pick a faithful Bible adventure, upload one photo (or build their lookalike in 3 taps), and preview their 3D storybook portrait and movie poster free. Ready for your TV on Christmas morning, with a printable Golden Gift Ticket tonight.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-sm font-medium text-[#16213E]">
                  <div className="flex items-center gap-2 bg-[#FAF6F0] px-3 py-2 rounded-lg border border-[#E4DDD0]">
                    <Check className="w-4 h-4 text-[#14533C] shrink-0" />
                    <span>Free 3D poster preview</span>
                  </div>
                  <div className="flex items-center gap-2 bg-[#FAF6F0] px-3 py-2 rounded-lg border border-[#E4DDD0]">
                    <Check className="w-4 h-4 text-[#14533C] shrink-0" />
                    <span>Zero shipping delay</span>
                  </div>
                  <div className="flex items-center gap-2 bg-[#FAF6F0] px-3 py-2 rounded-lg border border-[#E4DDD0]">
                    <Check className="w-4 h-4 text-[#14533C] shrink-0" />
                    <span>100% faithful to Scripture</span>
                  </div>
                </div>
              </div>

              {/* Instant Auto-Playing Muted 3D Preview Video + Sample Song Button */}
              <div className="lg:col-span-5 space-y-2.5">
                <div className="relative rounded-xl overflow-hidden bg-[#16213E] aspect-video border border-[#E4DDD0] shadow-md">
                  <video
                    src={SAMPLE_SHOWCASE.heroLoopUrl}
                    poster="/samples/story-nativity.jpg"
                    autoPlay
                    loop
                    muted={heroMuted}
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFullSampleModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#16213E] px-3 py-1.5 text-xs font-bold shadow hover:bg-[#FAF6F0] touch-manipulation"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Watch Full 90s Sample Movie
                    </button>
                    <button
                      type="button"
                      onClick={toggleSampleSong}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16213E]/90 text-white border border-white/25 px-3 py-1.5 text-xs font-semibold hover:bg-[#16213E] touch-manipulation"
                    >
                      {sampleSongPlaying ? <VolumeX className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
                      {sampleSongPlaying ? 'Pause Song' : 'Hear Blessing Song'}
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#5E667A] text-center">
                  Real sample film: &ldquo;Caleb: The Star of Bethlehem&rdquo; (Gift from Grandma &amp; Grandpa)
                </p>
              </div>
            </div>

            {/* 1-Tap Bible Adventure Picker + Name + Gift Giver Form */}
            <form
              onSubmit={handleStep1Continue}
              className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-6"
            >
              <div className="space-y-3">
                <h2 className="text-xl md:text-2xl font-bold text-[#16213E]">
                  1. Pick Their Bible Storybook Adventure
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {BIBLE_STORIES.map((s) => {
                    const active = storySlug === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStorySlug(s.id)}
                        className={`text-left rounded-xl border p-3.5 transition-all flex gap-3.5 items-start touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16213E] ${
                          active
                            ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                            : 'border-[#E4DDD0] bg-white hover:border-[#2B3A55]/50'
                        }`}
                      >
                        <img
                          src={s.thumbUrl}
                          alt={s.title}
                          className="w-24 h-16 sm:w-28 sm:h-20 rounded-lg object-cover shrink-0 border border-[#E4DDD0] bg-[#16213E]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-base text-[#16213E] leading-snug">
                              {s.shortLabel}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F2ECE1] text-[#2B3A55] shrink-0">
                              {s.scriptureRef}
                            </span>
                          </div>
                          <p className="text-xs text-[#5E667A] leading-relaxed line-clamp-2">
                            {s.oneLiner}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 pt-2 border-t border-[#E4DDD0]">
                <div className="space-y-2 max-w-xl">
                  <label htmlFor="child-first-name" className="block text-base font-bold text-[#16213E]">
                    2. Child&apos;s First Name
                  </label>
                  <input
                    id="child-first-name"
                    type="text"
                    required
                    maxLength={40}
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="For example: Caleb, Hannah, Noah, Mia"
                    className="w-full rounded-xl border border-[#D5CEC0] bg-white px-4 py-3 text-base text-[#16213E] placeholder:text-[#8A90A0] focus:border-[#16213E] focus:outline-none focus:ring-2 focus:ring-[#16213E]/20"
                  />
                  <p className="text-xs text-[#5E667A]">
                    Appears on their 3D movie poster, narrated story, and custom blessing song.
                  </p>
                </div>

                {/* Collapsible Gift Giver, Occasion & Dedication (smart defaults keep Step 1 effortless on mobile) */}
                <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0]/80 px-4 py-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[#2B3A55]">
                      <span className="font-bold text-[#16213E]">Gift ticket line:</span>{' '}
                      {occCfg.shortLabel} · {giftGiver}
                    </div>
                    <button
                      type="button"
                      onClick={() => setGiftDetailsOpen((v) => !v)}
                      className="text-xs font-bold text-[#14533C] underline underline-offset-2 touch-manipulation"
                    >
                      {giftDetailsOpen ? 'Hide gift details' : 'Customize gift giver, occasion or dedication'}
                    </button>
                  </div>

                  {giftDetailsOpen && (
                    <div className="space-y-4 pt-3 border-t border-[#E4DDD0]">
                      <div className="space-y-2">
                        <label className="block text-sm font-bold text-[#16213E]">
                          Who Is Giving This Gift?
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {GIFT_GIVER_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setGiftGiver(preset)}
                              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors touch-manipulation ${
                                giftGiver === preset
                                  ? 'bg-[#16213E] text-white border-[#16213E]'
                                  : 'bg-white text-[#2B3A55] border-[#E4DDD0] hover:border-[#16213E]/40'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          maxLength={70}
                          value={giftGiver}
                          onChange={(e) => setGiftGiver(e.target.value)}
                          aria-label="Custom gift giver line"
                          className="w-full rounded-xl border border-[#D5CEC0] bg-white px-3.5 py-2.5 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-3 pt-2 border-t border-[#E4DDD0]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label htmlFor="dedication-box" className="text-sm font-bold text-[#16213E]">
                            Occasion &amp; Family Dedication (printed on your Golden Gift Ticket &amp; closing screen)
                          </label>
                          <button
                            type="button"
                            onClick={toggleDictation}
                            disabled={transcribing}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border touch-manipulation ${
                              recording
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-white text-[#16213E] border-[#E4DDD0] hover:border-[#16213E]/50'
                            }`}
                          >
                            {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                            {transcribing ? 'Writing your words...' : recording ? 'Stop Recording' : 'Speak Dedication'}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {GIFT_OCCASIONS.map((occ) => (
                            <button
                              key={occ.id}
                              type="button"
                              onClick={() => {
                                setOccasion(occ.id);
                                setDedicationTouched(false);
                              }}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold border touch-manipulation ${
                                occasion === occ.id
                                  ? 'bg-[#C88A18]/20 border-[#C88A18] text-[#16213E]'
                                  : 'bg-white border-[#E4DDD0] text-[#5E667A] hover:text-[#16213E]'
                              }`}
                            >
                              {occ.shortLabel}
                            </button>
                          ))}
                        </div>

                        <textarea
                          id="dedication-box"
                          rows={2}
                          maxLength={280}
                          value={dedication}
                          onChange={(e) => {
                            setDedication(e.target.value);
                            setDedicationTouched(true);
                          }}
                          className="w-full rounded-xl border border-[#D5CEC0] bg-white px-3.5 py-2.5 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#5E667A]">
                  Next: Upload one photo or build {childName.trim() || 'their'} lookalike character in 3 taps.
                </p>
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-7 py-4 shadow-md transition-colors touch-manipulation"
                >
                  <Sparkles className="w-5 h-5 text-[#E9C46A]" />
                  Continue to {childName.trim() || 'Character'}&apos;s Look
                </button>
              </div>
            </form>

            {/* Adult Reader / No-Young-Kids Bridge directly to Recurring Club */}
            <div className="rounded-xl border border-[#E4DDD0] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#16213E]">
                  Shopping for your own daily Bible habit instead of a child&apos;s gift?
                </p>
                <p className="text-xs text-[#5E667A]">
                  Listen to word-for-word World English Bible Scripture songs and weekly animated Bible episodes in our member library.
                </p>
              </div>
              <Link
                href="/club"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#16213E]/30 px-4 py-2 text-xs font-bold text-[#16213E] hover:bg-[#FAF6F0] shrink-0"
              >
                <Music className="w-3.5 h-3.5" />
                Explore Stories &amp; Scripture Songs Club ($39/yr)
              </Link>
            </div>
          </div>
        )}

        {/* ==================== STEP 2: PHOTO UPLOAD OR 3-TAP LOOKALIKE BUILDER ==================== */}
        {step === 2 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl md:text-3xl font-bold text-[#16213E]">
                How Should We Illustrate {childHero}?
              </h2>
              <p className="text-sm md:text-base text-[#5E667A]">
                Upload a photo from your phone, or use our 3-tap Lookalike Builder if you do not have a close-up photo handy (great for grandparents).
              </p>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCharacterMode('photo')}
                className={`rounded-xl border p-4 text-left transition-all touch-manipulation ${
                  characterMode === 'photo'
                    ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                    : 'border-[#E4DDD0] bg-white hover:border-[#16213E]/40'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-base text-[#16213E]">
                  <Upload className="w-4 h-4 text-[#14533C]" />
                  Upload 1 Photo From Your Phone
                </div>
                <p className="text-xs text-[#5E667A] mt-1">
                  Matches {childHero}&apos;s real hair, smile, eyes, and likeness.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setCharacterMode('lookalike')}
                className={`rounded-xl border p-4 text-left transition-all touch-manipulation ${
                  characterMode === 'lookalike'
                    ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                    : 'border-[#E4DDD0] bg-white hover:border-[#16213E]/40'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-base text-[#16213E]">
                  <Sparkles className="w-4 h-4 text-[#C88A18]" />
                  No Photo Handy? 3-Tap Lookalike Builder
                </div>
                <p className="text-xs text-[#5E667A] mt-1">
                  Pick hair, skin, eyes, and age in 10 seconds. Zero photo needed.
                </p>
              </button>
            </div>

            {/* Option A: 1-Tap Photo Upload */}
            {characterMode === 'photo' && (
              <div className="rounded-xl border-2 border-dashed border-[#D5CEC0] bg-[#FAF6F0] p-6 text-center space-y-4">
                {uploadedPhotoUrl ? (
                  <div className="space-y-3">
                    <img
                      src={uploadedPhotoUrl}
                      alt={`${childHero} uploaded reference`}
                      className="w-32 h-32 rounded-2xl object-cover mx-auto border-2 border-[#14533C] shadow"
                    />
                    <p className="text-sm font-semibold text-[#14533C]">
                      Photo ready for {childHero}&apos;s 3D storybook portrait
                    </p>
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E4DDD0] bg-white text-xs font-semibold text-[#16213E] cursor-pointer hover:bg-[#FAF6F0]">
                      <RefreshCw className="w-3.5 h-3.5" />
                      Choose a Different Photo
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-center gap-3">
                      <img
                        src={SAMPLE_SHOWCASE.sampleRealPhotoUrl}
                        alt="Sample family photo"
                        className="w-16 h-16 rounded-xl object-cover border border-[#E4DDD0]"
                      />
                      <span className="text-sm font-bold text-[#5E667A]">becomes</span>
                      <img
                        src={SAMPLE_SHOWCASE.sample3dPortraitUrl}
                        alt="Sample 3D portrait"
                        className="w-16 h-16 rounded-xl object-cover border-2 border-[#C88A18]"
                      />
                    </div>
                    <div>
                      <label className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-6 py-3.5 cursor-pointer shadow touch-manipulation">
                        <Upload className="w-5 h-5" />
                        {photoUploading ? 'Uploading Photo...' : `Choose Photo of ${childHero}`}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={photoUploading}
                          onChange={handlePhotoUpload}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <p className="text-xs text-[#5E667A]">
                      Used strictly to illustrate {childHero}&apos;s private film and never shared publicly.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Option B: 3-Tap Lookalike Builder */}
            {characterMode === 'lookalike' && (
              <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 md:p-5 space-y-5">
                {/* Tap 1: Gender & Age */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-[#16213E]">Boy or Girl</label>
                    <div className="grid grid-cols-2 gap-2">
                      {LOOKALIKE_OPTIONS.genders.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setLookalike((p) => ({ ...p, gender: g.id }))}
                          className={`py-2.5 px-3 rounded-lg text-sm font-semibold border touch-manipulation ${
                            lookalike.gender === g.id
                              ? 'bg-[#16213E] text-white border-[#16213E]'
                              : 'bg-white text-[#16213E] border-[#E4DDD0]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-[#16213E]">Age Group</label>
                    <div className="grid grid-cols-3 gap-2">
                      {LOOKALIKE_OPTIONS.ages.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setLookalike((p) => ({ ...p, age: a.id }))}
                          className={`py-2.5 px-2 rounded-lg text-xs font-semibold border touch-manipulation ${
                            lookalike.age === a.id
                              ? 'bg-[#16213E] text-white border-[#16213E]'
                              : 'bg-white text-[#16213E] border-[#E4DDD0]'
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Tap 2: Hair & Skin Tone */}
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-[#16213E]">Hair Style &amp; Color</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {LOOKALIKE_OPTIONS.hair.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => setLookalike((p) => ({ ...p, hair: h.id }))}
                        className={`py-2 px-2.5 rounded-lg text-xs font-semibold border touch-manipulation ${
                          lookalike.hair === h.id
                            ? 'bg-[#16213E] text-white border-[#16213E]'
                            : 'bg-white text-[#16213E] border-[#E4DDD0]'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-bold text-[#16213E]">Skin Tone</label>
                  <div className="flex flex-wrap gap-2.5">
                    {LOOKALIKE_OPTIONS.skin.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setLookalike((p) => ({ ...p, skin: s.id }))}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border touch-manipulation ${
                          lookalike.skin === s.id
                            ? 'bg-[#16213E] text-white border-[#16213E]'
                            : 'bg-white text-[#16213E] border-[#E4DDD0]'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: s.swatch }}
                        />
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tap 3: Eyes & Sweet Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-[#16213E]">Eye Color</label>
                    <div className="grid grid-cols-3 gap-2">
                      {LOOKALIKE_OPTIONS.eyes.map((ey) => (
                        <button
                          key={ey.id}
                          type="button"
                          onClick={() => setLookalike((p) => ({ ...p, eyes: ey.id }))}
                          className={`py-2 px-2 rounded-lg text-xs font-semibold border touch-manipulation ${
                            lookalike.eyes === ey.id
                              ? 'bg-[#16213E] text-white border-[#16213E]'
                              : 'bg-white text-[#16213E] border-[#E4DDD0]'
                          }`}
                        >
                          {ey.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-[#16213E]">Sweet Details (Optional)</label>
                    <div className="flex flex-wrap gap-2">
                      {LOOKALIKE_OPTIONS.details.map((dt) => {
                        const on = lookalike.details.includes(dt.id);
                        return (
                          <button
                            key={dt.id}
                            type="button"
                            onClick={() =>
                              setLookalike((p) => ({
                                ...p,
                                details: on
                                  ? p.details.filter((x) => x !== dt.id)
                                  : [...p.details, dt.id],
                              }))
                            }
                            className={`py-2 px-3 rounded-lg text-xs font-semibold border touch-manipulation ${
                              on
                                ? 'bg-[#14533C] text-white border-[#14533C]'
                                : 'bg-white text-[#16213E] border-[#E4DDD0]'
                            }`}
                          >
                            {dt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[#5E667A]">
                Includes 3 free portrait adjustments once drawn. No email or card required to see {childHero}&apos;s preview.
              </p>
              <button
                type="button"
                disabled={photoUploading}
                onClick={handleGenerateFreePreview}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-7 py-4 shadow-md transition-colors touch-manipulation disabled:opacity-50"
              >
                <Sparkles className="w-5 h-5 text-[#E9C46A]" />
                Create {childHero}&apos;s Free 3D Portrait &amp; Poster
              </button>
            </div>
          </div>
        )}

        {/* ==================== STEP 3: DRAWING -> FREE 3D PORTRAIT + 3 ADJUSTMENTS + POSTER -> EMAIL GATE ==================== */}
        {step === 3 && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-6">
            {previewState === 'drawing' && (
              <div className="py-6 max-w-2xl mx-auto space-y-6">
                <div className="text-center space-y-4">
                  {mainChar?.state === 'done' && mainChar?.mediaUrl ? (
                    <div className="space-y-3">
                      <img
                        src={mainChar.mediaUrl}
                        alt={`${childHero} 3D storybook character preview`}
                        className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl object-cover mx-auto border-2 border-[#C88A18] shadow-md bg-white"
                      />
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-[#14533C]">
                        <Check className="w-3.5 h-3.5" />
                        First look: {childHero}&apos;s 3D character is ready. Painting the movie poster now...
                      </div>
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-[#FAF6F0] border border-[#E4DDD0] flex items-center justify-center mx-auto">
                      <Sparkles className="w-8 h-8 text-[#C88A18] animate-pulse" />
                    </div>
                  )}

                  <h2 className="text-2xl font-bold text-[#16213E]">
                    Illustrating {childHero} in &ldquo;{story.shortLabel}&rdquo;...
                  </h2>
                  <p className="text-sm text-[#5E667A]">
                    {mainChar?.state === 'done'
                      ? `Placing ${childHero} into the theatrical movie poster (${story.scriptureRef})...`
                      : `Step 1 of 2: Painting ${childHero}'s 3D character portrait (~30 sec), then their theatrical movie poster (~30 sec).`}
                  </p>
                  <div className="w-full max-w-md mx-auto h-3 rounded-full bg-[#F2ECE1] overflow-hidden">
                    <div
                      className="h-full bg-[#14533C] transition-all duration-700 rounded-full"
                      style={{ width: `${mainChar?.state === 'done' ? Math.max(drawPct, 68) : drawPct}%` }}
                    />
                  </div>
                  <p className="text-xs font-semibold text-[#16213E] tabular-nums">
                    {mainChar?.state === 'done' ? Math.max(drawPct, 68) : drawPct}% complete · Keep this tab open or save your email below
                  </p>
                </div>

                {/* In-Wait Email Capture (captures lead during the 60s render so nobody is lost if they close the tab) */}
                <div className="rounded-2xl border-2 border-[#16213E]/20 bg-[#FAF6F0] p-4 sm:p-5 space-y-3">
                  {waitEmailSaved || order?.email ? (
                    <div className="flex items-start gap-2.5 text-sm text-[#14533C] font-semibold">
                      <Check className="w-5 h-5 shrink-0 mt-0.5" />
                      <span>
                        Saved to <strong>{order?.email || email}</strong>. We will email {childHero}&apos;s finished 3D poster automatically the moment it is done, and show it right here too.
                      </span>
                    </div>
                  ) : (
                    <form onSubmit={handleSaveWaitEmail} className="space-y-2.5">
                      <p className="text-sm font-bold text-[#16213E]">
                        Want us to email {childHero}&apos;s free 3D poster the second it finishes?
                      </p>
                      <p className="text-xs text-[#5E667A]">
                        Enter your email so you never lose {childHero}&apos;s character sheet even if you switch tabs.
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
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-2.5 shadow touch-manipulation disabled:opacity-50 whitespace-nowrap"
                        >
                          {emailSaving ? 'Saving...' : 'Email My Free Poster'}
                        </button>
                      </div>
                      {emailSuggestion && (
                        <div className="text-xs text-[#2B3A55] bg-white border border-[#E4DDD0] rounded-lg px-3 py-2 flex items-center justify-between">
                          <span>Did you mean <strong>{emailSuggestion}</strong>?</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              setEmail(emailSuggestion);
                              handleSaveWaitEmail(e, emailSuggestion);
                            }}
                            className="font-bold text-[#14533C] underline"
                          >
                            Use {emailSuggestion}
                          </button>
                        </div>
                      )}
                    </form>
                  )}

                  {/* Play real sample blessing song right inside the wait card */}
                  <div className="pt-3 border-t border-[#E4DDD0] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#2B3A55]">
                      While we paint, hear a real custom vocal blessing song:
                    </span>
                    <button
                      type="button"
                      onClick={toggleSampleSong}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#14533C]/30 bg-white hover:bg-[#F2ECE1] text-[#14533C] font-bold text-xs px-3.5 py-2 touch-manipulation"
                    >
                      {sampleSongPlaying ? <VolumeX className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
                      {sampleSongPlaying ? 'Pause Blessing Song' : 'Play Sample Blessing Song'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {previewState === 'failed' && (
              <div className="py-8 max-w-lg mx-auto text-center space-y-4">
                <h2 className="text-xl font-bold text-[#16213E]">
                  Our studio easel hit a brief pause
                </h2>
                <p className="text-sm text-[#5E667A]">
                  Tap below to retry {childHero}&apos;s free 3D portrait and poster at no charge, or proceed straight to your film package and our illustrators will craft it with your order.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleGenerateFreePreview}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#16213E] text-white font-bold text-sm px-5 py-3"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Retry Free 3D Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#16213E] text-[#16213E] font-bold text-sm px-5 py-3"
                  >
                    Continue to Film Packages
                  </button>
                </div>
              </div>
            )}

            {previewState === 'ready' && (
              <div className="space-y-6">
                <div className="text-center max-w-2xl mx-auto space-y-1.5">
                  <h2 className="text-2xl md:text-3xl font-bold text-[#16213E]">
                    Meet {childHero}: Star of &ldquo;{poster?.title || `${childHero}: ${story.posterSuffix}`}&rdquo;
                  </h2>
                  <p className="text-sm text-[#5E667A]">
                    Your free 3D character sheet and theatrical poster are ready. You can tweak {childHero}&apos;s look up to 3 times free before locking in your movie.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  {/* Left: 3D Character Portrait + 3 Free Adjustments */}
                  <div className="md:col-span-5 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 space-y-3">
                    {mainChar?.mediaUrl && (
                      <img
                        src={mainChar.mediaUrl}
                        alt={`${childHero} 3D character portrait`}
                        className="w-full aspect-square rounded-xl object-cover border border-[#E4DDD0] shadow-sm bg-white"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[#16213E]">{childHero}&apos;s 3D Character Sheet</p>
                        <p className="text-xs text-[#5E667A] tabular-nums">
                          {editsLeft} of 3 free adjustments remaining
                        </p>
                      </div>
                      {editsLeft > 0 && (
                        <button
                          type="button"
                          onClick={() => setAdjustOpen((v) => !v)}
                          className="px-3 py-1.5 rounded-lg border border-[#16213E]/30 bg-white text-xs font-bold text-[#16213E] hover:bg-[#FAF6F0] touch-manipulation"
                        >
                          {adjustOpen ? 'Close' : 'Adjust Look'}
                        </button>
                      )}
                    </div>

                    {adjustOpen && editsLeft > 0 && (
                      <div className="pt-2 border-t border-[#E4DDD0] space-y-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {['Make hair curlier', 'Add cute glasses', 'Lighter hair color', 'Bigger smile'].map(
                            (chip) => (
                              <button
                                key={chip}
                                type="button"
                                disabled={adjustBusy}
                                onClick={() => handleAdjustCharacter(chip)}
                                className="px-2.5 py-1 rounded-md bg-white border border-[#E4DDD0] text-xs font-medium text-[#16213E] hover:border-[#16213E]"
                              >
                                {chip}
                              </button>
                            )
                          )}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={adjustText}
                            onChange={(e) => setAdjustText(e.target.value)}
                            placeholder="Or type any change (e.g. add freckles)"
                            className="flex-1 rounded-lg border border-[#D5CEC0] bg-white px-3 py-2 text-base text-[#16213E]"
                          />
                          <button
                            type="button"
                            disabled={adjustBusy || !adjustText.trim()}
                            onClick={() => handleAdjustCharacter()}
                            className="px-3.5 py-2 rounded-lg bg-[#16213E] text-white text-xs font-bold disabled:opacity-50"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Personalized 3D Movie Poster + Email Save Gate */}
                  <div className="md:col-span-7 space-y-5">
                    {poster?.mediaUrl && (
                      <div className="rounded-xl border border-[#E4DDD0] bg-[#16213E] p-3 shadow-md max-w-sm mx-auto">
                        <img
                          src={poster.mediaUrl}
                          alt={poster.title || `${childHero} Movie Poster`}
                          className="w-full rounded-lg object-cover"
                        />
                      </div>
                    )}

                    {order?.email ? (
                      <div className="rounded-xl border-2 border-[#16213E] bg-[#FAF6F0] p-5 space-y-3.5">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#14533C]">
                          <Check className="w-4 h-4 shrink-0" />
                          <span>Saved &amp; emailed to {order.email}</span>
                        </div>
                        <h3 className="text-lg font-bold text-[#16213E]">
                          Ready to Turn {childHero}&apos;s Poster Into a 3D Movie &amp; Blessing Song?
                        </h3>
                        <p className="text-xs text-[#5E667A]">
                          Watch our unedited 90-second sample movie, hear a real blessing song, and pick your keepsake edition with an instant printable Golden Gift Ticket.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setStep(4);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-6 py-3.5 shadow touch-manipulation"
                        >
                          <Sparkles className="w-4 h-4 text-[#E9C46A]" />
                          See {childHero}&apos;s Film &amp; Song Packages
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleSaveEmailLead}
                        className="rounded-xl border-2 border-[#16213E] bg-[#FAF6F0] p-5 space-y-3.5"
                      >
                        <h3 className="text-lg font-bold text-[#16213E]">
                          Save {childHero}&apos;s Free Poster &amp; Unlock Your Movie Options
                        </h3>
                        <p className="text-xs text-[#5E667A]">
                          Enter your email so we can keep {childHero}&apos;s 3D character sheet saved and send your private watch link and printable Golden Gift Ticket when ready.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="your.email@example.com"
                            className="flex-1 rounded-xl border border-[#D5CEC0] bg-white px-4 py-3 text-base text-[#16213E] focus:border-[#16213E] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={emailSaving}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-base px-6 py-3.5 shadow touch-manipulation disabled:opacity-50"
                          >
                            {emailSaving ? 'Saving...' : 'Save & See Film Packages'}
                          </button>
                        </div>
                        {emailSuggestion && (
                          <div className="text-xs text-[#2B3A55] bg-white border border-[#E4DDD0] rounded-lg px-3 py-2 flex items-center justify-between">
                            <span>Did you mean <strong>{emailSuggestion}</strong>?</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                setEmail(emailSuggestion);
                                handleSaveEmailLead(e, emailSuggestion);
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
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== STEP 4: REAL SAMPLE MOVIE + REAL BLESSING SONG + TOP-DOWN PRICING ==================== */}
        {step === 4 && (
          <div className="space-y-7">
            {/* Chapter 1 Personalized Open Picture Book Spread */}
            <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 flex gap-3 justify-center">
                  {poster?.mediaUrl ? (
                    <img
                      src={poster.mediaUrl}
                      alt={`${childHero} Movie Poster`}
                      className="w-40 sm:w-48 rounded-xl object-cover border border-[#E4DDD0] shadow"
                    />
                  ) : (
                    <img
                      src={story.thumbUrl}
                      alt={story.title}
                      className="w-48 rounded-xl object-cover border border-[#E4DDD0] shadow"
                    />
                  )}
                  {mainChar?.mediaUrl && (
                    <img
                      src={mainChar.mediaUrl}
                      alt={`${childHero} 3D Character`}
                      className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl object-cover border-2 border-[#C88A18] shadow self-end -ml-8 bg-white"
                    />
                  )}
                </div>
                <div className="md:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-2xl font-bold text-[#16213E]">
                      {poster?.title || `${childHero}: ${story.posterSuffix}`}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="text-xs font-semibold text-[#14533C] underline"
                    >
                      View or adjust {childHero}&apos;s portrait
                    </button>
                  </div>
                  <div className="rounded-xl bg-[#FAF6F0] border border-[#E4DDD0] p-4 space-y-2">
                    <p className="text-sm font-bold text-[#16213E]">
                      Chapter 1 Preview: {story.defaultChapters[0]}
                    </p>
                    <p className="text-sm text-[#2B3A55] leading-relaxed font-serif">
                      &ldquo;{chapter1Teaser || `High on the quiet hills outside Bethlehem, ${childHero} walked beside a gentle donkey when the brightest star lit the path below.`}&rdquo;
                    </p>
                    <p className="text-xs font-semibold text-[#14533C] pt-1">
                      Anchored to {story.memoryVerseRef}: &ldquo;{story.memoryVerseText}&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Real Full Sample Movie + Real Sample Vocal Blessing Song RIGHT ABOVE Pricing */}
            <div className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl md:text-2xl font-bold text-[#16213E]">
                  Watch a Real Finished Film &amp; Hear a Real Custom Blessing Song Before You Decide
                </h2>
                <p className="text-sm text-[#5E667A]">
                  Unedited 90-second family film and custom vocal blessing song made with our exact 3D storybook pipeline.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-7">
                  <video
                    src={SAMPLE_SHOWCASE.sampleMovieUrl}
                    poster={SAMPLE_SHOWCASE.samplePosterUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full aspect-video rounded-xl bg-[#16213E] border border-[#E4DDD0] shadow"
                  />
                </div>
                <div className="lg:col-span-5 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#16213E] text-[#E9C46A] flex items-center justify-center shrink-0">
                      <Music className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-[#16213E]">
                        Sample Custom Vocal Blessing Song
                      </p>
                      <p className="text-xs text-[#5E667A]">
                        Included in the Family Heirloom Bundle ($64.90)
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[#2B3A55] leading-relaxed">
                    Sings {childHero}&apos;s first name, who gave the gift ({giftGiver}), and weaves {story.memoryVerseRef} plus the Aaronic Blessing (Numbers 6:24-26) into an original acoustic keepsake song.
                  </p>
                  <audio
                    controls
                    preload="none"
                    src={SAMPLE_SHOWCASE.sampleBlessingSongUrl}
                    className="w-full h-10"
                  />
                </div>
              </div>
            </div>

            {/* Top-Down 3-Tier Pricing Block */}
            <div id="offer" className="bg-white rounded-2xl border border-[#E4DDD0] p-5 md:p-7 shadow-sm space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-2xl md:text-3xl font-bold text-[#16213E]">
                  Choose {childHero}&apos;s Keepsake Edition
                </h2>
                <p className="text-sm text-[#5E667A]">
                  Printed custom books have already passed Christmas shipping cutoffs. Your digital film, blessing song, and printable Golden Gift Ticket deliver online in time for Christmas morning.
                </p>
              </div>

              <div className="space-y-3.5" role="radiogroup" aria-label="Choose your keepsake edition">
                {PRICING_TIERS.map((tier) => {
                  const selected = tierId === tier.id;
                  return (
                    <div
                      key={tier.id}
                      onClick={() => setTierId(tier.id)}
                      role="radio"
                      aria-checked={selected}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setTierId(tier.id);
                        }
                      }}
                      className={`cursor-pointer rounded-2xl border p-4 md:p-5 transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16213E] ${
                        selected
                          ? 'border-[#16213E] ring-2 ring-[#16213E] bg-[#FAF6F0]'
                          : 'border-[#E4DDD0] bg-white hover:border-[#16213E]/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                selected ? 'border-[#16213E] bg-[#16213E]' : 'border-[#9AA1B2]'
                              }`}
                            >
                              {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                            </span>
                            <span className="font-bold text-lg text-[#16213E]">{tier.label}</span>
                            {tier.badge && (
                              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#C88A18]/20 text-[#16213E] border border-[#C88A18]/50">
                                {tier.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5E667A] pl-7">{tier.oldWayCompare}</p>
                        </div>

                        <div className="text-right tabular-nums">
                          <span className="text-2xl font-extrabold text-[#16213E]">{tier.priceLabel}</span>
                          <p className="text-[11px] text-[#5E667A]">One-time gift</p>
                        </div>
                      </div>

                      <ul className="mt-3 pl-7 space-y-1.5 text-sm text-[#2B3A55]">
                        {tier.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-[#14533C] shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>

              {/* Promo Code Toggle */}
              <div className="pt-1">
                {!showPromo ? (
                  <button
                    type="button"
                    onClick={() => setShowPromo(true)}
                    className="text-xs font-semibold text-[#5E667A] underline hover:text-[#16213E]"
                  >
                    Have a promo or reward code?
                  </button>
                ) : (
                  <div className="flex items-center gap-2 max-w-xs">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Promo code"
                      className="flex-1 rounded-lg border border-[#D5CEC0] bg-white px-3 py-2 text-base text-[#16213E]"
                    />
                  </div>
                )}
              </div>

              {/* Primary Express Checkout CTA */}
              <div className="rounded-xl bg-[#FAF6F0] border border-[#E4DDD0] p-4 md:p-5 space-y-3">
                <button
                  type="button"
                  disabled={checkoutBusy}
                  onClick={handleStartCheckout}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-lg px-6 py-4 shadow-lg transition-colors touch-manipulation disabled:opacity-50"
                >
                  <Gift className="w-5 h-5 text-[#E9C46A]" />
                  {checkoutBusy
                    ? 'Opening Secure Checkout...'
                    : `Order ${childHero}'s ${activeTier.label} (${activeTier.priceLabel})`}
                </button>

                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-[#2B3A55] font-medium text-center">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-[#14533C]" />
                    Apple Pay, Google Pay &amp; Card via Stripe
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Tv className="w-4 h-4 text-[#14533C]" />
                    Printable Golden Gift Ticket right after checkout
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-4 h-4 text-[#14533C]" />
                    14-day full refund guarantee
                  </span>
                </div>
              </div>

              {/* Honest FAQ + Inline Fix Request Support Drawer */}
              <div className="pt-4 border-t border-[#E4DDD0] space-y-4">
                <h3 className="text-lg font-bold text-[#16213E]">Common Questions From Parents &amp; Grandparents</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="rounded-xl border border-[#E4DDD0] p-4 space-y-1">
                    <p className="font-bold text-[#16213E]">Will it be ready in time for Christmas morning?</p>
                    <p className="text-[#5E667A] text-xs leading-relaxed">
                      Yes. Right after checkout you receive your printable Golden Under-the-Tree QR Gift Ticket and full chapter script to approve, and your HD movie + song finish online within minutes of approval.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4DDD0] p-4 space-y-1">
                    <p className="font-bold text-[#16213E]">Is there any recurring subscription?</p>
                    <p className="text-[#5E667A] text-xs leading-relaxed">
                      No. Your personalized Bible movie is a single one-time payment ({activeTier.priceLabel}). You own the downloadable MP4 movie, MP3 song, and printable PDF storybook forever.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4DDD0] p-4 space-y-1">
                    <p className="font-bold text-[#16213E]">How do we watch it on our living-room TV?</p>
                    <p className="text-[#5E667A] text-xs leading-relaxed">
                      Scan the QR code on the Golden Gift Ticket or open your private watch link on any Smart TV, Apple TV/AirPlay, Chromecast, iPad, or phone. No app install or login needed, and no price ever appears on the gift watch screen.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4DDD0] p-4 space-y-1">
                    <p className="font-bold text-[#16213E]">Is the story faithful to the Bible?</p>
                    <p className="text-[#5E667A] text-xs leading-relaxed">
                      Yes. Every story is anchored to its Scripture passage ({story.scriptureRef}), never invents unscriptural lines for Jesus, and lets you read and approve every word of the script before animation begins.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#FAF6F0] border border-[#E4DDD0] p-4">
                  <button
                    type="button"
                    onClick={() => setFixOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16213E]"
                  >
                    <HelpCircle className="w-4 h-4 text-[#5E667A]" />
                    Want our team to fix something on {childHero}&apos;s preview first? Tap here.
                  </button>
                  {fixOpen && (
                    <form onSubmit={submitFixRequest} className="mt-3 space-y-2">
                      {fixSent ? (
                        <p className="text-xs font-semibold text-[#14533C]">
                          Sent! Ryan received your note and will reply by email shortly.
                        </p>
                      ) : (
                        <>
                          <textarea
                            rows={2}
                            value={fixText}
                            onChange={(e) => setFixText(e.target.value)}
                            placeholder="Tell us what you need adjusted or ask any question..."
                            className="w-full rounded-lg border border-[#D5CEC0] bg-white px-3 py-2 text-base text-[#16213E]"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-lg bg-[#16213E] text-white text-xs font-bold"
                          >
                            Send Note to Studio
                          </button>
                        </>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Full Sample Film Modal */}
      {showFullSampleModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setShowFullSampleModal(false)}
        >
          <div
            className="bg-[#16213E] rounded-2xl max-w-3xl w-full p-4 space-y-3 border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-white">
              <span className="font-bold text-sm">
                Sample Film: Caleb &amp; The Star of Bethlehem (From Grandma &amp; Grandpa)
              </span>
              <button
                type="button"
                onClick={() => setShowFullSampleModal(false)}
                className="text-xs font-bold px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25"
              >
                Close
              </button>
            </div>
            <video
              src={SAMPLE_SHOWCASE.sampleMovieUrl}
              poster={SAMPLE_SHOWCASE.samplePosterUrl}
              controls
              autoPlay
              playsInline
              className="w-full aspect-video rounded-xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
