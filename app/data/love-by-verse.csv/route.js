import { evidence } from "../loveEvidence";

export const dynamic = "force-static";
export function GET() {
  return new Response(evidence.csv, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="love-by-verse.csv"',
  } });
}
