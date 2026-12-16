'use client';

import { useState, useEffect, useRef, use } from 'react';
import Link from 'next/link';
import {
  Play,
  Maximize2,
  Download,
  Music,
  BookOpen,
  Star,
  Sparkles,
  Heart,
} from 'lucide-react';

export default function WatchPremierePage({ params }) {
  const { giftToken } = use(params);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unwrapped, setUnwrapped] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [stars, setStars] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [comment, setComment] = useState('');
  const [rewardCode, setRewardCode] = useState('');
  const videoRef = useRef(null);
  const milestonesSent = useRef(new Set());

  useEffect(() => {
    if (!giftToken) return;
    let stopped = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/studio/track?gift=${encodeURIComponent(giftToken)}`);
        const d = await res.json();
        if (!stopped) {
          if (d?.ok && d.order) setOrder(d.order);
          setLoading(false);
        }
      } catch {
        if (!stopped) setLoading(false);
      }
    };
    load();
    const iv = setInterval(load, 8000);
    return () => {
      stopped = true;
      clearInterval(iv);
    };
  }, [giftToken]);

  function handleStartPremiere(goFullscreen = false) {
    setUnwrapped(true);
    setTimeout(() => {
      const v = videoRef.current;
      if (!v) return;
      if (goFullscreen) {
        if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
        else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
      }
      v.play().catch(() => {});
    }, 120);
  }

  function handleTimeUpdate() {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const pct = Math.round((v.currentTime / v.duration) * 100);
    for (const m of [25, 50, 75, 95]) {
      if (pct >= m && !milestonesSent.current.has(m)) {
        milestonesSent.current.add(m);
        fetch('/api/studio/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gift: giftToken, action: 'watch_progress', pct: m }),
        }).catch(() => {});
      }
    }
    if (v.duration - v.currentTime <= 1.5 && !order?.hasReview && !rewardCode) {
      setShowRating(true);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    try {
      const res = await fetch('/api/studio/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gift: giftToken,
          action: 'submit_review',
          stars,
          reviewerName,
          comment,
        }),
      });
      const d = await res.json();
      if (d?.ok && d.rewardCode) {
        setRewardCode(d.rewardCode);
      }
    } catch {}
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D1529] text-[#FAF6F0] flex items-center justify-center p-6">
        <p className="text-lg font-serif">Lighting the Bethlehem lanterns...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#0D1529] text-[#FAF6F0] flex flex-col items-center justify-center p-6 space-y-4">
        <h1 className="text-2xl font-bold">This Family Premiere Link Could Not Be Found</h1>
        <p className="text-sm text-white/70">Please check the link on your printed Golden Gift Ticket.</p>
      </div>
    );
  }

  const hasVideo = Boolean(order.deliverables?.videoUrl);
  const hasSongOnly = Boolean(order.deliverables?.songUrl && !hasVideo);
  const ready = hasVideo || hasSongOnly;

  return (
    <div className="min-h-screen bg-[#0D1529] text-[#FAF6F0] py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Title & Family Dedication Header (Zero prices anywhere!) */}
        <div className="text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif text-[#FAF6F0] text-balance">
            {order.songTitle || order.script?.title || `${order.childName}: ${order.storyTitle}`}
          </h1>
          <p className="text-base md:text-lg text-[#E9C46A] font-medium">
            {hasSongOnly ? `Written for ${order.childName}` : `Starring ${order.childName}`} · {order.giftGiver} · {order.scriptureRef}
          </p>
          {order.dedication && (
            <p className="max-w-2xl mx-auto text-sm md:text-base italic text-white/85 font-serif bg-white/5 border border-white/10 rounded-2xl px-5 py-3.5">
              &ldquo;{order.dedication}&rdquo;
            </p>
          )}
        </div>

        {/* Cinema Theatre Unwrap or Video Player */}
        {!ready ? (
          <div className="rounded-3xl border border-white/15 bg-white/5 p-8 text-center space-y-4 max-w-xl mx-auto">
            <Sparkles className="w-10 h-10 text-[#E9C46A] animate-pulse mx-auto" />
            <h2 className="text-2xl font-bold font-serif">
              {order.childName}&apos;s Storybook Film Is Finishing Its Final Scenes
            </h2>
            <p className="text-sm text-white/75 leading-relaxed">
              Keep this screen open on your TV or tablet. The theatre player will appear automatically as soon as the final scene and blessing song finish.
            </p>
            {order.poster?.mediaUrl && (
              <img
                src={order.poster.mediaUrl}
                alt={`${order.childName} Movie Poster`}
                className="w-56 rounded-2xl mx-auto border border-[#E9C46A]/40 shadow-2xl mt-4"
              />
            )}
          </div>
        ) : hasSongOnly ? (
          <div className="rounded-3xl border border-[#E9C46A]/35 bg-[#16213E] p-6 md:p-10 shadow-2xl space-y-6 max-w-2xl mx-auto">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-[#E9C46A]/15 border border-[#E9C46A]/40 flex items-center justify-center mx-auto">
                <Music className="w-7 h-7 text-[#E9C46A]" />
              </div>
              <h2 className="text-2xl md:text-3xl font-bold font-serif text-white">
                A Custom Bible Prayer &amp; Blessing Song for {order.childName}
              </h2>
              <p className="text-sm text-white/80">
                Turn up your speakers and press play below.
              </p>
            </div>

            <audio controls src={order.deliverables.songUrl} className="w-full h-12" />

            <div className="flex justify-center">
              <a
                href={`${order.deliverables.songUrl}?download=1&name=${encodeURIComponent(`${order.childName}-bible-song.mp3`)}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#E9C46A] hover:bg-[#F3D382] text-[#16213E] font-bold text-sm px-6 py-3 shadow"
              >
                <Download className="w-4 h-4" />
                Save Song (MP3)
              </a>
            </div>

            {order.deliverables.songLyrics && (
              <div className="rounded-2xl border border-white/15 bg-white/5 p-5 space-y-2 text-left">
                <p className="text-xs font-bold text-[#E9C46A]">Song Lyrics</p>
                <p className="font-serif text-sm sm:text-base text-white/90 whitespace-pre-line leading-relaxed">
                  {order.deliverables.songLyrics}
                </p>
              </div>
            )}
          </div>
        ) : !unwrapped ? (
          <div className="rounded-3xl border border-[#E9C46A]/35 bg-[#16213E] p-6 md:p-10 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-5 flex justify-center">
              <img
                src={order.poster?.mediaUrl || order.deliverables?.posterUrl || '/samples/caleb-poster.jpg'}
                alt={`${order.childName} Movie Poster`}
                className="w-60 sm:w-64 rounded-2xl border-2 border-[#E9C46A]/60 shadow-2xl"
              />
            </div>
            <div className="md:col-span-7 space-y-5 text-center md:text-left">
              <h2 className="text-2xl md:text-3xl font-bold font-serif text-white">
                Gather Everyone Around the Screen
              </h2>
              <p className="text-sm md:text-base text-white/80 leading-relaxed">
                Turn up your speakers to hear {order.childName}&apos;s story and custom vocal blessing song.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start">
                <button
                  type="button"
                  onClick={() => handleStartPremiere(true)}
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#E9C46A] hover:bg-[#F3D382] text-[#16213E] font-extrabold text-base px-7 py-4 shadow-lg touch-manipulation"
                >
                  <Maximize2 className="w-5 h-5" />
                  Play Fullscreen on TV
                </button>
                <button
                  type="button"
                  onClick={() => handleStartPremiere(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 text-white font-bold text-base px-6 py-4 touch-manipulation"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Play Here
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl overflow-hidden border-2 border-[#E9C46A]/40 bg-black shadow-2xl">
              <video
                ref={videoRef}
                src={order.deliverables.videoUrl}
                poster={order.poster?.mediaUrl || undefined}
                controls
                playsInline
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setShowRating(true)}
                className="w-full aspect-video"
              />
            </div>

            {/* Blessing Song Player & Keepsake Downloads */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-2xl border border-white/15 bg-[#16213E] p-5">
              {order.deliverables.songUrl && (
                <div className="md:col-span-7 space-y-1.5">
                  <p className="text-xs font-bold text-[#E9C46A] inline-flex items-center gap-1.5">
                    <Music className="w-4 h-4" />
                    {order.childName}&apos;s Custom Vocal Blessing Song
                  </p>
                  <audio controls src={order.deliverables.songUrl} className="w-full h-10" />
                </div>
              )}
              <div className={`${order.deliverables.songUrl ? 'md:col-span-5' : 'md:col-span-12'} flex flex-wrap gap-2.5 justify-end`}>
                <a
                  href={`${order.deliverables.videoUrl}?download=1&name=${encodeURIComponent(`${order.childName}-bible-movie.mp4`)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2.5"
                >
                  <Download className="w-4 h-4" />
                  Save Video
                </a>
                {order.deliverables.songUrl && (
                  <a
                    href={`${order.deliverables.songUrl}?download=1&name=${encodeURIComponent(`${order.childName}-blessing-song.mp3`)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2.5"
                  >
                    <Music className="w-4 h-4" />
                    Save Song
                  </a>
                )}
                {order.deliverables.storybookUrl && (
                  <a
                    href={`${order.deliverables.storybookUrl}?download=1&name=${encodeURIComponent(`${order.childName}-storybook.pdf`)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2.5"
                  >
                    <BookOpen className="w-4 h-4" />
                    Printable Storybook
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Memory Verse Card */}
        {order.memoryVerseText && (
          <div className="rounded-2xl border border-white/15 bg-white/5 p-6 text-center space-y-2 max-w-2xl mx-auto">
            <p className="text-base md:text-lg font-serif text-white/95">
              &ldquo;{order.memoryVerseText}&rdquo;
            </p>
            <p className="text-xs font-bold text-[#E9C46A]">{order.memoryVerseRef}</p>
          </div>
        )}

        {/* End-of-Movie Family Rating & $10 Next-Film Gift Code */}
        {showRating && (
          <div className="rounded-2xl border border-[#E9C46A]/40 bg-[#16213E] p-6 max-w-xl mx-auto space-y-4">
            {rewardCode ? (
              <div className="text-center space-y-2">
                <Heart className="w-7 h-7 text-[#E9C46A] mx-auto" />
                <h3 className="text-xl font-bold text-white">Thank You For Sharing Your Family Reaction</h3>
                <p className="text-sm text-white/80">
                  Here is a $10 family gift code if you ever make a film for a sibling, cousin, or birthday:
                </p>
                <p className="font-mono text-lg font-extrabold text-[#E9C46A] bg-black/30 rounded-xl py-2 px-4 inline-block">
                  {rewardCode}
                </p>
                <div>
                  <Link href="/create" className="text-xs font-bold text-white underline">
                    Create a film for another child
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={submitReview} className="space-y-3">
                <h3 className="text-lg font-bold text-white text-center">
                  How Did {order.childName} Like Their Premiere?
                </h3>
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setStars(n)}
                      aria-label={`${n} stars`}
                      className="p-1"
                    >
                      <Star
                        className={`w-7 h-7 ${n <= stars ? 'text-[#E9C46A] fill-[#E9C46A]' : 'text-white/30'}`}
                      />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Your name (e.g. Grandma Linda)"
                  className="w-full rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-base text-white placeholder:text-white/50"
                />
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Optional note on their reaction..."
                  className="w-full rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-base text-white placeholder:text-white/50"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#E9C46A] text-[#16213E] font-extrabold text-sm py-3"
                >
                  Save Reaction &amp; Get $10 Sibling Film Code
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
