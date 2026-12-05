"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Printer,
  Download,
  Lock,
  Check,
  FileText,
  Loader2,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  findLessonReceipt,
  saveStoredReceipt,
  startStripeCheckout,
  RECEIPTS_EVENT,
} from "@/lib/clientReceipts";

export default function LessonPackCard({ preview, returnPath }) {
  const [storedReceipt, setStoredReceipt] = useState(null);
  const [checkoutLoadingSku, setCheckoutLoadingSku] = useState(null);
  const [packLoading, setPackLoading] = useState(false);
  const [unlockedPack, setUnlockedPack] = useState(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("all");

  const slug = preview?.slug || "strength";
  const kind = preview?.kind || "topic";

  const refreshReceipt = useCallback(() => {
    setStoredReceipt(findLessonReceipt(slug));
  }, [slug]);

  useEffect(() => {
    refreshReceipt();
    window.addEventListener(RECEIPTS_EVENT, refreshReceipt);
    return () => window.removeEventListener(RECEIPTS_EVENT, refreshReceipt);
  }, [refreshReceipt]);

  const loadUnlockedPack = useCallback(
    async (receiptToken, autoOpen = true) => {
      if (!receiptToken) return null;
      setPackLoading(true);
      try {
        const res = await fetch(
          `/api/lesson-pack?slug=${encodeURIComponent(slug)}&kind=${encodeURIComponent(kind)}`,
          {
            headers: {
              Authorization: `Bearer ${receiptToken}`,
            },
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.pack) {
          throw new Error(data?.error || "Could not unlock lesson packet.");
        }
        setUnlockedPack(data.pack);
        if (autoOpen) {
          setViewerOpen(true);
        }
        return data.pack;
      } catch (err) {
        toast.error(err.message || "Unable to load lesson packet.");
        return null;
      } finally {
        setPackLoading(false);
      }
    },
    [slug, kind]
  );

  // Auto-verify and auto-open when returning from Stripe Checkout (?checkout_session=cs_...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("checkout_session");
    const returnedSku = params.get("sku");
    if (!sessionId) return;
    if (returnedSku === "wall_art") return; // Handled by WallArtStudioModal

    let cancelled = false;
    (async () => {
      setPackLoading(true);
      try {
        const res = await fetch(
          `/api/checkout/verify?session_id=${encodeURIComponent(sessionId)}`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.verified || !data?.receipt) {
          throw new Error(data?.error || "Unable to verify payment session.");
        }
        if (cancelled) return;

        saveStoredReceipt({
          receipt: data.receipt,
          sku: data.sku,
          slug: data.slug,
          kind: data.kind || kind,
          verseRef: data.verseRef || "",
          exp: data.exp,
        });

        // Clean checkout query params from address bar
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("checkout_session");
        cleanUrl.searchParams.delete("sku");
        window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);

        toast.success(
          data.sku === "church_pass"
            ? "Church & Teacher Pass active. All printable lesson packs and wall art are unlocked."
            : "Payment verified. Your 5-page printable lesson packet is ready."
        );

        await loadUnlockedPack(data.receipt, true);
      } catch (err) {
        if (!cancelled) {
          toast.error(err.message || "Could not verify checkout session.");
        }
      } finally {
        if (!cancelled) setPackLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [kind, loadUnlockedPack]);

  if (!preview) return null;

  const handleCheckout = async (sku) => {
    setCheckoutLoadingSku(sku);
    try {
      await startStripeCheckout({
        sku,
        slug,
        kind,
        returnPath: returnPath || (typeof window !== "undefined" ? window.location.pathname : "/"),
      });
    } catch (err) {
      toast.error(err.message || "Unable to start checkout.");
      setCheckoutLoadingSku(null);
    }
  };

  const handleOpenPurchased = async () => {
    if (unlockedPack) {
      setViewerOpen(true);
      return;
    }
    if (storedReceipt?.receipt) {
      await loadUnlockedPack(storedReceipt.receipt, true);
    }
  };

  const handlePrintPacket = (packToPrint = unlockedPack) => {
    if (!packToPrint?.printHtml) return;
    try {
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) throw new Error("Print frame unavailable");
      doc.open();
      doc.write(packToPrint.printHtml);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 2500);
      }, 250);
    } catch {
      const blob = new Blob([packToPrint.printHtml], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener");
    }
  };

  const handleDownloadHtml = (packToDownload = unlockedPack) => {
    if (!packToDownload?.printHtml) return;
    const blob = new Blob([packToDownload.printHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bible-lesson-pack-${packToDownload.slug}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Downloaded printable 5-page HTML packet.");
  };

  const pageManifest = [
    { page: "Page 1", title: "45-Minute Leader Discussion Guide", detail: "Opening hook, 3 verbatim reading blocks, 6 group prompts, closing prayer", unlockedPreview: true },
    { page: "Page 2", title: "Student Fill-in-the-Blank Handout", detail: "Key verses from this page with theological nouns blanked + word bank", unlockedPreview: false },
    { page: "Page 3", title: "12-Question Multiple-Choice Bible Quiz", detail: "Tests book attribution, chapter context, and key Scripture phrases", unlockedPreview: false },
    { page: "Page 4", title: "14x14 Scripture Word Search Grid", detail: "12 uppercase Scripture words placed across, down, and diagonally", unlockedPreview: false },
    { page: "Page 5", title: "Complete Leader Answer Key", detail: "Worksheet answers, quiz key with citations, and word-search coordinates", unlockedPreview: false },
  ];

  return (
    <>
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="p-6 md:p-8 border-b bg-gradient-to-br from-muted/50 via-card to-card">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground leading-tight text-balance">
                Teach {preview.shortLabel} This Week in 45 Minutes
              </h2>
              <p className="mt-2 text-base text-muted-foreground leading-relaxed">
                Print-ready 5-page Sunday school, youth, and small-group packet built directly from{" "}
                {preview.statsLabel} in public-domain Scripture (WEB and KJV). Zero prep required.
              </p>
            </div>

            {storedReceipt ? (
              <div className="shrink-0 inline-flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-500/10 px-3.5 py-2 text-sm font-medium text-emerald-800">
                <Check className="h-4 w-4 shrink-0" />
                <span>
                  {storedReceipt.sku === "church_pass" ? "Church Pass Active" : "Unlocked for Printing"}
                </span>
              </div>
            ) : null}
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Real Page 1 & Sample Quiz Preview */}
            <div className="lg:col-span-7 rounded-xl border bg-background p-5">
              <div className="flex items-center justify-between border-b pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary shrink-0" />
                  <span className="font-semibold text-sm text-foreground">
                    Live Sample from Page 1 &amp; Page 3 ({preview.shortLabel})
                  </span>
                </div>
                <span className="text-xs text-muted-foreground font-mono tabular-nums">
                  {preview.sampleReferences?.slice(0, 2).join(", ")}
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-2">
                    Sample Leader Discussion Prompts (2 of 6)
                  </h3>
                  <ol className="list-decimal pl-5 space-y-2 text-sm text-foreground/90 leading-relaxed">
                    {preview.previewPrompts.map((prompt, idx) => (
                      <li key={idx}>{prompt}</li>
                    ))}
                  </ol>
                </div>

                {preview.previewQuiz?.length ? (
                  <div className="pt-3 border-t">
                    <h3 className="text-sm font-semibold text-foreground mb-2">
                      Sample Multiple-Choice Quiz Questions (2 of 12)
                    </h3>
                    <div className="space-y-3">
                      {preview.previewQuiz.map((q) => (
                        <div key={q.number} className="rounded-lg bg-muted/40 p-3 text-xs">
                          <p className="font-medium text-foreground mb-1.5">
                            {q.number}. {q.question}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-muted-foreground">
                            {q.options.map((opt, oi) => (
                              <span key={oi} className="truncate">
                                <strong className="text-foreground/80">
                                  {String.fromCharCode(65 + oi)}.
                                </strong>{" "}
                                {opt}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Right: 5-Page Manifest + Purchase / Open CTAs */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
              <ul className="space-y-2.5">
                {pageManifest.map((item) => {
                  const isUnlocked = Boolean(storedReceipt);
                  return (
                    <li
                      key={item.page}
                      className="flex items-start gap-3 rounded-lg border bg-background/80 p-3 text-sm"
                    >
                      <div className="mt-0.5 shrink-0">
                        {isUnlocked || item.unlockedPreview ? (
                          <FileText className="h-4 w-4 text-primary" />
                        ) : (
                          <Lock className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground">
                          {item.page}: {item.title}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5 leading-snug">
                          {item.detail}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {storedReceipt ? (
                <div className="space-y-2.5 pt-1">
                  <Button
                    size="lg"
                    className="w-full font-semibold touch-manipulation"
                    onClick={handleOpenPurchased}
                    disabled={packLoading}
                  >
                    {packLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Opening Your 5-Page Packet...
                      </>
                    ) : (
                      <>
                        <Printer className="h-4 w-4 mr-2" />
                        Open &amp; Print Full 5-Page Packet
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    Saved in this browser for instant re-printing anytime.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  <Button
                    size="lg"
                    className="w-full font-semibold touch-manipulation"
                    onClick={() => handleCheckout("lesson_pack")}
                    disabled={Boolean(checkoutLoadingSku) || packLoading}
                  >
                    {checkoutLoadingSku === "lesson_pack" ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Opening Secure Checkout...
                      </>
                    ) : (
                      <>
                        <Printer className="h-4 w-4 mr-2" />
                        Unlock This 5-Page Packet for $4.99
                      </>
                    )}
                  </Button>

                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full font-medium touch-manipulation"
                    onClick={() => handleCheckout("church_pass")}
                    disabled={Boolean(checkoutLoadingSku) || packLoading}
                  >
                    {checkoutLoadingSku === "church_pass" ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Opening Secure Checkout...
                      </>
                    ) : (
                      "Get Unlimited Church & Teacher Pass ($9/mo)"
                    )}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    Instant Letter &amp; A4 PDF print view plus downloadable HTML. Reproducible for your class or church.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Unlocked 5-Page Packet Viewer Modal */}
      <Dialog open={viewerOpen} onOpenChange={setViewerOpen}>
        <DialogContent className="max-w-4xl sm:max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="px-6 py-4 border-b bg-muted/40 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pr-6">
              <div>
                <DialogTitle className="text-xl font-bold">
                  {unlockedPack?.title || preview.title}
                </DialogTitle>
                <DialogDescription className="text-sm mt-0.5">
                  All 5 printable pages unlocked. Click Print / Save as PDF for clean Letter or A4 sheets.
                </DialogDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  onClick={() => handlePrintPacket(unlockedPack)}
                  className="touch-manipulation"
                >
                  <Printer className="h-4 w-4 mr-1.5" />
                  Print / Save as PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDownloadHtml(unlockedPack)}
                  className="touch-manipulation"
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  Download Print HTML
                </Button>
              </div>
            </div>

            {/* Page filter tabs */}
            <div className="flex flex-wrap gap-1.5 pt-3">
              {[
                { id: "all", label: "All 5 Pages" },
                { id: "p1", label: "1. Leader Guide" },
                { id: "p2", label: "2. Fill-in-Blank" },
                { id: "p3", label: "3. 12-Q Quiz" },
                { id: "p4", label: "4. Word Search" },
                { id: "p5", label: "5. Answer Key" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    activeTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-background border hover:bg-muted text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </DialogHeader>

          {unlockedPack ? (
            <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-muted/20">
              {/* Page 1 */}
              {(activeTab === "all" || activeTab === "p1") && (
                <article className="rounded-xl border bg-card p-6 md:p-8 shadow-sm space-y-5">
                  <div className="flex items-baseline justify-between border-b pb-3">
                    <h3 className="text-xl font-bold">
                      Page 1: 45-Minute Leader Discussion Guide
                    </h3>
                    <span className="text-xs text-muted-foreground font-mono">Page 1 of 5</span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3.5 text-xs">
                    {unlockedPack.page1LeaderGuide.schedule.map((s) => (
                      <div key={s.time}>
                        <strong className="text-foreground">{s.time}:</strong>{" "}
                        <span className="text-muted-foreground">{s.label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border bg-background p-4 text-sm leading-relaxed">
                    <strong>Opening Hook:</strong> {unlockedPack.page1LeaderGuide.openingHook}
                  </div>

                  <div className="space-y-4">
                    {unlockedPack.page1LeaderGuide.readingBlocks.map((b) => (
                      <div key={b.title} className="rounded-lg border p-4 space-y-2">
                        <h4 className="font-semibold text-sm">
                          {b.title} ({b.minutes})
                        </h4>
                        {b.verses.map((v) => (
                          <p key={v.reference} className="text-sm leading-relaxed">
                            <strong className="text-primary">{v.reference} ({v.translation}):</strong>{" "}
                            &ldquo;{v.text}&rdquo;
                          </p>
                        ))}
                        <p className="text-xs text-muted-foreground italic pt-1">{b.leaderNote}</p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <h4 className="font-semibold text-base mb-2">
                      6 Group Discussion Questions (20 min)
                    </h4>
                    <ol className="list-decimal pl-5 space-y-2 text-sm leading-relaxed">
                      {unlockedPack.page1LeaderGuide.discussionQuestions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="rounded-lg border bg-background p-4 text-sm leading-relaxed">
                    <strong>Closing Prayer Prompt:</strong>{" "}
                    {unlockedPack.page1LeaderGuide.closingPrayer}
                  </div>
                </article>
              )}

              {/* Page 2 */}
              {(activeTab === "all" || activeTab === "p2") && (
                <article className="rounded-xl border bg-card p-6 md:p-8 shadow-sm space-y-5">
                  <div className="flex items-baseline justify-between border-b pb-3">
                    <h3 className="text-xl font-bold">
                      Page 2: Student Fill-in-the-Blank Handout
                    </h3>
                    <span className="text-xs text-muted-foreground font-mono">Page 2 of 5</span>
                  </div>

                  <div className="rounded-lg border bg-muted/40 p-4">
                    <p className="text-xs text-muted-foreground mb-2">
                      {unlockedPack.page2Worksheet.instructions}
                    </p>
                    <div className="text-xs font-semibold mb-1.5">Word Bank:</div>
                    <div className="flex flex-wrap gap-2">
                      {unlockedPack.page2Worksheet.wordBank.map((word, idx) => (
                        <span
                          key={`${word}-${idx}`}
                          className="rounded border bg-background px-2.5 py-1 text-xs font-mono font-medium"
                        >
                          {word}
                        </span>
                      ))}
                    </div>
                  </div>

                  <ol className="list-decimal pl-5 space-y-3.5 text-sm leading-relaxed">
                    {unlockedPack.page2Worksheet.items.map((item) => (
                      <li key={item.number}>
                        &ldquo;{item.promptText}&rdquo;{" "}
                        <span className="font-semibold text-xs text-muted-foreground">
                          ({item.reference}, {item.translation})
                        </span>
                      </li>
                    ))}
                  </ol>
                </article>
              )}

              {/* Page 3 */}
              {(activeTab === "all" || activeTab === "p3") && (
                <article className="rounded-xl border bg-card p-6 md:p-8 shadow-sm space-y-5">
                  <div className="flex items-baseline justify-between border-b pb-3">
                    <h3 className="text-xl font-bold">
                      Page 3: 12-Question Multiple-Choice Bible Quiz
                    </h3>
                    <span className="text-xs text-muted-foreground font-mono">Page 3 of 5</span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    {unlockedPack.page3Quiz.map((q) => (
                      <div key={q.number} className="rounded-lg border p-3.5 text-sm space-y-2">
                        <p className="font-semibold leading-snug">
                          {q.number}. {q.question}
                        </p>
                        <ul className="space-y-1 text-xs text-muted-foreground">
                          {q.options.map((opt, oi) => (
                            <li key={oi}>
                              <strong className="text-foreground">
                                {String.fromCharCode(65 + oi)}.
                              </strong>{" "}
                              {opt}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {/* Page 4 */}
              {(activeTab === "all" || activeTab === "p4") && (
                <article className="rounded-xl border bg-card p-6 md:p-8 shadow-sm space-y-5">
                  <div className="flex items-baseline justify-between border-b pb-3">
                    <h3 className="text-xl font-bold">
                      Page 4: 14x14 Scripture Word Search
                    </h3>
                    <span className="text-xs text-muted-foreground font-mono">Page 4 of 5</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="mx-auto border-collapse font-mono text-sm">
                      <tbody>
                        {unlockedPack.page4WordSearch.grid.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((ch, cIdx) => (
                              <td
                                key={cIdx}
                                className="w-7 h-7 sm:w-8 sm:h-8 border text-center font-bold select-none"
                              >
                                {ch}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="max-w-lg mx-auto">
                    <h4 className="text-xs font-semibold text-center mb-2">
                      12 Scripture Words to Find (Across, Down, Diagonal)
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono font-semibold text-center">
                      {unlockedPack.page4WordSearch.words.map((w) => (
                        <div key={w} className="rounded border bg-muted/30 py-1.5 px-2">
                          {w}
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              )}

              {/* Page 5 */}
              {(activeTab === "all" || activeTab === "p5") && (
                <article className="rounded-xl border bg-card p-6 md:p-8 shadow-sm space-y-5">
                  <div className="flex items-baseline justify-between border-b pb-3">
                    <h3 className="text-xl font-bold">
                      Page 5: Complete Leader Answer Key
                    </h3>
                    <span className="text-xs text-muted-foreground font-mono">Page 5 of 5</span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6 text-sm">
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-semibold mb-2">Fill-in-the-Blank Answers</h4>
                        <ol className="list-decimal pl-5 space-y-1 text-xs">
                          {unlockedPack.page5AnswerKey.fillInBlankAnswers.map((a) => (
                            <li key={a.number}>
                              <strong>{a.answer}</strong>{" "}
                              <span className="text-muted-foreground">({a.reference})</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      <div>
                        <h4 className="font-semibold mb-2">12-Question Quiz Answer Key</h4>
                        <ol className="list-decimal pl-5 space-y-1 text-xs">
                          {unlockedPack.page5AnswerKey.quizAnswers.map((q) => (
                            <li key={q.number}>
                              <strong>
                                {q.letter}. {q.answer}
                              </strong>{" "}
                              <span className="text-muted-foreground">({q.citation})</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">Word Search Coordinates (1-Indexed)</h4>
                      <ul className="space-y-1.5 text-xs font-mono">
                        {unlockedPack.page5AnswerKey.wordSearchPlacements.map((p) => (
                          <li key={p.word} className="rounded border bg-muted/30 px-2.5 py-1.5">
                            <strong>{p.word}:</strong> Row {p.startRow}, Col {p.startCol} to Row{" "}
                            {p.endRow}, Col {p.endCol} ({p.direction})
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
