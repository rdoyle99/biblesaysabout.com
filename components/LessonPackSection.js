/* Server Component wrapper:
 * - Preserves full 5-page LessonPackCard access for any returning buyer with a stored receipt or ?checkout_session=
 * - Renders the high-converting Interactive 3D Bible Movie & Verbatim Scripture Song Ad Card in Prime Slot #1 for all other visitors
 */

import { getLessonPackPreview } from '@/lib/lessonPack';
import LessonOrStudioSlot from '@/components/studio/LessonOrStudioSlot';

export default function LessonPackSection({
  slug,
  kind = 'auto',
  returnPath,
  label,
  receiptOnly = false,
  className = 'max-w-4xl mx-auto px-4 py-6',
}) {
  const preview = getLessonPackPreview(slug, kind);
  return (
    <section className={className}>
      <LessonOrStudioSlot
        preview={preview}
        slug={slug}
        returnPath={returnPath}
        label={label}
        receiptOnly={receiptOnly}
      />
    </section>
  );
}
