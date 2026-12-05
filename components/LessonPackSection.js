/* Server Component wrapper that computes ONLY the safe Page 1 preview snippet
 * on the server and renders LessonPackCard without leaking Pages 2 to 5 to the client.
 */

import { getLessonPackPreview } from "@/lib/lessonPack";
import LessonPackCard from "@/components/LessonPackCard";

export default function LessonPackSection({ slug, kind = "auto", returnPath, className = "max-w-4xl mx-auto px-4 py-8" }) {
  const preview = getLessonPackPreview(slug, kind);
  if (!preview) return null;
  return (
    <section className={className}>
      <LessonPackCard preview={preview} returnPath={returnPath} />
    </section>
  );
}
