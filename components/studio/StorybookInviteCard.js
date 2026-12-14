'use client';

import Link from 'next/link';
import { Sparkles, Music, Play, Gift } from 'lucide-react';
import { matchStoryContextForPage } from '@/lib/studio/config';
import { trackStudioGoal } from '@/lib/studio/trackClient';

function copyForAngle(angle, story, label, leadVerse) {
  const cleanLabel = String(label || '').replace(/^"|"$/g, '').trim();
  if (angle === 'baptism') {
    return {
      heading: 'Give a Personalized 3D Baptism & Blessing Song Keepsake Film',
      body: `Turn ${leadVerse?.reference || 'Numbers 6:24-26'} into a 3-minute 3D animated Bible storybook film and original vocal blessing song starring your child, grandchild, or godchild. Preview their 3D character portrait and movie poster free in 25 seconds.`,
      cta: 'Preview Free 3D Portrait & Poster',
    };
  }
  if (angle === 'noah') {
    return {
      heading: "Put Your Child or Grandchild Aboard Noah's Ark in 3D",
      body: 'Let them walk up the timber ramp beside Noah, sing to the animals two by two, and watch God’s rainbow promise fill the sky, complete with a custom vocal blessing song and printable Golden Gift Ticket.',
      cta: "Preview Their Free Noah's Ark Poster",
    };
  }
  if (angle === 'david') {
    return {
      heading: 'Put Your Child or Grandchild Beside Young David in the Valley of Elah',
      body: 'Turn 1 Samuel 17 into a personalized 3D animated storybook movie and custom vocal blessing song starring your child or grandchild. Preview their 3D portrait and movie poster free before entering an email.',
      cta: 'Preview Their Free 3D Movie Poster',
    };
  }
  if (angle === 'daniel') {
    return {
      heading: 'Put Your Child or Grandchild Inside Daniel & the Friendly Lions in 3D',
      body: `Weave ${cleanLabel && cleanLabel !== 'this page' ? `${cleanLabel} and ` : ''}${leadVerse?.reference || story.memoryVerseRef} into a soothing 3D animated Bible movie and custom vocal blessing song. Free 3D portrait and poster preview in 25 seconds.`,
      cta: 'Preview Free 3D Portrait & Poster',
    };
  }
  if (angle === 'reading_plan') {
    return {
      heading: 'Finish Your Reading Plan With Weekly Animated Stories & Verbatim Scripture Songs',
      body: 'Built for visual and auditory learners: listen to word-for-word World English Bible passages set to acoustic music ($39/yr), or put a child or grandchild inside their own 3D animated Bible movie for Christmas morning.',
      cta: 'Hear Verbatim Scripture Songs ($39/yr)',
      primaryIsClub: true,
    };
  }
  return {
    heading: 'Put Your Child or Grandchild Inside a 3D Animated Bible Movie & Blessing Song',
    body: `Bring ${leadVerse?.reference || story.scriptureRef} to life on your living-room TV this Christmas. Upload one photo (or use our 3-tap lookalike builder) to preview their 3D storybook portrait and movie poster free in 25 seconds, with an instant printable Golden Gift Ticket.`,
    cta: 'Preview Free 3D Portrait & Poster',
  };
}

export default function StorybookInviteCard({
  verses = [],
  slug = '',
  returnPath = '',
  label = 'this page',
  compact = false,
}) {
  const leadVerse = verses?.[0] || null;
  const ctx = matchStoryContextForPage({ slug, label, returnPath, leadVerse });
  const copy = copyForAngle(ctx.angle, ctx.story, label, leadVerse);

  const studioParams = new URLSearchParams({
    story: ctx.storyId,
    occ: ctx.occasionId,
    ...(returnPath ? { from: returnPath } : slug ? { from: `/${slug}` } : {}),
    ...(ctx.verseRef ? { verse: ctx.verseRef } : {}),
  });
  const studioHref = `/create?${studioParams.toString()}`;
  const clubHref = `/club?from=${encodeURIComponent(returnPath || (slug ? `/${slug}` : '/'))}`;

  const handleTrack = (dest) => {
    trackStudioGoal('cta_click', {
      stepId: dest,
      entryPage: returnPath || `/${slug}`,
      storySlug: ctx.storyId,
      occasion: ctx.occasionId,
      meta: { dest, slug },
    });
  };

  return (
    <div
      className={`rounded-2xl border border-[#E4DDD0] bg-[#FAF6F0] text-[#16213E] ${
        compact ? 'p-4 md:p-5' : 'p-5 md:p-6'
      } shadow-sm`}
    >
      <div className="flex flex-col md:flex-row md:items-center gap-5 justify-between">
        <div className="flex items-start gap-4 max-w-2xl">
          <img
            src={ctx.story.thumbUrl}
            alt={ctx.story.title}
            loading="lazy"
            className="hidden sm:block w-28 h-20 md:w-32 md:h-24 rounded-xl object-cover border border-[#E4DDD0] shrink-0 bg-[#16213E]"
          />
          <div className="space-y-1.5">
            <h3 className="text-lg md:text-xl font-bold text-[#16213E] leading-snug text-balance">
              {copy.heading}
            </h3>
            <p className="text-sm text-[#2B3A55] leading-relaxed">{copy.body}</p>
            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#14533C]">
              <span>Free 3D poster preview · No card required</span>
              <span>Zero shipping delay (printable Golden Gift Ticket tonight)</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 shrink-0 md:min-w-[235px]">
          {copy.primaryIsClub ? (
            <>
              <Link
                href={clubHref}
                onClick={() => handleTrack('club_primary')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-3.5 shadow transition-colors touch-manipulation"
              >
                <Music className="w-4 h-4 text-[#E9C46A]" />
                {copy.cta}
              </Link>
              <Link
                href={studioHref}
                onClick={() => handleTrack('studio_secondary')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16213E]/25 bg-white hover:bg-[#F2ECE1] text-[#16213E] font-semibold text-xs px-4 py-2.5 transition-colors touch-manipulation"
              >
                <Gift className="w-3.5 h-3.5 text-[#C88A18]" />
                Kids / Grandkids 3D Bible Movie
              </Link>
            </>
          ) : (
            <>
              <Link
                href={studioHref}
                onClick={() => handleTrack('studio_primary')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-sm px-5 py-3.5 shadow transition-colors touch-manipulation"
              >
                <Sparkles className="w-4 h-4 text-[#E9C46A]" />
                {copy.cta}
              </Link>
              <Link
                href={clubHref}
                onClick={() => handleTrack('club_secondary')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16213E]/25 bg-white hover:bg-[#F2ECE1] text-[#16213E] font-semibold text-xs px-4 py-2 transition-colors touch-manipulation"
              >
                <Play className="w-3 h-3 text-[#14533C]" />
                Hear Verbatim Scripture Songs ($39/yr)
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
