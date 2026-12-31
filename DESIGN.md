# Bible Says About Design System

## Aesthetic Direction
Quiet Editorial Scripture Reference: calm ivory paper surfaces, crisp 1px rules, generous line-height for verbatim Scripture quotations, and restrained slate-indigo ink accents for actions.

## Typography
- Primary UI Sans: `Geist` (`--font-geist-sans`), clean proportions at 15px to 16px body, 600 to 700 weight headings with `text-balance`.
- Scripture Quotation: `.scripture-text` (`Geist` with `Georgia, serif` fallback; classic literary serif and archival print styles inside printable sheets and wall art canvases), 1.85 to 2.0 line-height.
- Numeric & Reference Mono: `Geist Mono` (`--font-geist-mono`) with `tabular-nums` on chapter, verse, and word counts.

## Color Tokens
- Background: `oklch(0.99 0.002 90)` warm paper
- Foreground: `oklch(0.15 0.02 260)` deep slate ink
- Card: `oklch(1 0 0)` pure white sheet with 1px `oklch(0.9 0.01 260)` border
- Muted: `oklch(0.95 0.005 260)` soft coolwash for secondary containers and alternating sections
- Primary Accent: `oklch(0.45 0.15 250)` slate-blue action fill (`--primary-hover: oklch(0.35 0.18 250)`)
- Warm Highlight: `oklch(0.75 0.15 75)` subtle amber highlight for matched Scripture words

## Layout & Spacing
- Content column: `max-w-4xl mx-auto px-4` for reading and data tables; `max-w-6xl mx-auto px-4` for two-column verse grids.
- Card radius: `0.75rem` (`rounded-xl`) across cards, modals, and preview frames; `0.5rem` (`rounded-lg`) for controls and buttons.
- Grouping: tight 4px to 8px inside stat and reference pairs; 24px to 48px between distinct sections.

## Copy & Component Guardrails
- Zero em-dashes anywhere in user-facing copy, printable packets, or HTML exports.
- Zero eyebrows or small-caps kickers above headings.
- Zero emoji icons in interactive chrome; use crisp `lucide-react` stroke icons.
- Zero fabricated verses, counts, or testimonials; every verse and count comes directly from the public-domain KJV and WEB texts in `lib/`.
- One movie offer per page, below all content, rendered by `GlobalStudioBanner`. Never add one inside a page, on a sensitive topic, or as a timed bar, exit popup, floating button or top ribbon. The header button and page tools may open the modal on a tap. `scripts/check-offers.mjs` fails the build otherwise.
- No holiday gift copy on reference pages.
- Zero outbound affiliate blocks (`AmazonPicks` disabled).
- Zero "AI" marketing language in customer-facing studio, club, PDF, or email copy; zero invented dialogue for Jesus; 100% verbatim public-domain WEB and KJV Scripture quotations.

## Application Notes
- 2026-12-14: Shipped Personalized 3D Animated Kids' Bible Movie & Verbatim Scripture Song Studio (`/create`, `/thanks`, `/order`, `/watch/[giftToken]`, `/club`, `/admin/funnel`) and replaced the 0.3%-converting Wall Art CTAs across `/bible-reading-plan`, story/list pages, `/words/*`, `/verses/*`, and `/books/*` with context-matched Storybook & Verbatim Song invite cards.
