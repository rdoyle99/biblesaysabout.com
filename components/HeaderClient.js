/* HeaderClient - Interactive header: navigation, search dialog and mobile menu
 * Updated: Complete redesign with shadcn/ui, search command palette, and mobile sheet
 * Verse search runs on the server via /api/search; topics arrive as props.
 */

"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { Sparkles } from "lucide-react";
import { matchStoryContextForPage, matchSongContextForPage } from "@/lib/studio/config";
import { trackStudioGoal } from "@/lib/studio/trackClient";
import { openConversionModal } from "@/components/studio/ConversionModalLayer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export default function HeaderClient({ topics: topicList }) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const hideStudioBar = [
    "/create",
    "/song",
    "/study",
    "/studio",
    "/club",
    "/thanks",
    "/order",
    "/watch",
    "/admin",
  ].some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const navCtx = matchStoryContextForPage({
    slug: pathname.replace(/^\/+/, ""),
    returnPath: pathname,
  });
  const songNavCtx = matchSongContextForPage({
    slug: pathname.replace(/^\/+/, ""),
    returnPath: pathname,
  });
  const preferSongInRibbon = /^\/(verses|books|names-of-god)\//.test(pathname);
  const [isOpen, setIsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const topics = useMemo(() => topicList.map((t) => t.slug), [topicList]);
  const iconFor = useMemo(() => {
    const icons = Object.fromEntries(topicList.map((t) => [t.slug, t.icon]));
    return (slug) => icons[slug] || "📖";
  }, [topicList]);
  const popularTopics = ["strength", "love", "peace", "hope", "anxiety", "faith"];

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Handle keyboard shortcut for search
  useEffect(() => {
    const down = (e) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Search handler: debounced server-side verse search
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length <= 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    setSearchLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(query)}&limit=5`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error(`Search failed: ${res.status}`);
        const data = await res.json();
        setSearchResults(data.verses || []);
      } catch (error) {
        // An aborted request means a newer search has taken over
        if (error.name === "AbortError") return;
        setSearchResults([]);
      }
      setSearchLoading(false);
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSelectTopic = (topic) => {
    router.push(`/verses/${topic}`);
    setSearchOpen(false);
    setIsOpen(false);
  };

  const handleSelectVerse = (verse) => {
    router.push(`/verses/${verse.topic}`);
    setSearchOpen(false);
  };

  return (
    <>
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? "bg-background/95 backdrop-blur-md shadow-sm border-b"
          : "bg-background/80 backdrop-blur-sm"
      }`}
    >
      <nav className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center space-x-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-primary-foreground font-bold text-sm transition-transform group-hover:scale-105">
            BS
          </div>
          <span className="text-lg font-bold text-foreground hidden sm:inline-block">
            Bible Says About
          </span>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center space-x-1">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/#topics">Topics</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/bible-verse-of-the-day">Verse of the Day</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/study" prefetch={false}>Study Binder</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/club">Scripture Songs</Link>
          </Button>
          <Button variant="ghost" size="sm" className="font-semibold text-primary" asChild>
            <Link href="/song" prefetch={false}>Custom Prayer Song</Link>
          </Button>
          <Button variant="ghost" size="sm" className="font-semibold text-primary" asChild>
            <Link href="/create" prefetch={false}>3D Kids Movie</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/favorites">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 mr-1"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                />
              </svg>
              Favorites
            </Link>
          </Button>
        </div>

        {/* Search and Mobile Menu */}
        <div className="flex items-center space-x-2">
          {/* Search Button */}
          <Button
            variant="outline"
            size="sm"
            className="hidden sm:flex items-center space-x-2 text-muted-foreground"
            onClick={() => setSearchOpen(true)}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <span className="text-sm">Search verses...</span>
            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              <span className="text-xs">⌘</span>K
            </kbd>
          </Button>

          {/* Mobile Always-Visible Custom Song / 3D Movie Modal Pill */}
          {!hideStudioBar && (
            <button
              type="button"
              onClick={() => {
                trackStudioGoal("cta_click", {
                  stepId: "mobile_header_pill",
                  entryPage: pathname,
                  storySlug: navCtx.storyId,
                  occasion: preferSongInRibbon ? songNavCtx.occasionId : navCtx.occasionId,
                });
                openConversionModal({
                  mode: preferSongInRibbon ? "song" : "choose",
                  storyId: navCtx.storyId,
                  occasionId: songNavCtx.occasionId,
                  trigger: "mobile_header_pill",
                });
              }}
              className="md:hidden inline-flex items-center gap-1 rounded-full bg-[#16213E] text-white text-xs font-bold px-3 py-1.5 shadow-sm whitespace-nowrap touch-manipulation"
            >
              <Sparkles className="w-3 h-3 text-[#E9C46A]" />
              <span>{preferSongInRibbon ? "Custom Song" : "Free Preview"}</span>
            </button>
          )}

          {/* Mobile Search Button */}
          <Button
            variant="ghost"
            size="icon"
            className="sm:hidden"
            onClick={() => setSearchOpen(true)}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </Button>

          {/* Mobile Menu */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <div className="mt-6 space-y-6">
                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-muted-foreground">Navigation</h3>
                  <div className="space-y-1">
                    <Button
                      variant="ghost"
                      className="w-full justify-start font-semibold text-primary"
                      onClick={() => {
                        router.push("/create?from=/mobile-menu");
                        setIsOpen(false);
                      }}
                    >
                      3D Kids Bible Movie Studio
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => {
                        router.push("/club?from=/mobile-menu");
                        setIsOpen(false);
                      }}
                    >
                      Scripture Songs &amp; Stories Club
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => {
                        router.push("/#topics");
                        setIsOpen(false);
                      }}
                    >
                      All Topics
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => {
                        router.push("/bible-verse-of-the-day");
                        setIsOpen(false);
                      }}
                    >
                      Verse of the Day
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => {
                        router.push("/favorites");
                        setIsOpen(false);
                      }}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4 mr-2"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                        />
                      </svg>
                      My Favorites
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-muted-foreground">Popular Topics</h3>
                  <div className="flex flex-wrap gap-2">
                    {popularTopics.map((topic) => {
                      return (
                        <Badge
                          key={topic}
                          variant="secondary"
                          className="cursor-pointer hover:bg-secondary/80 transition-colors"
                          onClick={() => handleSelectTopic(topic)}
                        >
                          <span className="mr-1">{iconFor(topic)}</span>
                          {topic.charAt(0).toUpperCase() + topic.slice(1)}
                        </Badge>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-muted-foreground">Contact</h3>
                  <Button variant="outline" className="w-full" asChild>
                    <a href="mailto:rpdoyle1@gmail.com">Send Email</a>
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>

      {/* Search Command Dialog */}
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        {/* The server and the topic list already do the matching, so skip cmdk's own filter */}
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search topics or verses..."
            value={searchQuery}
            onValueChange={setSearchQuery}
          />
          <CommandList>
            {!searchLoading && <CommandEmpty>No results found.</CommandEmpty>}

            {searchQuery.length <= 2 && (
              <>
                <CommandGroup heading="Popular Topics">
                  {popularTopics.map((topic) => {
                    return (
                      <CommandItem
                        key={topic}
                        onSelect={() => handleSelectTopic(topic)}
                        className="cursor-pointer"
                      >
                        <span className="mr-2">{iconFor(topic)}</span>
                        <span className="capitalize">{topic}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
                <CommandGroup heading="All Topics">
                  {topics.filter((t) => !popularTopics.includes(t)).slice(0, 10).map((topic) => {
                    return (
                      <CommandItem
                        key={topic}
                        onSelect={() => handleSelectTopic(topic)}
                        className="cursor-pointer"
                      >
                        <span className="mr-2">{iconFor(topic)}</span>
                        <span className="capitalize">{topic}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            )}

            {searchQuery.length > 2 && (
              <>
                <CommandGroup heading="Topics">
                  {topics
                    .filter((topic) =>
                      topic.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .slice(0, 5)
                    .map((topic) => {
                      return (
                        <CommandItem
                          key={topic}
                          onSelect={() => handleSelectTopic(topic)}
                          className="cursor-pointer"
                        >
                          <span className="mr-2">{iconFor(topic)}</span>
                          <span className="capitalize">{topic}</span>
                        </CommandItem>
                      );
                    })}
                </CommandGroup>
                {searchResults.length > 0 && (
                  <CommandGroup heading="Verses">
                    {searchResults.map((verse, index) => (
                      <CommandItem
                        key={`${verse.reference}-${index}`}
                        onSelect={() => handleSelectVerse(verse)}
                        className="cursor-pointer flex flex-col items-start"
                      >
                        <span className="text-sm font-medium">{verse.reference}</span>
                        <span className="text-xs text-muted-foreground line-clamp-1">
                          {verse.text}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </>
            )}

            {searchLoading && (
              <div className="py-4 text-center text-sm text-muted-foreground">
                Searching...
              </div>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </header>
    {!hideStudioBar && (
      <div className="bg-[#16213E] text-[#FAF6F0] border-b border-[#2B3A55]">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm text-center">
          <img
            src="/samples/story-nativity.jpg"
            alt=""
            className="hidden sm:inline-block w-6 h-6 rounded-md object-cover border border-[#E9C46A]/60 shrink-0"
          />
          <span className="font-medium leading-snug">
            {preferSongInRibbon ? (
              <>
                <strong className="text-[#E9C46A]">Custom Bible Song:</strong> Turn this Scripture into a personalized sung prayer for someone you love (free 30-second preview).
              </>
            ) : (
              <>
                <strong className="text-[#E9C46A]">Personal Faith Keepsake:</strong> Hear a loved one&apos;s name in a custom Bible song (free 30s preview) or 3D kids Bible movie.
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              trackStudioGoal("cta_click", {
                stepId: preferSongInRibbon ? "top_ribbon_song" : "top_ribbon",
                entryPage: pathname,
                storySlug: navCtx.storyId,
                occasion: preferSongInRibbon ? songNavCtx.occasionId : navCtx.occasionId,
              });
              openConversionModal({
                mode: preferSongInRibbon ? "song" : "choose",
                storyId: navCtx.storyId,
                occasionId: songNavCtx.occasionId,
                trigger: "top_ribbon",
              });
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[#E9C46A] hover:bg-[#F3D382] text-[#16213E] font-bold text-xs px-3 py-1 transition-colors whitespace-nowrap touch-manipulation"
          >
            {preferSongInRibbon ? "Hear Free 30s Song Preview" : "Preview Free Song or Poster"}
          </button>
        </div>
      </div>
    )}
    </>
  );
}
