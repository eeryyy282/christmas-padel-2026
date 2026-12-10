# UI/UX Design Guidelines: Padel Reserve Tournament Hub

## 1. Visual Direction & Premier Court Palette

- **Aesthetic:** **Premier Court Scoreboard** — crisp broadcast-grade athletic editorial scoreboard pairing Deep Court Navy headers with a high-contrast Crisp Light body and **one bright accent moment** (Optic Padel Lime).
- **Color Palette & Tokens (`src/app/globals.css`):**
  - **Court Navy (Primary Dark Surface):** `#0B1F3A` (`--color-court-navy`) for the hero broadcast header, table headers, pool card headers, active/final match headers, winning score boxes, and Champion podium card; `#132B4C` (`--color-court-navy-elevated`) for elevated dark panels (e.g., Active Session Banner).
  - **Optic Padel Lime (One Bright Accent Moment):** `#C8F526` (`--color-optic-lime`, hover/border `#B4E01E`) reserved strictly for live status dots, active session accents on dark navy, `Berlangsung` badges, winning scoreboard digits, and the Champion podium top bar.
  - **Crisp Light Canvas:** `#F1F5F9` (`--color-surface`) page background, `#FFFFFF` (`--color-surface-elevated`) cards, `#F8FAFC` (`--color-surface-subtle`) secondary card headers, and `#CBD5E1` / `#E2E8F0` sharp borders.
  - **Court Slate Ink:** `#0F172A` (`--color-ink`) primary text and `#475569` (`--color-ink-muted`) secondary text.
  - **Court Blue, Champagne Gold & Bronze:** `#1D4ED8` (`--color-court-blue`) for interactive links/focus rings on light surfaces; `#F59E0B` / `#D97706` (`--color-champagne-gold`) for the Champion `#01` podium crest; `#B45309` (`--color-bronze`) for Pool Runner-Up markers and 3rd Place podium borders.
- **Strict WCAG Contrast Guardrail:**
  - **NEVER** render `#C8F526` (Optic Padel Lime) as text or icons directly on white or light backgrounds.
  - Pair `#C8F526` **exclusively** with `#0B1F3A` (either `#C8F526` text/dot/border on `#0B1F3A` / `#132B4C` dark surfaces, OR a solid `#C8F526` badge background with bold `#0B1F3A` dark ink text).
  - For active underlines, buttons, and interactive links on light surfaces, use `#0B1F3A` or `#1D4ED8`.
- **Strictly Forbidden (Anti-AI Slop):** Purple gradients, gradient text, neon glow box-shadows, floating decorative blobs, pill badges stacked above headlines, tiny ALL CAPS micro-labels everywhere, decorative boxes around every icon, bouncing animations, or defaulting to `Inter`.
- **Typography:** Self-hosted via `next/font/google`:
  - Headings & Team Names: `Plus Jakarta Sans` (weights 600, 700)
  - Body & UI Controls: `DM Sans` (weights 400, 500, 600)
  - Scores, Timestamps & Standings Numbers: `JetBrains Mono` with `tabular-nums` (`.font-scoreboard`) so numbers align cleanly vertically; use `.font-scoreboard-inline` (`0.92em`) when embedding numerals inside prose/metadata lines so monospace glyphs optically match `DM Sans`.
- **Grid & Spacing:** Strict 4-point grid system (`4px, 8px, 12px, 16px, 24px, 32px`). Left-aligned layouts for tables, schedules, and forms; center alignment only where proportionally fitting (e.g., Podium cards). Every form input/trigger shares identical `h-11` (`44px`) height and `text-sm` sizing.
- **Motion & Vector Craft:** Purposeful athletic transitions (`150ms–220ms` cubic-bezier/spring) and calm GPU-composited ambient motion (looping hero rally ball, live beacon radar ring, Champion podium metallic sheen, countdown digit ticks) wrapped globally in `<MotionConfig reducedMotion="user">` and `@media (prefers-reduced-motion: reduce)`, bespoke geometric padel court/racket/trophy SVG art, and custom accessible `DatePicker`, `TimePicker`, and `CustomSelect` controls (zero raw native `<select>`, `<input type="date">`, or `<input type="time">`).

## 2. Layout & Responsive Behavior

- **Public Shell:**
  - Full-width Deep Court Navy (`#0B1F3A`) top broadcast header with subtle architectural court-line geometry (`<= 6%` opacity), event title, venue, date, rule chips, live connection dot (`Live` / `Sinkronisasi`), outlined `Panel Admin` button, and elevated `#132B4C` Active Session Banner.
  - Single-row sticky white tab navigation (`Jadwal`, `Pool & Grup`, `Knockout`) with crisp `#CBD5E1` bottom border, `#0B1F3A` active text, and a `3px` active underline indicator.
  - Skeleton loaders matching exact dark header, tab bar, and card/table heights during initial data hydration.
- **Rundown View:**
  - Mobile: Clean stacked timeline cards showing `HH:mm - HH:mm WIB`, bold session title, court/area, PIC, and Premier Court status badge.
  - Desktop: Clean structured table with `#0B1F3A` dark navy header row and crisp white column labels.
- **Pool & Standings View:**
  - Responsive 1-col (mobile) -> 2-col (tablet) -> 3-col (desktop) grid for Pools A-F.
  - Each pool card features a solid `#0B1F3A` dark navy header bar, semantic standings table (`Rank`, `Tim / Pasangan`, `M`, `W`, `L`, `GD`), and Rank 1 (Juara Grup) / Rank 2 (Play-Off RU) left-border markers shown once pool activity begins.
  - Native collapsible match history disclosure at the bottom of each pool card.
- **Knockout Bracket View:**
  - Desktop/Tablet: Horizontally scrollable DOM-measured SVG connected bracket (`Play-Off` + stacked-header `2 Tiket Terbaik Summary` -> `Quarter Final` -> `Semi Final` -> `Grand Final` & separated `3rd Place` -> `Podium`).
  - Match cards feature `#0B1F3A` headers for live/`Grand Final` matches (`#F8FAFC` for scheduled/completed), and `#0B1F3A` + `#C8F526` scoreboard boxes for winning teams.
  - Mobile: Stage-switcher segmented control (`Play-Off` | `8 Besar` | `Semi Final` | `Final & Juara`) with `44px` minimum touch targets, plus toggle to view full horizontal bracket.
- **Admin Panel (`/admin`):**
  - High-utility Premier Court layout (`#0B1F3A` top bar, crisp light workspace, `#0B1F3A` / `#C8F526` high-contrast primary actions) with large touch targets (`min-h-[44px]`) for court-side mobile scorekeepers.
  - Optimistic UI feedback with clear rollback toast if network fails.
  - Explicit confirmation modals for destructive actions (deleting teams/pools or overwriting downstream knockout scores).

## 3. Localization Structure (`src/i18n/id.ts`)

- All UI copy externalized into `src/i18n/id.ts` (zero hardcoded Indonesian strings scattered in components).
- Clear functional copy ("Simpan Skor", "Tandai Sedang Berlangsung", "Sinkronkan ke Bagan") instead of hype wording.
