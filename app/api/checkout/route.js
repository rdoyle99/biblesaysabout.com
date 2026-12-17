/* POST /api/checkout
 * Bot-proof Stripe Checkout Session creator via Stripe REST API (zero external SDKs).
 */

import { NextResponse } from "next/server";
import { SITE_ID, SKUS } from "@/lib/receipts";
import { pulseAttribution } from "@/lib/pulse";

export const dynamic = "force-dynamic";

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|discordbot|linkedinbot|embedly|quora|pinterest|headlesschrome|lighthouse|pagespeed|gtmetrix|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|perplexitybot|applebot|googleother|yandex|baiduspider|python-requests|curl|wget|go-http-client|axios|undici/i;

function isBotOrPrefetch(request) {
  const h = request.headers;
  const purpose = (h.get("purpose") || "").toLowerCase();
  const secPurpose = (h.get("sec-purpose") || "").toLowerCase();
  const nextPrefetch = h.get("next-router-prefetch");
  const middlewarePrefetch = h.get("x-middleware-prefetch");
  const moz = (h.get("x-moz") || "").toLowerCase();

  if (
    purpose.includes("prefetch") ||
    purpose.includes("preview") ||
    secPurpose.includes("prefetch") ||
    secPurpose.includes("prerender") ||
    nextPrefetch !== null ||
    middlewarePrefetch !== null ||
    moz === "prefetch"
  ) {
    return true;
  }

  const ua = h.get("user-agent") || "";
  if (!ua || ua.length < 12 || BOT_UA_PATTERN.test(ua)) {
    return true;
  }

  return false;
}

function sanitizeSlug(raw) {
  return (
    String(raw || "general")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "general"
  );
}

function sanitizeReturnPath(raw) {
  if (!raw || typeof raw !== "string") return "/";
  const pathOnly = raw.split("?")[0].split("#")[0].trim();
  if (!pathOnly.startsWith("/") || pathOnly.startsWith("//")) return "/";
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(pathOnly)) return "/";
  return pathOnly || "/";
}

function resolveOrigin(request) {
  try {
    const reqUrl = new URL(request.url);
    const host =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      reqUrl.host ||
      "www.biblesaysabout.com";
    const proto =
      request.headers.get("x-forwarded-proto") ||
      reqUrl.protocol.replace(":", "") ||
      (host.includes("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  } catch {
    return "https://www.biblesaysabout.com";
  }
}

function buildStripeForm({ skuConfig, slug, kind, verseRef, successUrl, cancelUrl, includeBranding, pulse = {} }) {
  const params = new URLSearchParams();
  params.set("mode", skuConfig.mode);
  params.set("allow_promotion_codes", "true");
  if (includeBranding) {
    params.set("branding_settings[display_name]", "Bible Says About");
  }
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", "usd");
  params.set("line_items[0][price_data][unit_amount]", skuConfig.unitAmount);
  params.set("line_items[0][price_data][product_data][name]", skuConfig.name);
  params.set("line_items[0][price_data][product_data][description]", skuConfig.description);

  if (skuConfig.mode === "subscription") {
    params.set("line_items[0][price_data][recurring][interval]", skuConfig.interval || "month");
    params.set("subscription_data[metadata][site]", SITE_ID);
    params.set("subscription_data[metadata][sku]", skuConfig.sku);
    params.set("subscription_data[metadata][slug]", slug);
    for (const [k, v] of Object.entries(pulse)) params.set(`subscription_data[metadata][${k}]`, v);
  }

  params.set("metadata[site]", SITE_ID);
  params.set("metadata[sku]", skuConfig.sku);
  params.set("metadata[slug]", slug);
  params.set("metadata[kind]", kind);
  for (const [k, v] of Object.entries(pulse)) params.set(`metadata[${k}]`, v);
  if (verseRef) {
    params.set("metadata[verseRef]", verseRef);
  }

  params.set("success_url", successUrl);
  params.set("cancel_url", cancelUrl);
  return params;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const isSmoke = body?.smoke === true;
  if (!isSmoke && isBotOrPrefetch(request)) {
    return NextResponse.json(
      { error: "Automated or prefetch checkout requests are blocked." },
      { status: 403, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const sku = String(body?.sku || "").trim();
  const skuConfig = SKUS[sku];
  if (!skuConfig) {
    return NextResponse.json(
      { error: "Unsupported SKU. Choose lesson_pack, church_pass, or wall_art." },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return NextResponse.json(
      { error: "Stripe checkout is not configured in this environment." },
      { status: 503, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const slug = sanitizeSlug(body?.slug);
  const kind = String(body?.kind || "topic").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32) || "topic";
  const verseRef = String(body?.verseRef || "").replace(/[^\w\s:.-]/g, "").trim().slice(0, 64);
  const safeReturnPath = sanitizeReturnPath(body?.returnPath);
  const origin = resolveOrigin(request);

  const successUrl = `${origin}${safeReturnPath}?checkout_session={CHECKOUT_SESSION_ID}&sku=${sku}`;
  const cancelUrl = `${origin}${safeReturnPath}`;

  const pulse = pulseAttribution(request);
  let stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": "2025-03-31.basil",
    },
    body: buildStripeForm({
      skuConfig,
      slug,
      kind,
      verseRef,
      successUrl,
      cancelUrl,
      includeBranding: true,
      pulse,
    }).toString(),
    cache: "no-store",
  });

  // Fallback to account default API version if the account rejects the newer header or branding_settings
  if (!stripeRes.ok) {
    const firstErr = await stripeRes.json().catch(() => ({}));
    const errParam = firstErr?.error?.param || "";
    const errCode = firstErr?.error?.code || "";
    const errMsg = firstErr?.error?.message || "";
    if (
      errParam.startsWith("branding_settings") ||
      errCode === "parameter_unknown" ||
      errMsg.includes("Stripe-Version") ||
      errMsg.includes("branding_settings")
    ) {
      stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: buildStripeForm({
          skuConfig,
          slug,
          kind,
          verseRef,
          successUrl,
          cancelUrl,
          includeBranding: false,
          pulse,
        }).toString(),
        cache: "no-store",
      });
    } else {
      console.error("Stripe checkout creation failed:", firstErr?.error?.message || stripeRes.status);
      return NextResponse.json(
        { error: "Unable to create Stripe checkout session." },
        { status: 502, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
      );
    }
  }

  if (!stripeRes.ok) {
    const fallbackErr = await stripeRes.json().catch(() => ({}));
    console.error("Stripe checkout fallback failed:", fallbackErr?.error?.message || stripeRes.status);
    return NextResponse.json(
      { error: "Unable to create Stripe checkout session." },
      { status: 502, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const session = await stripeRes.json();
  return NextResponse.json(
    {
      url: session.url,
      id: session.id,
      sku,
      slug,
    },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
  );
}
