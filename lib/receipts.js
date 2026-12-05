/* Server-only stateless HMAC-SHA256 receipt signing and verification.
 * Uses process.env.STRIPE_SECRET_KEY at request runtime so next build never crashes if unset locally.
 */

import crypto from "crypto";

export const SITE_ID = "biblesaysabout.com";

export const SKUS = {
  lesson_pack: {
    sku: "lesson_pack",
    mode: "payment",
    unitAmount: "499",
    priceLabel: "$4.99",
    name: "Printable 45-Minute Bible Lesson & Trivia Packet (5 Pages)",
    description:
      "5-page printable Sunday school and small-group packet: 45-minute leader guide, fill-in-the-blank worksheet, 12-question Bible quiz, 14x14 word search, and complete answer key.",
    ttlSeconds: 365 * 86400,
  },
  church_pass: {
    sku: "church_pass",
    mode: "subscription",
    unitAmount: "900",
    interval: "month",
    priceLabel: "$9/mo",
    name: "Bible Says About Church & Teacher Pass (Unlimited Printable Lesson Packs & Wall Art)",
    description:
      "Unlimited access to every 5-page printable Bible lesson packet and every 300-DPI Scripture wall art print across all topics, words, and reference guides.",
    ttlSeconds: 35 * 86400,
  },
  wall_art: {
    sku: "wall_art",
    mode: "payment",
    unitAmount: "399",
    priceLabel: "$3.99",
    name: "300-DPI Printable Scripture Wall Art Pack (4 Frame Sizes)",
    description:
      "High-resolution 300-DPI print files in 8x10, 11x14, 5x7, and A4 across all 4 print aesthetics, ready for home printing or local print shops.",
    ttlSeconds: 365 * 86400,
  },
};

function toBase64Url(bufOrStr) {
  const buf = Buffer.isBuffer(bufOrStr) ? bufOrStr : Buffer.from(String(bufOrStr), "utf8");
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const normalized = String(str).replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64");
}

export function getSigningSecret() {
  return process.env.STRIPE_SECRET_KEY || "";
}

export function signReceipt({ sku, slug = "all", kind = "topic", verseRef = "", ttlSeconds }, secret = getSigningSecret()) {
  if (!secret) {
    throw new Error("Missing STRIPE_SECRET_KEY for receipt signing");
  }
  const skuMeta = SKUS[sku];
  const ttl = ttlSeconds || skuMeta?.ttlSeconds || 365 * 86400;
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const payload = {
    site: SITE_ID,
    sku,
    slug: String(slug || "all").toLowerCase().slice(0, 100),
    kind: String(kind || "topic").toLowerCase().slice(0, 32),
    ...(verseRef ? { verseRef: String(verseRef).slice(0, 80) } : {}),
    exp,
  };
  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const sig = crypto.createHmac("sha256", secret).update(payloadB64).digest();
  const sigB64 = toBase64Url(sig);
  return {
    receipt: `${payloadB64}.${sigB64}`,
    payload,
  };
}

export function verifyReceipt(token, secret = getSigningSecret()) {
  if (!token || typeof token !== "string" || !secret) return null;
  const trimmed = token.replace(/^Bearer\s+/i, "").trim();
  const parts = trimmed.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const expectedSig = crypto.createHmac("sha256", secret).update(payloadB64).digest();
    const actualSig = fromBase64Url(sigB64);
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    const payload = JSON.parse(fromBase64Url(payloadB64).toString("utf8"));
    if (!payload || payload.site !== SITE_ID) return null;
    if (typeof payload.exp !== "number" || payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!SKUS[payload.sku]) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function verifyStripeSession(sessionId, secret = getSigningSecret()) {
  if (!secret) {
    return { ok: false, status: 500, error: "Payment verification is not configured." };
  }
  if (!sessionId || !/^cs_(live|test)_[a-zA-Z0-9_]+$/.test(sessionId)) {
    return { ok: false, status: 400, error: "A valid checkout session ID is required." };
  }

  const url = `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=subscription`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${secret}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return { ok: false, status: 400, error: "Unable to verify checkout session with Stripe." };
  }

  const session = await res.json();
  if (!session || session.metadata?.site !== SITE_ID) {
    return { ok: false, status: 403, error: "Checkout session does not belong to Bible Says About." };
  }

  const isPaid = session.payment_status === "paid";
  const subStatus = typeof session.subscription === "object" ? session.subscription?.status : null;
  const isSubActive =
    session.mode === "subscription" &&
    (isPaid || session.payment_status === "no_payment_required") &&
    (subStatus === "active" || subStatus === "trialing" || isPaid);

  if (!isPaid && !isSubActive) {
    return { ok: false, status: 402, error: "Checkout session payment is not yet complete." };
  }

  const sku = session.metadata?.sku;
  if (!SKUS[sku]) {
    return { ok: false, status: 400, error: "Unrecognized product SKU on checkout session." };
  }

  const slug = session.metadata?.slug || "all";
  const kind = session.metadata?.kind || "topic";
  const verseRef = session.metadata?.verseRef || "";
  const { receipt, payload } = signReceipt({ sku, slug, kind, verseRef }, secret);

  return {
    ok: true,
    sku,
    slug: payload.slug,
    kind: payload.kind,
    verseRef: payload.verseRef || "",
    exp: payload.exp,
    receipt,
  };
}

export function canAccessLessonPack(receiptPayload, requestedSlug) {
  if (!receiptPayload) return false;
  if (receiptPayload.sku === "church_pass") return true;
  if (receiptPayload.sku === "lesson_pack") {
    const cleanReq = String(requestedSlug || "").toLowerCase();
    return receiptPayload.slug === "all" || receiptPayload.slug === cleanReq;
  }
  return false;
}

export function canAccessWallArt(receiptPayload, requestedSlug) {
  if (!receiptPayload) return false;
  if (receiptPayload.sku === "church_pass") return true;
  if (receiptPayload.sku === "wall_art") {
    if (!requestedSlug || receiptPayload.slug === "all") return true;
    return receiptPayload.slug === String(requestedSlug).toLowerCase();
  }
  return false;
}
