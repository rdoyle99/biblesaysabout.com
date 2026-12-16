'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Download,
  Film,
  Music,
  BookOpen,
  Gift,
  Tv,
  Sparkles,
  Edit3,
} from 'lucide-react';

function OrderInner() {
  const sp = useSearchParams();
  const o = sp.get('o') || '';
  const k = sp.get('k') || '';
  const sessionId = sp.get('session_id') || '';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [approving, setApproving] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editComment, setEditComment] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!o || !k) {
      setLoading(false);
      return;
    }
    let stopped = false;
    const load = async () => {
      try {
        const qs = new URLSearchParams({ o, k });
        if (sessionId) qs.set('session_id', sessionId);
        const res = await fetch(`/api/studio/track?${qs.toString()}`);
        const d = await res.json();
        if (stopped) return;
        if (d?.ok && d.order) {
          setOrder(d.order);
        } else {
          setErrorMsg(d?.error || 'Could not load order.');
        }
        setLoading(false);
      } catch {
        if (!stopped) setLoading(false);
      }
    };
    load();
    const iv = setInterval(load, 5000);
    return () => {
      stopped = true;
      clearInterval(iv);
    };
  }, [o, k]);

  async function handleApproveScript() {
    setApproving(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/studio/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ o, k, action: 'approve_script' }),
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) throw new Error(d?.error || 'Could not approve script.');
      setOrder(d.order);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setApproving(false);
    }
  }

  async function handleReviseScript(e) {
    e.preventDefault();
    if (!editComment.trim()) return;
    setEditing(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/studio/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          o,
          k,
          action: 'edit_script',
          comment: editComment.trim(),
          approveAfterEdit: false,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.ok) throw new Error(d?.error || 'Could not rewrite script.');
      setOrder(d.order);
      setEditComment('');
      setEditOpen(false);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setEditing(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-[#FAF6F0] flex items-center justify-center p-6">
        <p className="text-base font-semibold text-[#16213E]">Loading your film tracker...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-[60vh] bg-[#FAF6F0] flex flex-col items-center justify-center p-6 space-y-4">
        <p className="text-base font-semibold text-[#16213E]">
          {errorMsg || 'Please open the private order link from your confirmation email.'}
        </p>
        <Link href="/create" className="rounded-xl bg-[#16213E] text-white font-bold text-sm px-5 py-3">
          Return to Studio
        </Link>
      </div>
    );
  }

  const stages = [
    '1. 3D Character & Poster',
    '2. Read & Approve Script',
    '3. Animating Film & Song',
    '4. Ready to Watch',
  ];

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#16213E] py-8 md:py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header + 4-Stage Progress */}
        <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-[#16213E]">
                {order.songTitle || order.script?.title || `${order.childName}: ${order.storyTitle}`}
              </h1>
              <p className="text-sm text-[#5E667A]">
                Order {order.orderNumber} · {order.tierLabel} · {order.scriptureRef}
              </p>
            </div>
            {order.deliverables?.giftTicketUrl && (
              <a
                href={`${order.deliverables.giftTicketUrl}?download=1&name=${encodeURIComponent(`${order.childName}-golden-gift-ticket.pdf`)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C88A18] bg-[#FAF6F0] px-4 py-2.5 text-xs font-bold text-[#16213E] hover:bg-[#F2ECE1]"
              >
                <Gift className="w-4 h-4 text-[#C88A18]" />
                Printable Golden Gift Ticket (PDF)
              </a>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {stages.map((label, idx) => {
              const done = order.stepIndex > idx || order.status === 'delivered';
              const current = order.stepIndex === idx && order.status !== 'delivered';
              return (
                <div
                  key={label}
                  className={`rounded-xl px-3 py-2.5 text-xs font-bold border ${
                    done
                      ? 'bg-[#14533C]/15 border-[#14533C]/30 text-[#14533C]'
                      : current
                        ? 'bg-[#16213E] border-[#16213E] text-white'
                        : 'bg-[#FAF6F0] border-[#E4DDD0] text-[#5E667A]'
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Instant Unlocked Personalized Bible Song Player (for Song-Only & Song+Video orders) */}
        {order.deliverables?.songUrl && !order.deliverables?.videoUrl && (
          <div className="bg-white rounded-2xl border-2 border-[#14533C] p-6 md:p-8 shadow-md space-y-5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-[#14533C]" />
              <h2 className="text-xl md:text-2xl font-bold text-[#16213E]">
                {order.childName}&apos;s Full Personalized Bible Song Is Unlocked
              </h2>
            </div>

            <audio controls src={order.deliverables.songUrl} className="w-full h-12" />

            <div className="flex flex-wrap gap-3">
              <a
                href={`${order.deliverables.songUrl}?download=1&name=${encodeURIComponent(`${order.childName}-bible-song.mp3`)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] text-white font-bold text-xs px-5 py-3 shadow"
              >
                <Download className="w-4 h-4 text-[#E9C46A]" />
                Download Full Song (MP3)
              </a>
              <a
                href={order.watchUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#16213E]/30 bg-[#FAF6F0] text-[#16213E] font-bold text-xs px-5 py-3"
              >
                <Gift className="w-4 h-4 text-[#14533C]" />
                Open Price-Free Gift Link
              </a>
              <Link
                href="/club?from=/order"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DDD0] bg-white text-[#16213E] font-semibold text-xs px-4 py-3"
              >
                <Music className="w-4 h-4 text-[#14533C]" />
                Word-for-Word Scripture Songs Club ($39/yr)
              </Link>
            </div>

            {order.deliverables.songLyrics && (
              <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-5 space-y-2">
                <p className="text-xs font-bold text-[#16213E]">Complete Keepsake Lyrics</p>
                <p className="font-serif text-sm text-[#2B3A55] whitespace-pre-line leading-relaxed">
                  {order.deliverables.songLyrics}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Delivered Downloads + Price-Free Family TV Premiere Link */}
        {order.status === 'delivered' && order.deliverables?.videoUrl && (
          <div className="bg-white rounded-2xl border-2 border-[#14533C] p-6 md:p-8 shadow-md space-y-5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-[#14533C]" />
              <h2 className="text-xl md:text-2xl font-bold text-[#16213E]">
                {order.childName}&apos;s Film &amp; Keepsakes Are Ready
              </h2>
            </div>

            <video
              src={order.deliverables.videoUrl}
              poster={order.poster?.mediaUrl || undefined}
              controls
              playsInline
              className="w-full aspect-video rounded-xl bg-[#16213E] border border-[#E4DDD0]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <a
                href={order.watchUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16213E] text-white font-bold text-xs px-4 py-3"
              >
                <Tv className="w-4 h-4 text-[#E9C46A]" />
                Price-Free TV Watch Link
              </a>
              <a
                href={`${order.deliverables.videoUrl}?download=1&name=${encodeURIComponent(`${order.childName}-bible-movie.mp4`)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] text-[#16213E] font-bold text-xs px-4 py-3"
              >
                <Film className="w-4 h-4" />
                Download HD Movie (MP4)
              </a>
              {order.deliverables.songUrl && (
                <a
                  href={`${order.deliverables.songUrl}?download=1&name=${encodeURIComponent(`${order.childName}-blessing-song.mp3`)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] text-[#16213E] font-bold text-xs px-4 py-3"
                >
                  <Music className="w-4 h-4" />
                  Blessing Song (MP3)
                </a>
              )}
              {order.deliverables.storybookUrl && (
                <a
                  href={`${order.deliverables.storybookUrl}?download=1&name=${encodeURIComponent(`${order.childName}-storybook.pdf`)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] text-[#16213E] font-bold text-xs px-4 py-3"
                >
                  <BookOpen className="w-4 h-4" />
                  12-Page Storybook (PDF)
                </a>
              )}
            </div>
          </div>
        )}

        {/* Rendering Progress Notice */}
        {(order.status === 'queued_for_render' || order.status === 'rendering') && (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-[#C88A18] animate-pulse mx-auto" />
            <h2 className="text-xl font-bold text-[#16213E]">
              Animating {order.childName}&apos;s Scenes &amp; Recording Blessing Song...
            </h2>
            <p className="text-sm text-[#5E667A] max-w-lg mx-auto">
              We will email {order.email || 'you'} the moment {order.childName}&apos;s HD video, song, and keepsake book are ready. Meanwhile, your Printable Golden Gift Ticket is ready above!
            </p>
          </div>
        )}

        {/* Chapter-by-Chapter Script Review & 1-Tap Approval */}
        {order.script?.chapters?.length ? (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 md:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#16213E]">
                  Storybook Script &amp; Family Blessing
                </h2>
                <p className="text-xs text-[#5E667A]">
                  Memory Verse ({order.memoryVerseRef}): &ldquo;{order.memoryVerseText}&rdquo;
                </p>
              </div>
              {order.canEdit && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={approving}
                    onClick={handleApproveScript}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#14533C] hover:bg-[#0F3F2D] text-white font-bold text-sm px-5 py-2.5 shadow disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {approving ? 'Starting Animation...' : 'Approve & Start Animating'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] text-[#16213E] font-bold text-xs px-4 py-2.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Request Change
                  </button>
                </div>
              )}
            </div>

            {editOpen && order.canEdit && (
              <form onSubmit={handleReviseScript} className="rounded-xl bg-[#FAF6F0] border border-[#E4DDD0] p-4 space-y-3">
                <label className="block text-xs font-bold text-[#16213E]">
                  Tell us any detail or wording you would like adjusted:
                </label>
                <textarea
                  rows={3}
                  value={editComment}
                  onChange={(e) => setEditComment(e.target.value)}
                  placeholder="For example: Mention his little sister Lily in the dedication, or emphasize courage..."
                  className="w-full rounded-lg border border-[#D5CEC0] bg-white px-3 py-2 text-base text-[#16213E]"
                />
                <button
                  type="submit"
                  disabled={editing}
                  className="rounded-lg bg-[#16213E] text-white font-bold text-xs px-4 py-2.5 disabled:opacity-50"
                >
                  {editing ? 'Updating Script...' : 'Rewrite Script'}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {order.script.chapters.map((ch) => (
                <div key={ch.number} className="rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 space-y-1">
                  <p className="text-xs font-bold text-[#14533C]">
                    Chapter {ch.number}: {ch.title}
                  </p>
                  <p className="text-sm text-[#16213E] leading-relaxed font-serif">{ch.narration}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E4DDD0] p-6 flex items-center gap-3">
            <Clock className="w-5 h-5 text-[#C88A18] animate-spin" />
            <p className="text-sm font-semibold text-[#16213E]">
              Writing {order.childName}&apos;s faithful Bible adventure script right now (about 20 seconds)...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OrderPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-[#FAF6F0]" />}>
      <OrderInner />
    </Suspense>
  );
}
