'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, Music, Play, Square, Gift, Volume2 } from 'lucide-react';
import {
  BIBLE_STORIES,
  SAMPLE_SHOWCASE,
  getStoryConfig,
  matchStoryContextForPage,
  matchSongContextForPage,
} from '@/lib/studio/config';
import { trackStudioGoal } from '@/lib/studio/trackClient';

function copyForAngle(angle, story, label, leadVerse) {
  const cleanLabel = String(label || '').replace(/^"|"$/g, '').trim();
  if (angle === 'baptism') {
    return {
      heading: 'Put Your Child or Godchild Inside a 3D Baptism & Blessing Song Movie',
      body: `Turn ${leadVerse?.reference || 'Numbers 6:24-26'} into a 3-minute 3D animated Bible storybook film and custom vocal blessing song starring your child, grandchild, or godchild.`,
      cta: 'Preview Free 3D Movie Poster',
    };
  }
  if (angle === 'noah') {
    return {
      heading: "Put Your Child or Grandchild Aboard Noah's Ark in a 3D Animated Movie",
      body: 'Let them walk up the timber ramp beside Noah, welcome the animals two by two, and hear their own name sung in a custom vocal blessing song.',
      cta: "Preview Free Noah's Ark Poster",
    };
  }
  if (angle === 'david') {
    return {
      heading: 'Put Your Child or Grandchild Beside Young David in a 3D Bible Movie',
      body: 'Turn 1 Samuel 17 into a 3D animated storybook movie and custom vocal blessing song starring your child or grandchild on your living-room TV.',
      cta: 'Preview Free 3D Movie Poster',
    };
  }
  if (angle === 'daniel') {
    return {
      heading: 'Put Your Child or Grandchild Inside Daniel & the Friendly Lions in 3D',
      body: `Weave ${cleanLabel && cleanLabel !== 'this page' ? `${cleanLabel} and ` : ''}${leadVerse?.reference || story.memoryVerseRef} into a comforting 3D animated Bible movie and custom vocal blessing song.`,
      cta: 'Preview Free 3D Movie Poster',
    };
  }
  if (angle === 'reading_plan') {
    return {
      heading: 'See & Hear Scripture Come Alive: 3D Kids Bible Movies + Verbatim Songs',
      body: 'Put a child or grandchild inside their own 3D animated Bible movie for Christmas morning, or listen to word-for-word World English Bible passages sung to acoustic music ($39/yr).',
      cta: 'Preview Free 3D Movie Poster',
    };
  }
  return {
    heading: 'Put Your Child or Grandchild Inside a 3D Animated Bible Movie & Blessing Song',
    body: `Bring ${leadVerse?.reference || story.scriptureRef} to life on your TV on Christmas morning, with an instant printable Golden Gift Ticket to slip under the tree tonight.`,
    cta: 'Preview Free 3D Movie Poster',
  };
}

