import { loveEvidence } from "@/lib/wordDataset.mjs";
import { words, books } from "@/lib/bibleData";
import matches from "@/lib/data/word-matches.json";

export const love = words.find(w => w.slug === "love");
export const evidence = loveEvidence(love, matches.love, books);
