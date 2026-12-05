/* GET /api/checkout/verify?session_id=cs_live_...
 * Verifies payment or active subscription with Stripe, enforces metadata.site === "biblesaysabout.com",
 * and returns a stateless HMAC-SHA256 receipt token for localStorage persistence and gated exports.
 */

import { NextResponse } from "next/server";
import { verifyStripeSession } from "@/lib/receipts";

export const dynamic = "force-dynamic";

export const PRINT_SIZES_300_DPI = [
  { id: "8x10", label: "8 x 10 in", width: 2400, height: 3000, dpi: 300, note: "Standard frame and desk mat" },
  { id: "11x14", label: "11 x 14 in", width: 3300, height: 4200, dpi: 300, note: "Gallery wall statement frame" },
  { id: "5x7", label: "5 x 7 in", width: 1500, height: 2100, dpi: 300, note: "Gift frame, shelf, or study desk" },
  { id: "a4", label: "A4 International", width: 2480, height: 3508, dpi: 300, note: "210 x 297 mm home or shop print" },
];

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const sessionId = (searchParams.get("session_id") || "").trim();

  const result = await verifyStripeSession(sessionId);
  if (!result.ok) {
    return NextResponse.json(
      { verified: false, error: result.error },
      { status: result.status || 400, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  const includesWallArt = result.sku === "wall_art" || result.sku === "church_pass";

  return NextResponse.json(
    {
      verified: true,
      sku: result.sku,
      slug: result.slug,
      kind: result.kind,
      verseRef: result.verseRef,
      exp: result.exp,
      receipt: result.receipt,
      ...(includesWallArt ? { wallArtUnlock: { authorized: true, printSizes: PRINT_SIZES_300_DPI } } : {}),
    },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
  );
}
