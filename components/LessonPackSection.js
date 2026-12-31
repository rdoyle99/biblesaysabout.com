/* Server wrapper: shows a past buyer their lesson pack (stored receipt or ?checkout_session=).
 * Renders nothing for everyone else. The movie offer lives in GlobalStudioBanner.
 */

import { getLessonPackPreview } from '@/lib/lessonPack';
import LessonReceiptSlot from '@/components/studio/LessonReceiptSlot';

export default function LessonPackSection({
  slug,
  kind = 'auto',
  returnPath,
  className = 'max-w-4xl mx-auto px-4 py-6',
}) {
  return (
    <LessonReceiptSlot
      preview={getLessonPackPreview(slug, kind)}
      slug={slug}
      returnPath={returnPath}
      className={className}
    />
  );
}