export default function StorybookInviteCard({
  verses = [],
  slug = '',
  returnPath = '',
  label = 'this page',
  compact = false,
}) {
  const router = useRouter();
  const leadVerse = verses?.[0] || null;
  const ctx = matchStoryContextForPage({ slug, label, returnPath, leadVerse });
  const songCtx = matchSongContextForPage({ slug, label, returnPath, leadVerse });
  const [selectedStoryId, setSelectedStoryId] = useState(ctx.storyId);
  const [childName, setChildName] = useState('');
  const [videoVisible, setVideoVisible] = useState(false);
  const [playingSong, setPlayingSong] = useState(false);

  const cardRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => {
    setSelectedStoryId(ctx.storyId);
  }, [ctx.storyId]);

  // Lazy-attach the 1.2 MB hero video only when the card approaches the viewport so LCP stays untouched
  useEffect(() => {
    if (compact || videoVisible) return undefined;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVideoVisible(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVideoVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '280px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [compact, videoVisible]);

  const activeStory = getStoryConfig(selectedStoryId);
  const copy = copyForAngle(
    selectedStoryId === ctx.storyId ? ctx.angle : selectedStoryId,
    activeStory,
    label,
    leadVerse
  );
  const entryPage = returnPath || (slug ? `/${slug}` : '/');
  const trimmedName = childName.trim().slice(0, 40);

  function buildStudioHref(nameVal = trimmedName) {
    const p = new URLSearchParams({
      story: selectedStoryId,
      occ: ctx.occasionId,
      from: entryPage,
    });
    if (ctx.verseRef) p.set('verse', ctx.verseRef);
    if (nameVal) {
      p.set('name', nameVal);
      p.set('step', '2');
    }
    return `/create?${p.toString()}`;
  }

  const clubHref = `/club?from=${encodeURIComponent(entryPage)}`;
  const songHref = `/song?occ=${encodeURIComponent(songCtx.occasionId)}&from=${encodeURIComponent(entryPage)}${leadVerse?.reference ? `&verse=${encodeURIComponent(leadVerse.reference)}` : ''}`;
  const sampleSong = SAMPLE_SHOWCASE.verbatimSongs[0];

  function handleStudioSubmit(e) {
    e.preventDefault();
    const targetHref = buildStudioHref(trimmedName);
    trackStudioGoal('cta_click', {
      stepId: trimmedName ? 'card_magic_name' : 'card_primary',
      entryPage,
      storySlug: selectedStoryId,
      occasion: ctx.occasionId,
      meta: { hasTypedName: Boolean(trimmedName), compact, slug },
    });
    router.push(targetHref);
  }

  function handleClubClick() {
    trackStudioGoal('cta_click', {
      stepId: compact ? 'card_compact_club' : 'card_club',
      entryPage,
      storySlug: selectedStoryId,
      occasion: ctx.occasionId,
      meta: { compact, slug },
    });
  }

  function toggleInlineSong() {
    const el = audioRef.current;
    if (!el) return;
    if (playingSong) {
      el.pause();
      setPlayingSong(false);
    } else {
      trackStudioGoal('cta_click', {
        stepId: 'inline_song_sample',
        entryPage,
        storySlug: selectedStoryId,
        occasion: ctx.occasionId,
      });
      el.play()
        .then(() => setPlayingSong(true))
        .catch(() => {});
    }
  }

  if (compact) {
    return (
      <div className="rounded-2xl border-2 border-[#D8CEBE] bg-[#FAF6F0] text-[#16213E] p-4 md:p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-2xl">
            <img
              src="/samples/caleb-poster.jpg"
              alt="Sample 3D Bible movie poster"
              loading="lazy"
              className="w-16 h-24 rounded-xl object-cover border border-[#C9BFA9] shrink-0 shadow-sm bg-[#0B1222]"
            />
            <div className="space-y-1">
              <h3 className="text-base md:text-lg font-bold text-[#16213E] leading-snug">
                {copy.heading}
              </h3>
              <p className="text-xs md:text-sm text-[#2B3A55] leading-relaxed">
                Free 3D character portrait &amp; movie poster preview in under a minute. Instant printable Golden Gift Ticket for Christmas morning (no shipping wait).
              </p>
            </div>
          </div>

          <form onSubmit={handleStudioSubmit} className="flex flex-col sm:flex-row gap-2 shrink-0">
            <input
              type="text"
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder="Child's first name..."
              aria-label="Child or grandchild's first name"
              className="rounded-xl border border-[#C9BFA9] bg-white px-3.5 py-2.5 text-base text-[#16213E] placeholder:text-[#6E768A] focus:outline-none focus:border-[#16213E] sm:w-44"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-4 py-2.5 shadow transition-colors whitespace-nowrap touch-manipulation"
            >
              <Sparkles className="w-4 h-4 text-[#E9C46A]" />
              {trimmedName ? `See ${trimmedName}'s 3D Poster` : 'Free 3D Poster'}
            </button>
            <Link
              href={clubHref}
              onClick={handleClubClick}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16213E]/25 bg-white hover:bg-[#F2ECE1] text-[#16213E] font-semibold text-xs px-3.5 py-2.5 transition-colors whitespace-nowrap touch-manipulation"
            >
              <Music className="w-3.5 h-3.5 text-[#14533C]" />
              Verbatim Songs ($39/yr)
            </Link>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={cardRef}
      className="rounded-2xl border-2 border-[#D8CEBE] bg-[#FAF6F0] text-[#16213E] shadow-md overflow-hidden"
    >
      <audio
        ref={audioRef}
        src={sampleSong.audioUrl}
        preload="none"
        onEnded={() => setPlayingSong(false)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Visual 3D Cinema Frame: visible on BOTH mobile (390px) and desktop (1280px) */}
        <div className="lg:col-span-5 relative bg-[#0B1222] min-h-[215px] sm:min-h-[245px] overflow-hidden">
          {videoVisible ? (
            <video
              src={SAMPLE_SHOWCASE.heroLoopUrl}
              poster={activeStory.thumbUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover min-h-[215px] sm:min-h-[245px]"
            />
          ) : (
            <img
              src={activeStory.thumbUrl}
              alt={activeStory.title}
              className="w-full h-full object-cover min-h-[215px] sm:min-h-[245px]"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1222] via-[#0B1222]/30 to-black/25 pointer-events-none" />

          {/* Top pill inside video frame */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1222]/85 border border-[#E9C46A]/50 px-2.5 py-1 text-[11px] font-bold text-[#FAF6F0] backdrop-blur-sm">
              <Gift className="w-3 h-3 text-[#E9C46A]" />
              Instant Digital + Printable Gift Ticket
            </span>
          </div>

          {/* Bottom floating real 3D poster proof inside video frame */}
          <div className="absolute bottom-3 left-3 right-3 flex items-end gap-3">
            <img
              src={SAMPLE_SHOWCASE.samplePosterUrl}
              alt="Caleb: The Star of Bethlehem 3D Movie Poster"
              loading="lazy"
              className="w-14 sm:w-16 rounded-lg border-2 border-[#E9C46A]/80 shadow-xl shrink-0"
            />
            <div className="min-w-0 text-white pb-0.5">
              <div className="text-xs sm:text-sm font-bold leading-tight truncate">
                {trimmedName
                  ? `${trimmedName}: ${activeStory.posterSuffix}`
                  : 'Caleb: The Star of Bethlehem'}
              </div>
              <div className="text-[11px] text-[#E9C46A] font-medium leading-snug">
                3-min 3D movie + custom vocal blessing song
              </div>
            </div>
          </div>
        </div>

        {/* Right Interactive Conversion Column */}
        <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col justify-between gap-3.5">
          <div className="space-y-2.5">
            <h3 className="text-xl sm:text-2xl font-bold text-[#16213E] leading-tight text-balance">
              {copy.heading}
            </h3>
            <p className="text-sm text-[#2B3A55] leading-relaxed">{copy.body}</p>

            {/* 1-Tap Adventure Picker */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5" role="group" aria-label="Choose Bible story">
              {BIBLE_STORIES.map((s) => {
                const active = s.id === selectedStoryId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStoryId(s.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors touch-manipulation ${
                      active
                        ? 'bg-[#16213E] text-white shadow-sm'
                        : 'bg-white border border-[#D8CEBE] text-[#2B3A55] hover:bg-[#F2ECE1]'
                    }`}
                  >
                    {s.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Instant Magic Name Input -> Jumps straight to Step 2 */}
          <form onSubmit={handleStudioSubmit} className="space-y-2">
            <div className="flex flex-col gap-2">
              <input
                type="text"
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="Enter child or grandchild's first name..."
                aria-label="Enter child or grandchild's first name"
                className="w-full min-w-0 rounded-xl border border-[#BFB39C] bg-white px-3.5 py-3 text-base text-[#16213E] placeholder:text-[#6E768A] focus:outline-none focus:border-[#16213E] focus:ring-2 focus:ring-[#16213E]/15"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-3.5 shadow-md transition-colors touch-manipulation"
              >
                <Sparkles className="w-4 h-4 text-[#E9C46A] shrink-0" />
                <span>{trimmedName ? `See ${trimmedName}'s Free 3D Poster` : copy.cta}</span>
              </button>
            </div>
            <p className="text-xs font-semibold text-[#14533C]">
              Free 3D character &amp; movie poster preview · Photo or 3-tap lookalike (no photo needed) · No card required
            </p>
          </form>

          {/* Solo Adult Reader Strip: Custom Prayer Song ($24.90, Free 30s Preview) + Verbatim Song Sample */}
          <div className="pt-2.5 border-t border-[#E4DDD0] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleInlineSong}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#14533C]/30 bg-white hover:bg-[#F2ECE1] text-[#14533C] font-bold px-3 py-1 transition-colors touch-manipulation"
              >
                {playingSong ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    Pause Psalm 23 Sample
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Play Psalm 23 Song
                  </>
                )}
              </button>
              <Link
                href={songHref}
                prefetch={false}
                rel="nofollow"
                onClick={() =>
                  trackStudioGoal('cta_click', {
                    stepId: 'card_custom_song',
                    entryPage,
                    occasion: songCtx.occasionId,
                    meta: { slug, productType: 'song' },
                  })
                }
                className="inline-flex items-center gap-1 rounded-full border border-[#C88A18]/50 bg-[#FAF6F0] hover:bg-[#F2ECE1] text-[#16213E] font-bold px-3 py-1 transition-colors"
              >
                <Music className="w-3 h-3 text-[#C88A18]" />
                Custom Prayer Song (Free 30s Preview)
              </Link>
            </div>

            <Link
              href={clubHref}
              onClick={handleClubClick}
              className="inline-flex items-center gap-1 font-bold text-[#16213E] hover:text-[#14533C] underline underline-offset-2"
            >
              <Play className="w-3 h-3 text-[#14533C]" />
              Verbatim Songs Club ($39/yr)
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
