/* GET /api/wall-art/unlock?slug=...
 * Verifies a stored Bearer receipt (or session_id) on the server before authorizing
 * full-resolution 300-DPI canvas rendering and ZIP/PNG exports in WallArtStudioModal.
 */

import { NextResponse } from "next/server";
import { verifyReceipt, verifyStripeSession, canAccessWallArt } from "@/lib/receipts";
import { PRINT_SIZES_300_DPI } from "@/app/api/checkout/verify/route";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const slug = (searchParams.get("slug") || "").trim().toLowerCase();
  const sessionId = (searchParams.get("session_id") || "").trim();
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
        exp: verified.exp,
      };
      freshReceipt = verified.receipt;
    }
  }

  if (!receiptPayload || !canAccessWallArt(receiptPayload, slug)) {
    return NextResponse.json(
      { authorized: false, error: "Valid Wall Art or Church Pass receipt required." },
      { status: 401, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  return NextResponse.json(
    {
      authorized: true,
      sku: receiptPayload.sku,
      slug: receiptPayload.slug,
      exp: receiptPayload.exp,
      ...(freshReceipt ? { receipt: freshReceipt } : {}),
      printSizes: PRINT_SIZES_300_DPI,
    },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
  );
}
