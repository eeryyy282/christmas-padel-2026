# UI/UX Design Guidelines: Padel Tournament Hub

## 1. Visual Direction & Festive Padel Club Palette

- **Aesthetic:** **Festive Padel Club**, an athletic editorial broadcast scoreboard built for **Christmas Mini Tournament Padel Beginner 2026 (Ladies Beginner / Women)**, hosted at Padel Reserve. Deep Pine Emerald dark surfaces pair with a Warm Ivory canvas, Champagne Gold live accents, and Berry Crimson category highlights.
- **Color Palette & Tokens (`src/app/globals.css`):**
  - **Deep Pine Emerald (Primary Dark Surface):** `#0D2E26` (`--color-pine` / `--color-court-navy`) for the hero broadcast header, table headers, pool card headers, active/final match headers, winning score boxes, Champion podium card, Admin topbar, and login showcase; `#154036` (`--color-pine-elevated`) for elevated dark panels; `#1F5447` (`--color-pine-border`) for subtle dark borders.
  - **Champagne Gold (Primary Bright Accent):** `#F5C451` (`--color-champagne` / `--color-optic-lime`, hover `#EAB308`) reserved for live status beacons, active timeline progress segments, `Berlangsung` badges, winning scoreboard digits on dark pine, hero rally ball arc, and Champion podium trim.
  - **Berry Crimson (Festive Secondary Accent):** `#BE123C` (`--color-berry`) solid/text, `#FFF1F2` (`--color-berry-tint`) soft background tint, and `#FECDD3` (`--color-berry-border`) border for the `Ladies Beginner (Women)` category badge, Knockout / Final accents, and critical Walkover / attendance callouts.
  - **Warm Ivory Canvas & Cards:** `#FAF8F5` (`--color-surface`) page canvas, `#FFFFFF` (`--color-surface-elevated`) elevated cards, `#F4F1EB` (`--color-surface-subtle`) secondary surfaces, and `#E5E0D8` (`--color-border`) crisp warm borders.
  - **Pine Ink:** `#16241F` (`--color-ink`) primary text and `#4B5E57` (`--color-ink-muted`) secondary text.
- **Strict WCAG Contrast Guardrail:**
  - **NEVER** render `#F5C451` (Champagne Gold) as text or standalone icons directly on white or Warm Ivory backgrounds.
  - Pair `#F5C451` strictly with `#0D2E26` / `#154036` dark surfaces, or bold `#0D2E26` ink on solid `#F5C451` fills.
  - On light surfaces, use `#0D2E26`, `#0F5142` (`--color-court-blue`), `#A16207` (`--color-champagne-dark`), or `#BE123C` (`--color-berry`).
- **Strictly Forbidden:** Purple gradients, gradient text, neon glow shadows, decorative blobs, bouncing buttons, `Sparkles`/`Wand` icons, native `<select>` elements, text arrows in UI copy, or defaulting to `Inter`.
- **Typography (`src/app/layout.tsx`):** Self-hosted via `next/font/google`:
  - Headings & Team Names: `Plus Jakarta Sans` (weights 600, 700)
  - Body & UI Controls: `DM Sans` (weights 400, 500, 600)
  - Scores, Timestamps & Standings Numbers: `JetBrains Mono` with `tabular-nums` (`.font-scoreboard`); `.font-scoreboard-inline` (`0.92em`) inside prose/metadata lines.
- **Grid, Touch Targets & Motion:** Strict 4-point grid system (`4px, 8px, 12px, 16px, 24px, 32px`), uniform `h-11` (`44px`) form inputs/triggers, and `min-h-[44px]` touch targets. Purposeful GPU-composited motion (`140ms-220ms`) wrapped globally in `<MotionConfig reducedMotion="user">` and `@media (prefers-reduced-motion: reduce)`.

## 2. Navigation, Floating Controls & Loading Architecture

- **Zero-Latency Client Tab Switching:** Both `PublicTournamentShell` and `AdminShell` receive validated `initialTab` props from Server Components, switch tabs synchronously in React state (eliminating SSR roundtrips and scroll jumps), and synchronize URLs via `window.history.pushState` and `window.addEventListener('popstate', ...)` so native Browser Back and mobile back-gesture navigation return smoothly to prior tabs.
- **Scrollbar-Free Tab Strips:** Horizontally scrollable mobile tab lists and pill filter bars apply `.no-scrollbar` (`src/app/globals.css`) so touch swiping works with zero gray scrollbar tracks beneath active indicators. Desktop full-bracket horizontal panning intentionally retains its scrollbar for mouse users.
- **Top-Layer-Safe Portaled Floating UI (`src/components/ui/use-floating-popover.ts` & `src/lib/floating-position.ts`):**
  - `CustomSelect`, `DatePicker`, `TimePicker`, and `ColumnLegendPopover` compute viewport-clamped coordinates with automatic top-flip (`computeFloatingPopoverPosition`) and render through `createPortal` targeting the closest ancestor `<dialog>` (staying inside the browser top layer above modal backdrops) or `document.body`.
  - Native `<AdminDialog>` modals (`src/components/admin/admin-dialog.tsx`) use `overflow-visible bg-transparent` on the outer `<dialog>` with a clipped inner shell (`max-h-[90dvh]`, pinned header, scrollable body, pinned footer) so portaled dropdowns inside modals are never clipped on narrow mobile viewports.
