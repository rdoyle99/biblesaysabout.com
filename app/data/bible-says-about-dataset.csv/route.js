import { words } from "@/lib/bibleData";
import { wordCsv } from "@/lib/wordDataset.mjs";

export const dynamic = "force-static";
export function GET() {
  return new Response(wordCsv(words), { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="bible-says-about-dataset.csv"',
  } });
}
