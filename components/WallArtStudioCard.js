"use client";

import { Frame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openWallArtStudio, WALL_ART_STYLES } from "@/components/WallArtStudioModal";

export default function WallArtStudioCard({ verses = [], slug, returnPath, label = "this page" }) {
  if (!verses.length) return null;
  const leadVerse = verses[0];

  return (
    <div className="rounded-xl border bg-card p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
      <div className="space-y-1.5 max-w-xl">
        <h3 className="text-lg md:text-xl font-bold text-foreground">
          Frame Any Verse From {label} at 300 DPI
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Preview {verses.length === 1 ? leadVerse.reference : `all ${verses.length} verses`} across 4 archival print aesthetics (Classic Book Serif, Minimal Modern, Warm Parchment, and Botanical Line Frame). Download 8x10, 11x14, 5x7, and A4 print files for $3.99.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {WALL_ART_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() =>
                openWallArtStudio({
                  verse: leadVerse,
                  verses,
                  slug,
                  returnPath,
                  styleId: s.id,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/50 transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span
                className="w-2.5 h-2.5 rounded-full border"
                style={{ backgroundColor: s.bg, borderColor: s.rule }}
              />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="shrink-0">
        <Button
          size="lg"
          variant="outline"
          className="w-full md:w-auto font-semibold border-primary/40 hover:bg-primary hover:text-primary-foreground touch-manipulation"
          onClick={() =>
            openWallArtStudio({
              verse: leadVerse,
              verses,
              slug,
              returnPath,
            })
          }
        >
          <Frame className="h-4 w-4 mr-2" />
          Open Wall Art Print Studio
        </Button>
      </div>
    </div>
  );
}
