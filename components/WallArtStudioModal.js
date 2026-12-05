"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Frame,
  Download,
  Lock,
  Check,
  Loader2,
  FileArchive,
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
  findWallArtReceipt,
  saveStoredReceipt,
  startStripeCheckout,
  RECEIPTS_EVENT,
} from "@/lib/clientReceipts";
import { buildZipArchive, injectPng300Dpi } from "@/lib/zip";

export const WALL_ART_OPEN_EVENT = "bsa-open-wall-art";
const WALL_ART_DRAFT_KEY = "bsa_wall_art_draft";

export const WALL_ART_STYLES = [
  {
    id: "classic_serif",
    name: "Classic Book Serif",
    note: "Warm archival cream, double hairline border, literary serif",
    bg: "#FAF6EE",
    ink: "#1B1E26",
    muted: "#645D51",
    rule: "#BFB29B",
  },
  {
    id: "minimal_modern",
    name: "Minimal Modern",
    note: "Gallery cotton white, swiss editorial balance, crisp ink",
    bg: "#FFFFFF",
    ink: "#141821",
    muted: "#596273",
    rule: "#1E293B",
  },
  {
    id: "warm_parchment",
    name: "Warm Parchment",
    note: "Heirloom linen wash, antique corner brackets, espresso type",
    bg: "#F2E7D3",
    ink: "#2B2016",
    muted: "#6C5844",
    rule: "#A88F71",
  },
  {
    id: "botanical_frame",
    name: "Botanical Line Frame",
    note: "Soft sage-ivory paper, olive-branch line art, forest ink",
    bg: "#F5F7F2",
    ink: "#1D2E24",
    muted: "#546B5C",
    rule: "#78907E",
  },
];

export function openWallArtStudio(detail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(WALL_ART_OPEN_EVENT, { detail }));
}

