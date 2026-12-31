'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { findLessonReceipt } from '@/lib/clientReceipts';

const LessonPackCard = dynamic(() => import('@/components/LessonPackCard'), { ssr: false });

export default function LessonReceiptSlot({
  preview,
  slug = '',
  returnPath = '',
  className = '',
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

  if (!hasLegacyReceipt || !preview) return null;
  return (
    <section className={className}>
      <LessonPackCard preview={preview} returnPath={returnPath} />
    </section>
  );
}
