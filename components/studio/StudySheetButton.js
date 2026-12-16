'use client';

import { FileText, Sparkles } from 'lucide-react';
import { openConversionModal } from '@/components/studio/ConversionModalLayer';

export default function StudySheetButton({
  resourceLabel,
  buttonLabel = 'Email Free Printable Sheet & Scripture Songs',
  secondaryKidsLabel = 'Free 3D Kids Bible Poster',
  storyId,
  trigger = 'inline_sheet_btn',
}) {
  return (
    <div className="mt-4 pt-4 border-t border-border/70 flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={() =>
          openConversionModal({
            mode: 'study',
            resourceLabel,
            storyId,
            trigger,
          })
        }
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#16213E] hover:bg-[#22325C] text-white font-semibold text-xs sm:text-sm px-4 py-2 shadow-sm transition-colors touch-manipulation"
      >
        <FileText className="w-4 h-4 text-[#E9C46A] shrink-0" />
        {buttonLabel}
      </button>
      <button
        type="button"
        onClick={() =>
          openConversionModal({
            mode: 'kids',
            storyId,
            trigger: `${trigger}_kids`,
          })
        }
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#16213E]/25 bg-[#FAF6F0] hover:bg-[#F2ECE1] text-[#16213E] font-semibold text-xs sm:text-sm px-3.5 py-2 transition-colors touch-manipulation"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#C88A18] shrink-0" />
        {secondaryKidsLabel}
      </button>
    </div>
  );
}