function sanitizePrintText(str) {
  return String(str || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/^[“‘"']+|[”’"']+$/g, "")
    .trim();
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawOliveCorner(ctx, cx, cy, scaleX, scaleY, size, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scaleX, scaleY);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.2, size * 0.032);
  ctx.lineCap = "round";

  // Curved stem along corner
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.quadraticCurveTo(size * 0.08, size * 0.12, size * 0.85, 0);
  ctx.stroke();

  // Delicate leaves along the stem
  const leaves = [
    { x: size * 0.14, y: size * 0.56, angle: -0.9, len: size * 0.22 },
    { x: size * 0.24, y: size * 0.42, angle: 0.35, len: size * 0.2 },
    { x: size * 0.38, y: size * 0.26, angle: -0.55, len: size * 0.22 },
    { x: size * 0.56, y: size * 0.14, angle: 0.55, len: size * 0.19 },
  ];
  for (const lf of leaves) {
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(lf.len * 0.5, -lf.len * 0.28, lf.len, 0);
    ctx.quadraticCurveTo(lf.len * 0.5, lf.len * 0.28, 0, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Core vector/typographic artwork renderer used at any target rectangle (x, y, w, h) */
function renderPrintArtwork(ctx, x, y, w, h, { verseText, reference, translation, styleId }) {
  const style = WALL_ART_STYLES.find((s) => s.id === styleId) || WALL_ART_STYLES[0];
  const cleanBody = sanitizePrintText(verseText);
  const refLine = `${reference}${translation ? ` (${translation})` : ""}`;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Paper base
  ctx.fillStyle = style.bg;
  ctx.fillRect(x, y, w, h);

  if (style.id === "warm_parchment") {
    const grad = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.48,
      w * 0.1,
      x + w * 0.5,
      y + h * 0.5,
      w * 0.85
    );
    grad.addColorStop(0, "rgba(255, 251, 242, 0.45)");
    grad.addColorStop(1, "rgba(186, 158, 120, 0.22)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle deterministic linen speckles
    ctx.fillStyle = "rgba(112, 88, 60, 0.055)";
    const step = Math.max(6, Math.round(w / 95));
    for (let py = y; py < y + h; py += step) {
      for (let px = x; px < x + w; px += step) {
        const hash = ((px * 73856093) ^ (py * 19349663)) >>> 0;
        if (hash % 7 === 0) {
          ctx.fillRect(px, py, Math.max(1, w * 0.0012), Math.max(1, w * 0.0012));
        }
      }
    }
  }

  const pad = w * 0.085;

  // Frame / border embellishments per aesthetic
  if (style.id === "classic_serif") {
    ctx.strokeStyle = style.rule;
    ctx.lineWidth = Math.max(1, w * 0.0022);
    ctx.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2);

    const inner = pad + w * 0.012;
    ctx.strokeStyle = "rgba(191, 178, 155, 0.65)";
    ctx.lineWidth = Math.max(0.8, w * 0.0011);
    ctx.strokeRect(x + inner, y + inner, w - inner * 2, h - inner * 2);
  } else if (style.id === "warm_parchment") {
    const inset = pad * 0.95;
    const corner = w * 0.045;
    ctx.strokeStyle = style.rule;
    ctx.lineWidth = Math.max(1.1, w * 0.0024);
    ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

    // Stepped antique corner brackets
    const corners = [
      [x + inset, y + inset, 1, 1],
      [x + w - inset, y + inset, -1, 1],
      [x + inset, y + h - inset, 1, -1],
      [x + w - inset, y + h - inset, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.strokeRect(cx + sx * w * 0.01, cy + sy * w * 0.01, sx * corner, sy * corner);
    }
  } else if (style.id === "botanical_frame") {
    const inset = pad * 0.95;
    ctx.strokeStyle = "rgba(120, 144, 126, 0.45)";
    ctx.lineWidth = Math.max(1, w * 0.0016);
    ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

    const sprigSize = w * 0.14;
    const off = inset + w * 0.015;
    drawOliveCorner(ctx, x + off, y + off, 1, 1, sprigSize, style.rule);
    drawOliveCorner(ctx, x + w - off, y + off, -1, 1, sprigSize, style.rule);
    drawOliveCorner(ctx, x + off, y + h - off, 1, -1, sprigSize, style.rule);
    drawOliveCorner(ctx, x + w - off, y + h - off, -1, -1, sprigSize, style.rule);
  }

  // Adaptive typography sizing based on character count
  const charLen = cleanBody.length;
  let fontScale = 0.048;
  if (charLen > 260) fontScale = 0.031;
  else if (charLen > 190) fontScale = 0.035;
  else if (charLen > 130) fontScale = 0.04;
  else if (charLen < 65) fontScale = 0.056;

  const fontSize = Math.max(9, Math.round(w * fontScale));
  const lineHeight = fontSize * 1.56;
  const textBoxWidth = style.id === "minimal_modern" ? w * 0.72 : w * 0.68;

  const fontFamily =
    style.id === "minimal_modern"
      ? `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
      : `Georgia, "Times New Roman", serif`;
  const fontStyle = style.id === "warm_parchment" ? "italic " : "";
  const fontWeight = style.id === "minimal_modern" ? "500 " : "400 ";

  ctx.font = `${fontStyle}${fontWeight}${fontSize}px ${fontFamily}`;
  ctx.fillStyle = style.ink;

  // Shrink slightly if lines exceed vertical safe box
  let lines = wrapLines(ctx, cleanBody, textBoxWidth);
  let activeFontSize = fontSize;
  let activeLineHeight = lineHeight;
  while (lines.length * activeLineHeight > h * 0.56 && activeFontSize > 8) {
    activeFontSize = Math.max(8, Math.floor(activeFontSize * 0.9));
    activeLineHeight = activeFontSize * 1.5;
    ctx.font = `${fontStyle}${fontWeight}${activeFontSize}px ${fontFamily}`;
    lines = wrapLines(ctx, cleanBody, textBoxWidth);
  }

  const blockHeight = lines.length * activeLineHeight;

  if (style.id === "minimal_modern") {
    // Editorial left-aligned block with crisp vertical bar
    const leftX = x + w * 0.15;
    const startY = y + (h - blockHeight) * 0.46;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    // Thin top accent rule
    ctx.fillStyle = style.rule;
    ctx.fillRect(leftX, startY - activeFontSize * 1.2, w * 0.09, Math.max(1.5, w * 0.003));

    ctx.fillStyle = style.ink;
    lines.forEach((line, idx) => {
      ctx.fillText(line, leftX, startY + idx * activeLineHeight);
    });

    const refFontSize = Math.max(7, Math.round(w * 0.022));
    ctx.font = `600 ${refFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillStyle = style.muted;
    ctx.fillText(refLine.toUpperCase(), leftX, startY + blockHeight + activeFontSize * 1.05);
  } else {
    // Centered literary composition
    const centerX = x + w * 0.5;
    const startY = y + (h - blockHeight) * 0.45;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    lines.forEach((line, idx) => {
      ctx.fillText(line, centerX, startY + idx * activeLineHeight);
    });

    // Subtle divider ornament above reference
    const ruleY = startY + blockHeight + activeFontSize * 0.85;
    const ruleHalf = w * 0.06;
    ctx.strokeStyle = style.rule;
    ctx.lineWidth = Math.max(1, w * 0.0016);
    ctx.beginPath();
    ctx.moveTo(centerX - ruleHalf, ruleY);
    ctx.lineTo(centerX + ruleHalf, ruleY);
    ctx.stroke();

    // Small diamond fleuron in center of divider
    const dSize = Math.max(2, w * 0.0055);
    ctx.fillStyle = style.rule;
    ctx.beginPath();
    ctx.moveTo(centerX, ruleY - dSize);
    ctx.lineTo(centerX + dSize, ruleY);
    ctx.lineTo(centerX, ruleY + dSize);
    ctx.lineTo(centerX - dSize, ruleY);
    ctx.closePath();
    ctx.fill();

    const refFontSize = Math.max(7, Math.round(w * 0.022));
    ctx.font = `600 ${refFontSize}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = style.muted;
    ctx.fillText(refLine, centerX, ruleY + activeFontSize * 0.55);
  }

  ctx.restore();
}

/** Low-res gallery wall framed mockup so screenshots only ever capture a small room preview */
function renderFramedWallMockup(canvas, artProps) {
  if (!canvas) return;
  const W = 440;
  const H = 540;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Warm gallery plaster wall background
  const wallGrad = ctx.createLinearGradient(0, 0, W, H);
  wallGrad.addColorStop(0, "#EFECE6");
  wallGrad.addColorStop(0.6, "#E5E0D7");
  wallGrad.addColorStop(1, "#D8D2C7");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal window light beam
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.72, 0);
  ctx.lineTo(W, H * 0.68);
  ctx.lineTo(W * 0.25, H);
  ctx.lineTo(0, H * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Outer wooden frame dimensions
  const frameW = 308;
  const frameH = 385;
  const frameX = Math.round((W - frameW) / 2);
  const frameY = Math.round((H - frameH) / 2) - 6;

  // Soft wall drop shadow behind frame
  ctx.save();
  ctx.shadowColor = "rgba(28, 25, 23, 0.26)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetX = 10;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = "#5C4430";
  ctx.fillRect(frameX, frameY, frameW, frameH);
  ctx.restore();

  // Warm walnut/oak frame moulding
  const woodGrad = ctx.createLinearGradient(frameX, frameY, frameX + frameW, frameY + frameH);
  woodGrad.addColorStop(0, "#7C5E42");
  woodGrad.addColorStop(0.5, "#5E432C");
  woodGrad.addColorStop(1, "#4A3320");
  ctx.fillStyle = woodGrad;
  ctx.fillRect(frameX, frameY, frameW, frameH);

  // Inner frame rabbet bevel
  const frameThick = 15;
  const matX = frameX + frameThick;
  const matY = frameY + frameThick;
  const matW = frameW - frameThick * 2;
  const matH = frameH - frameThick * 2;

  // Museum mat board
  ctx.fillStyle = "#F7F5F0";
  ctx.fillRect(matX, matY, matW, matH);
  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  ctx.lineWidth = 1;
  ctx.strokeRect(matX, matY, matW, matH);

  // Mat opening bevel
  const matBorder = 22;
  const artX = matX + matBorder;
  const artY = matY + matBorder;
  const artW = matW - matBorder * 2;
  const artH = matH - matBorder * 2;

  ctx.strokeStyle = "#D6D1C7";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(artX - 1, artY - 1, artW + 2, artH + 2);

  // Draw low-res artwork inside the 234x291 opening
  renderPrintArtwork(ctx, artX, artY, artW, artH, artProps);

  // Subtle museum glass reflection sheen across frame opening
  const glassGrad = ctx.createLinearGradient(matX, matY, matX + matW, matY + matH);
  glassGrad.addColorStop(0, "rgba(255, 255, 255, 0.16)");
  glassGrad.addColorStop(0.36, "rgba(255, 255, 255, 0.04)");
  glassGrad.addColorStop(0.38, "rgba(255, 255, 255, 0)");
  glassGrad.addColorStop(1, "rgba(255, 255, 255, 0.03)");
  ctx.fillStyle = glassGrad;
  ctx.fillRect(matX, matY, matW, matH);

  // Subtle gallery caption bar at bottom of wall mockup
  ctx.font = `500 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = "#6B665E";
  ctx.textAlign = "center";
  ctx.fillText("Framed Wall Preview (Unlock 300-DPI Unframed Print Files Below)", W / 2, H - 18);
}

async function canvasTo300DpiPngBytes(width, height, artProps) {
  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering context unavailable.");

  renderPrintArtwork(ctx, 0, 0, width, height, artProps);

  const blob = await new Promise((resolve, reject) => {
    offscreen.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed"))), "image/png");
  });
  const rawBuf = new Uint8Array(await blob.arrayBuffer());
  return injectPng300Dpi(rawBuf);
}

export default function WallArtStudioModal() {
  const [open, setOpen] = useState(false);
  const [versesPool, setVersesPool] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [styleId, setStyleId] = useState("classic_serif");
  const [translationMode, setTranslationMode] = useState("WEB");
  const [slug, setSlug] = useState("scripture");
  const [returnPath, setReturnPath] = useState("/");

  const [unlockedSpecs, setUnlockedSpecs] = useState(null);
  const [unlockSku, setUnlockSku] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [checkoutSkuLoading, setCheckoutSkuLoading] = useState(null);
  const [exportingId, setExportingId] = useState(null);

  const previewCanvasRef = useRef(null);

  const activeVerse = versesPool[selectedIndex] || {
    reference: "Philippians 4:13",
    text: "I can do all things through Christ, who strengthens me.",
    kjv: "I can do all things through Christ which strengtheneth me.",
    translation: "WEB",
  };

  const chosenText =
    translationMode === "KJV" && activeVerse.kjv ? activeVerse.kjv : activeVerse.text;
  const chosenTransLabel =
    translationMode === "KJV" && activeVerse.kjv ? "KJV" : activeVerse.translation || "WEB";

  const verifyServerUnlock = useCallback(async (targetSlug) => {
    const stored = findWallArtReceipt(targetSlug);
    if (!stored?.receipt) {
      setUnlockedSpecs(null);
      setUnlockSku(null);
      return;
    }
    try {
      const res = await fetch(
        `/api/wall-art/unlock?slug=${encodeURIComponent(targetSlug || "all")}`,
        {
          headers: { Authorization: `Bearer ${stored.receipt}` },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.authorized && Array.isArray(data.printSizes)) {
        setUnlockedSpecs(data.printSizes);
        setUnlockSku(data.sku);
      } else {
        setUnlockedSpecs(null);
        setUnlockSku(null);
      }
    } catch {
      setUnlockedSpecs(null);
    }
  }, []);

  // Listen for custom open events from VerseCard or WallArtStudioCard
  useEffect(() => {
    const handleOpen = (e) => {
      const d = e.detail || {};
      const pool = Array.isArray(d.verses) && d.verses.length
        ? d.verses
        : d.verse
          ? [d.verse]
          : [];
      if (pool.length) {
        setVersesPool(pool);
        const matchIdx = d.verse
          ? Math.max(0, pool.findIndex((v) => v.reference === d.verse.reference))
          : 0;
        setSelectedIndex(matchIdx);
      }
      if (d.styleId) setStyleId(d.styleId);
      const isKjvActive =
        typeof document !== "undefined" && document.documentElement.dataset.translation === "kjv";
      setTranslationMode(isKjvActive ? "KJV" : "WEB");

      const nextSlug =
        d.slug ||
        (typeof window !== "undefined"
          ? window.location.pathname.split("/").filter(Boolean).pop() || "scripture"
          : "scripture");
      setSlug(nextSlug);
      setReturnPath(d.returnPath || (typeof window !== "undefined" ? window.location.pathname : "/"));
      setOpen(true);
      verifyServerUnlock(nextSlug);
    };

    window.addEventListener(WALL_ART_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(WALL_ART_OPEN_EVENT, handleOpen);
  }, [verifyServerUnlock]);

  // Re-check unlock whenever receipts update (e.g. Church Pass unlocked on the same page)
  useEffect(() => {
    const onReceiptsUpdated = () => {
      if (slug) verifyServerUnlock(slug);
    };
    window.addEventListener(RECEIPTS_EVENT, onReceiptsUpdated);
    return () => window.removeEventListener(RECEIPTS_EVENT, onReceiptsUpdated);
  }, [slug, verifyServerUnlock]);

  // Handle return from Stripe Checkout for ?checkout_session=...&sku=wall_art
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("checkout_session");
    const returnedSku = params.get("sku");
    if (!sessionId || returnedSku !== "wall_art") return;

    let cancelled = false;
    (async () => {
      setVerifying(true);
      try {
        // Restore draft selection saved prior to checkout redirect
        try {
          const rawDraft = window.sessionStorage.getItem(WALL_ART_DRAFT_KEY);
          if (rawDraft) {
            const draft = JSON.parse(rawDraft);
            if (draft?.versesPool?.length) setVersesPool(draft.versesPool);
            if (typeof draft?.selectedIndex === "number") setSelectedIndex(draft.selectedIndex);
            if (draft?.styleId) setStyleId(draft.styleId);
            if (draft?.translationMode) setTranslationMode(draft.translationMode);
            if (draft?.slug) setSlug(draft.slug);
          }
        } catch {
          // ignore draft parse errors
        }

        const res = await fetch(
          `/api/checkout/verify?session_id=${encodeURIComponent(sessionId)}`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.verified || !data?.receipt) {
          throw new Error(data?.error || "Could not verify wall art checkout.");
        }
        if (cancelled) return;

        saveStoredReceipt({
          receipt: data.receipt,
          sku: data.sku,
          slug: data.slug,
          kind: data.kind || "wall_art",
          verseRef: data.verseRef || "",
          exp: data.exp,
        });

        if (data.wallArtUnlock?.authorized && Array.isArray(data.wallArtUnlock.printSizes)) {
          setUnlockedSpecs(data.wallArtUnlock.printSizes);
          setUnlockSku(data.sku);
        }

        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("checkout_session");
        cleanUrl.searchParams.delete("sku");
        window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);

        setOpen(true);
        toast.success("300-DPI Scripture Wall Art unlocked. Ready to download all 4 frame sizes.");
      } catch (err) {
        if (!cancelled) {
          toast.error(err.message || "Unable to verify wall art purchase.");
        }
      } finally {
        if (!cancelled) setVerifying(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Re-render live framed mockup canvas whenever open, verse, style, or translation changes
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      renderFramedWallMockup(previewCanvasRef.current, {
        verseText: chosenText,
        reference: activeVerse.reference,
        translation: chosenTransLabel,
        styleId,
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [open, chosenText, activeVerse.reference, chosenTransLabel, styleId]);

  const handleStartCheckout = async (sku) => {
    setCheckoutSkuLoading(sku);
    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          WALL_ART_DRAFT_KEY,
          JSON.stringify({
            versesPool,
            selectedIndex,
            styleId,
            translationMode,
            slug,
          })
        );
      }
      await startStripeCheckout({
        sku,
        slug,
        kind: "wall_art",
        verseRef: activeVerse.reference,
        returnPath: returnPath || (typeof window !== "undefined" ? window.location.pathname : "/"),
      });
    } catch (err) {
      toast.error(err.message || "Unable to start checkout.");
      setCheckoutSkuLoading(null);
    }
  };

  const fileSlugBase = () =>
    `${activeVerse.reference.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${styleId}`;

  const handleDownloadSinglePng = async (spec) => {
    if (!unlockedSpecs) return;
    setExportingId(spec.id);
    try {
      const pngBytes = await canvasTo300DpiPngBytes(spec.width, spec.height, {
        verseText: chosenText,
        reference: activeVerse.reference,
        translation: chosenTransLabel,
        styleId,
      });
      const blob = new Blob([pngBytes], { type: "image/png" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileSlugBase()}-${spec.id}-300dpi.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${spec.label} (300 DPI PNG).`);
    } catch (err) {
      toast.error(err.message || "Failed to render high-res PNG.");
    } finally {
      setExportingId(null);
    }
  };

  const handleDownloadAllZip = async () => {
    if (!unlockedSpecs?.length) return;
    setExportingId("zip");
    try {
      const files = [];
      for (const spec of unlockedSpecs) {
        const pngBytes = await canvasTo300DpiPngBytes(spec.width, spec.height, {
          verseText: chosenText,
          reference: activeVerse.reference,
          translation: chosenTransLabel,
          styleId,
        });
        files.push({
          name: `${fileSlugBase()}-${spec.id}-${spec.width}x${spec.height}-300dpi.png`,
          data: pngBytes,
        });
      }
      const zipBytes = buildZipArchive(files);
      const blob = new Blob([zipBytes], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `scripture-wall-art-${fileSlugBase()}-4-sizes-300dpi.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Downloaded 4-size 300-DPI Wall Art ZIP pack.");
    } catch (err) {
      toast.error(err.message || "Failed to generate 300-DPI ZIP archive.");
    } finally {
      setExportingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-4xl sm:max-w-4xl max-h-[92vh] overflow-y-auto p-0">
        <DialogHeader className="px-6 py-4 border-b bg-muted/40">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <Frame className="h-5 w-5 text-primary" />
                <span>300-DPI Scripture Wall Art Print Studio</span>
              </DialogTitle>
              <DialogDescription className="text-sm mt-0.5">
                Choose a verse and print aesthetic. Exports crisp 300-DPI files in 8x10, 11x14, 5x7, and A4.
              </DialogDescription>
            </div>

            {unlockedSpecs ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Check className="h-3.5 w-3.5" />
                {unlockSku === "church_pass" ? "Church Pass Unlocked" : "300-DPI Export Unlocked"}
              </span>
            ) : null}
          </div>
        </DialogHeader>

        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Live HTML5 Canvas Framed Wall Preview */}
          <div className="md:col-span-6 flex flex-col items-center">
            <div className="w-full rounded-xl border bg-muted/30 p-3 flex justify-center">
              <canvas
                ref={previewCanvasRef}
                width={440}
                height={540}
                className="w-full max-w-[380px] h-auto rounded-lg shadow-sm select-none"
              />
            </div>

            {activeVerse.kjv ? (
              <div className="mt-3 inline-flex items-center gap-1 rounded-lg border bg-background p-1 text-xs">
                {["WEB", "KJV"].map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => setTranslationMode(tr)}
                    className={`px-3 py-1 rounded-md font-medium transition-colors touch-manipulation ${
                      translationMode === tr
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tr === "WEB" ? "World English Bible" : "King James (KJV)"}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Right: Verse Picker, 4 Aesthetics, and Unlock / 300-DPI Export */}
          <div className="md:col-span-6 space-y-5">
            {versesPool.length > 1 ? (
              <div>
                <label
                  htmlFor="wall-art-verse-select"
                  className="block text-sm font-semibold text-foreground mb-1.5"
                >
                  Choose Verse ({versesPool.length} on this page)
                </label>
                <select
                  id="wall-art-verse-select"
                  value={selectedIndex}
                  onChange={(e) => setSelectedIndex(Number(e.target.value))}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-base md:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {versesPool.map((v, idx) => (
                    <option key={`${v.reference}-${idx}`} value={idx}>
                      {v.reference}: {sanitizePrintText(v.text).slice(0, 58)}...
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                <div className="font-semibold text-foreground">{activeVerse.reference}</div>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  &ldquo;{sanitizePrintText(chosenText)}&rdquo;
                </p>
              </div>
            )}

            <div>
              <div className="text-sm font-semibold text-foreground mb-2">
                Select Print Aesthetic
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {WALL_ART_STYLES.map((s) => {
                  const active = styleId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStyleId(s.id)}
                      className={`text-left rounded-xl border p-3 transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "bg-card hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-4 h-4 rounded-full border shrink-0"
                          style={{ backgroundColor: s.bg, borderColor: s.rule }}
                        />
                        <span className="font-semibold text-xs text-foreground">{s.name}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                        {s.note}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Export or Checkout */}
            {unlockedSpecs ? (
              <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
                <div className="text-sm font-semibold text-foreground">
                  Download 300-DPI Print Files ({WALL_ART_STYLES.find((s) => s.id === styleId)?.name})
                </div>

                <Button
                  size="lg"
                  className="w-full font-semibold touch-manipulation"
                  onClick={handleDownloadAllZip}
                  disabled={Boolean(exportingId)}
                >
                  {exportingId === "zip" ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Rendering All 4 Sizes at 300 DPI...
                    </>
                  ) : (
                    <>
                      <FileArchive className="h-4 w-4 mr-2" />
                      Download All 4 Sizes (.ZIP, 300 DPI)
                    </>
                  )}
                </Button>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {unlockedSpecs.map((spec) => (
                    <Button
                      key={spec.id}
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownloadSinglePng(spec)}
                      disabled={Boolean(exportingId)}
                      className="justify-between text-xs touch-manipulation"
                    >
                      <span>{spec.label}</span>
                      {exportingId === spec.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </Button>
                  ))}
                </div>

                <p className="text-[11px] text-muted-foreground">
                  Switch aesthetics or verses above anytime to export additional styles.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Lock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Included in your 300-DPI download:</strong>{" "}
                    Full-bleed unframed PNGs at 2400x3000 (8x10), 3300x4200 (11x14), 1500x2100 (5x7), and 2480x3508 (A4) across all 4 print styles.
                  </div>
                </div>

                <Button
                  size="lg"
                  className="w-full font-semibold touch-manipulation"
                  onClick={() => handleStartCheckout("wall_art")}
                  disabled={Boolean(checkoutSkuLoading) || verifying}
                >
                  {checkoutSkuLoading === "wall_art" || verifying ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Opening Secure Checkout...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      Unlock 300-DPI Print Pack (4 Frame Sizes) for $3.99
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs font-medium touch-manipulation"
                  onClick={() => handleStartCheckout("church_pass")}
                  disabled={Boolean(checkoutSkuLoading) || verifying}
                >
                  {checkoutSkuLoading === "church_pass"
                    ? "Opening Secure Checkout..."
                    : "Or Unlock Unlimited Wall Art + Lesson Packs ($9/mo)"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