- **Centered Branded Loading Experience (`src/components/ui/branded-loading-bar.tsx`):**
  - Shared center-stage loading overlay featuring `PadelRacketEmblem`, spinning Champagne Gold ring, localized route status copy, and indeterminate progress bar layered over `.skeleton-shimmer` page skeletons across `src/app/loading.tsx`, `src/app/admin/loading.tsx`, and `src/app/admin/login/loading.tsx`.

## 3. Public Live Portal Layout (`/`)

- **Event Header:** Full-width Deep Pine Emerald (`#0D2E26`) broadcast header with subtle architectural court-line geometry, `Ladies Beginner (Women)` Berry Crimson badge, title, venue (`Lokasi: Padel Reserve`), date, live `MatchdayCountdown`, rule chips, live Realtime status dot, `Panel Admin` button, quick Race-To drawer (`Buka Peraturan Lengkap`), and elevated `#154036` Active Session Banner.
- **Sticky Navigation Bar:** White bar containing `Jadwal`, `Pool & Grup`, `Knockout`, `Peraturan`, and the `Dokumentasi` external Google Drive link (or lightweight native `<dialog>` notice when cleared).
- **Rundown View:** 9-session WIB schedule with progressive vertical timeline rails (Deep Pine for completed, animated Champagne Gold leading into `Berlangsung`, amber dashed for `Tertunda`, warm stone for `Pending`), progress summary, and filter chips.
- **Pool & Standings View:** `items-start` grid (`grid-cols-1 md:grid-cols-2`) preventing vertical blank stretching of neighboring cards. Features single-clear search box (`role="searchbox"`), qualification pathway tags (`Juara Pool`, `Runner-Up`), `resolveTeamDisplayLines` smart team/player deduplication, standings columns (`#`, `Tim / Pasangan`, `M`, `W`, `L`, `%`), portaled `Keterangan` formula popover, and expandable **Mini Broadcast Match Cards** (3px left status stripe, high-contrast match number badge, symmetric 3-column scoreboard, winner highlight).
- **Knockout Bracket View:** Desktop 4-column connected direct 8-team bracket (`8 Besar`, `Semi Final`, `Grand Final & Perebutan Juara 3`, `Podium Juara`) with DOM-measured orthogonal SVG connectors (`src/lib/bracket-connectors.ts`). Mobile 3-stage segmented control (`8 Besar`, `Semi Final`, `Final & Juara`) plus full-bracket toggle.
- **Peraturan View (`?tab=rules`):** Responsive 4-section rulebook with stacked mobile card headers (`flex-col sm:flex-row`) so multi-word badges (`Ladies Beginner (Women)`) and mathematical formulas wrap cleanly down to `320px` viewports.
- **Official Sponsors Showcase (`src/components/public/sponsors-section.tsx`):** Elevated white card mounted below `<main>` displaying all 21 official WebP partner logos (`public/images/sponsors/1.webp` to `21.webp`) in a clean static grid (`grid-cols-3 sm:grid-cols-4 md:grid-cols-7 lg:grid-cols-7`) using `next/image` (`unoptimized`, `loading="lazy"`, `object-contain`).
- **Social Share Preview:** Static CDN `1200x630` baseline JPEG (`public/og-image.jpg`) referenced via explicit absolute `openGraph.images` and `twitter.images` tags in `src/app/layout.tsx` for reliable WhatsApp and social crawler previews.

## 4. Admin Panel Layout (`/admin`)

- **5-Tab Navigation:** Deep Pine Emerald top bar with sticky `.no-scrollbar` tab bar: `Jadwal`, `Pool & Tim`, `Skor Grup`, `Knockout`, and `Pengaturan`.
- **Focused `Pool & Tim` + Dedicated `Skor Grup`:** `PoolCard` stays compact for roster management and standings, includes uniform 3-column mobile team action bars (`Ubah`, `Manual`, `Hapus`), displays `"Lengkapi Jadwal (+N Laga)"` when a pool is missing fixtures, and links directly to `?tab=scores&pool=<poolId>` via `"Isi Skor Pool Ini"`. `GroupScoresManager` provides pool/status filters and high-visibility match headers without redundant court fields (court input is kept on `KnockoutMatchCard`).
- **Feedback & Confirmation Safeguards:** Global floating toast notifications (`src/components/admin/admin-toast.tsx`) plus two-step `<AdminDialog>` confirmations across all 9 destructive or score-overwriting actions (session delete, pool delete, team delete, pool match delete, manual standing reset, walkover save, final score overwrite, knockout force-sync, and event settings save/reset).

## 5. Localization & Quality Baseline

- **Localization (`src/i18n/id.ts`):** All public and admin Indonesian UI copy, status labels, confirmation prompts, and validation errors live in `src/i18n/id.ts` (zero hardcoded Indonesian strings in components).
- **Verification:** Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), `12` Vitest test files (`90` tests), ESLint, Prettier, and Next.js production build checks.
