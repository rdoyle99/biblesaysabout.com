'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, Music } from 'lucide-react';
import { matchStoryContextForPage } from '@/lib/studio/config';
import { trackStudioGoal } from '@/lib/studio/trackClient';

const DEFAULT_HEADING = 'Put Your Child or Grandchild Inside a 3D Animated Bible Movie & Blessing Song';
const HEADINGS = {
  baptism: 'Put Your Child or Godchild Inside a 3D Baptism & Blessing Song Movie',
  noah: "Put Your Child or Grandchild Aboard Noah's Ark in a 3D Animated Movie",
  david: 'Put Your Child or Grandchild Beside Young David in a 3D Bible Movie',
  daniel: 'Put Your Child or Grandchild Inside Daniel & the Friendly Lions in 3D',
};

// Rendered once per page by GlobalStudioBanner, below the content. scripts/check-offers.mjs
// fails the build if a second copy appears or it moves above the answer.
export default function StorybookInviteCard({ slug = '', returnPath = '', label = '' }) {
  const router = useRouter();
  const ctx = matchStoryContextForPage({ slug, label, returnPath });
  const [childName, setChildName] = useState('');
  const entryPage = returnPath || (slug ? `/${slug}` : '/');
  const trimmedName = childName.trim().slice(0, 40);
  const clubHref = `/club?from=${encodeURIComponent(entryPage)}`;

  function handleStudioSubmit(e) {
    e.preventDefault();
    const p = new URLSearchParams({ story: ctx.storyId, occ: ctx.occasionId, from: entryPage });
    if (ctx.verseRef) p.set('verse', ctx.verseRef);
    if (trimmedName) {
      p.set('name', trimmedName);
      p.set('step', '2');
    }
    trackStudioGoal('cta_click', {
      stepId: trimmedName ? 'card_magic_name' : 'card_primary',
      entryPage,
      storySlug: ctx.storyId,
      occasion: ctx.occasionId,
      meta: { hasTypedName: Boolean(trimmedName), compact: true, slug },
    });
    router.push(`/create?${p.toString()}`);
  }

  function handleClubClick() {
    trackStudioGoal('cta_click', {
      stepId: 'card_compact_club',
      entryPage,
      storySlug: ctx.storyId,
      occasion: ctx.occasionId,
      meta: { compact: true, slug },
    });
  }

  return (
    <div data-offer="movie" className="rounded-2xl border-2 border-[#D8CEBE] bg-[#FAF6F0] text-[#16213E] p-4 md:p-5 shadow-sm">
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
              {HEADINGS[ctx.angle] || DEFAULT_HEADING}
            </h3>
            <p className="text-xs md:text-sm text-[#2B3A55] leading-relaxed">
              Free 3D character portrait &amp; movie poster preview in under a minute. No card required.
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
