import { CLUB_PLANS } from "@/lib/studio/config";
import { accessGuide } from "@/lib/publicAccess.mjs";

export const dynamic = "force-static";

export function GET() {
  return Response.json(accessGuide(CLUB_PLANS));
}
