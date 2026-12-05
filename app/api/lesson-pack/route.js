/* GET /api/lesson-pack?slug=...&kind=...
 * Server-gated 5-page Printable Bible Lesson & Trivia Packet endpoint.
 * Requires a valid HMAC-signed receipt in Authorization: Bearer <receipt> OR a paid session_id.
 * Returns 401 with zero leaked lesson pages when unauthenticated.
 */

import { NextResponse } from "next/server";
import { verifyReceipt, verifyStripeSession, canAccessLessonPack } from "@/lib/receipts";
import { generateFullLessonPack } from "@/lib/lessonPack";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const slug = (searchParams.get("slug") || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const kind = (searchParams.get("kind") || "auto").trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const sessionId = (searchParams.get("session_id") || "").trim();
  const format = (searchParams.get("format") || "json").trim().toLowerCase();

  if (!slug) {
    return NextResponse.json(
      { error: "A valid lesson slug is required." },
      { status: 400, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const authHeader = request.headers.get("authorization") || "";
  let receiptPayload = null;
  let freshReceipt = null;

  if (authHeader) {
    receiptPayload = verifyReceipt(authHeader);
  }

  if (!receiptPayload && sessionId) {
    const verified = await verifyStripeSession(sessionId);
    if (verified.ok) {
      receiptPayload = {
        sku: verified.sku,
        slug: verified.slug,
        kind: verified.kind,
        exp: verified.exp,
      };
      freshReceipt = verified.receipt;
    }
  }

  if (!receiptPayload || !canAccessLessonPack(receiptPayload, slug)) {
    return NextResponse.json(
      {
        error: "Valid Lesson Pack or Church Pass receipt required to unlock Pages 1 to 5.",
        locked: true,
      },
      { status: 401, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const pack = generateFullLessonPack(slug, kind || "auto");

  if (format === "html") {
    return new NextResponse(pack.printHtml, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="bible-lesson-pack-${pack.slug}.html"`,
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  }

  return NextResponse.json(
    {
      unlocked: true,
      sku: receiptPayload.sku,
      ...(freshReceipt ? { receipt: freshReceipt } : {}),
      pack,
    },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
  );
}
