import index from "@/lib/data/word-matches.json";
import bible from "@/lib/data/bible-text.json";
import { getWord } from "@/lib/bibleData";
import { lookup } from "@/lib/wordMatches.mjs";

export function GET(request) {
  const params = new URL(request.url).searchParams;
  const result = lookup(getWord(params.get("word")), index, bible, params);
  return Response.json(result, {
    status: result ? 200 : 404,
    headers: { "X-Robots-Tag": "noindex", "Cache-Control": result ? "public, max-age=3600, s-maxage=86400" : "no-store" },
  });
}
