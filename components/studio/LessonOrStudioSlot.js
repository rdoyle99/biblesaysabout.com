'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import StorybookInviteCard from '@/components/studio/StorybookInviteCard';
import { findLessonReceipt } from '@/lib/clientReceipts';

const LessonPackCard = dynamic(() => import('@/components/LessonPackCard'), { ssr: false });

export default function LessonOrStudioSlot({
  preview,
  slug = '',
  returnPath = '',
  label = '',
  receiptOnly = false,
}) {
  const [hasLegacyReceipt, setHasLegacyReceipt] = useState(false);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const returningFromLessonCheckout =
        Boolean(sp.get('checkout_session')) && sp.get('sku') !== 'wall_art';
      const existing = findLessonReceipt(preview?.slug || slug);
      if (returningFromLessonCheckout || existing) {
        setHasLegacyReceipt(true);
      }
    } catch {}
  }, [preview?.slug, slug]);

  if (hasLegacyReceipt && preview) {
    return <LessonPackCard preview={preview} returnPath={returnPath} />;
  }

  if (receiptOnly) return null;

  return (
    <StorybookInviteCard
      slug={slug || preview?.slug || ''}
      returnPath={returnPath}
      label={label || preview?.shortLabel || slug || 'this page'}
      verses={
        preview?.sampleReferences?.length
          ? [{ reference: preview.sampleReferences[0] }]
          : []
      }
    />
  );
}
