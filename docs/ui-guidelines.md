# UI/UX Design Guidelines: Padel Reserve Tournament Hub

## 1. Visual Direction & Festive Padel Club Palette

- **Aesthetic:** **Festive Padel Club** — elevated, broadcast-grade athletic editorial scoreboard tailored for **Christmas Mini Tournament Padel Beginner 2026 (Ladies Beginner / Women)**, pairing Deep Pine Emerald surfaces with a Warm Ivory canvas, Champagne Gold live accents, and Berry Crimson club highlights.
- **Color Palette & Tokens (`src/app/globals.css`):**
  - **Deep Pine Emerald (Primary Dark Surface):** `#0D2E26` (`--color-pine` / `--color-court-navy`) for the hero broadcast header, table headers, pool card headers, active/final match headers, winning score boxes, Champion podium card, Admin topbar, and login showcase; `#154036` (`--color-pine-elevated` / `--color-court-navy-elevated`) for elevated dark panels; `#1F5447` (`--color-pine-border`) for subtle dark borders.
  - **Champagne Gold (Primary Bright Accent):** `#F5C451` (`--color-champagne` / `--color-optic-lime`, hover `#EAB308`) reserved for live status beacons, active timeline progress segments, `Berlangsung` badges, winning scoreboard digits on dark pine, hero rally ball arc, and Champion podium trim.
  - **Berry Crimson (Festive Secondary Accent):** `#BE123C` (`--color-berry`) solid/text, `#FFF1F2` (`--color-berry-tint`) soft background tint, and `#FECDD3` (`--color-berry-border`) border for the `Ladies Beginner (Women)` category badge, Knockout / Final accents, and critical Walkover / attendance rule callouts.
  - **Warm Ivory Canvas & Cards:** `#FAF8F5` (`--color-surface`) page canvas, `#FFFFFF` (`--color-surface-elevated`) elevated cards, `#F4F1EB` (`--color-surface-subtle`) secondary card headers, and `#E5E0D8` (`--color-border`) crisp warm borders.
  - **Pine Ink:** `#16241F` (`--color-ink`) primary text and `#4B5E57` (`--color-ink-muted`) secondary text.
- **Strict WCAG Contrast Guardrail:**
  - **NEVER** render `#F5C451` (Champagne Gold) as text or standalone icons directly on white or Warm Ivory backgrounds.
  - Pair `#F5C451` **strictly** with `#0D2E26` / `#154036` dark surfaces, OR bold `#0D2E26` ink on solid `#F5C451` fills.
  - On light surfaces, use `#0D2E26`, `#0F5142` (`--color-court-blue`), `#A16207` (`--color-champagne-dark`), or `#BE123C` (`--color-berry`).
- **Strictly Forbidden (Anti-AI Slop):** Cheesy Santa clipart, purple gradients, gradient text, neon glow box-shadows, floating decorative blobs, pill badges stacked above headlines, tiny ALL CAPS micro-labels everywhere, decorative boxes around every icon, bouncing buttons, or defaulting to `Inter`.
- **Typography:** Self-hosted via `next/font/google`:
  - Headings & Team Names: `Plus Jakarta Sans` (weights 600, 700)
  - Body & UI Controls: `DM Sans` (weights 400, 500, 600)
  - Scores, Timestamps & Standings Numbers: `JetBrains Mono` with `tabular-nums` (`.font-scoreboard`); use `.font-scoreboard-inline` (`0.92em`) inside prose/metadata lines.
- **Grid & Spacing:** Strict 4-point grid system (`4px, 8px, 12px, 16px, 24px, 32px`). Left-aligned layouts for tables, schedules, rules, and forms; center alignment only where proportionally fitting (e.g., Podium cards). Every form input/trigger shares identical `h-11` (`44px`) height and `text-sm` sizing.
- **Motion & Vector Craft:** Purposeful athletic transitions (`150ms–220ms` cubic-bezier/spring) and calm GPU-composited ambient motion (`live-radar`, `podium-sheen`, `rally-glide`, `timeline-flow`) wrapped globally in `<MotionConfig reducedMotion="user">` and `@media (prefers-reduced-motion: reduce)`, bespoke geometric padel court SVG art with 2–3 low-opacity (`<= 18%`) 4-point winter star motifs, and custom accessible `DatePicker`, `TimePicker`, and `CustomSelect` controls.

## 2. Layout & Responsive Behavior

- **Public Shell:**
  - Full-width Deep Pine Emerald (`#0D2E26`) top broadcast header with subtle court-line geometry, `Ladies Beginner (Women)` Berry Crimson category badge, event title, venue, date, rule chips, live connection dot, outlined `Panel Admin` button, quick Race-To drawer with direct `Buka Peraturan Lengkap` navigation, and elevated `#154036` Active Session Banner.
  - Single-row sticky white tab navigation (`Jadwal`, `Pool & Grup`, `Knockout`, `Peraturan`) with `#E5E0D8` bottom border, `#0D2E26` active text, and a `3px` active underline indicator.
- **Rundown View:**
  - Interactive progressive vertical timeline linking node center to node center with per-segment status states: solid Deep Pine Emerald (`#0D2E26`) between completed sessions, animated Champagne Gold (`#F5C451`) leading into `Berlangsung`, amber dashed connectors adjacent to `Tertunda`, and `#E5E0D8` warm stone between upcoming `Pending` sessions.
- **Pool & Standings View:**
  - Balanced `1-col` (mobile) -> `2-col` (`md+`) 2x2 grid for Pools A–D (gracefully supporting additional pools).
  - Clean single-clear-button search box (`role="searchbox"`), qualification pathway tags (`[1] Juara Pool | 8 Besar` and `[2] Runner-Up | 8 Besar`), standings columns (`#`, `Tim / Pasangan`, `M`, `W`, `L`, `%`), and `Keterangan` popover explaining the official PDF Game Percentage formula.
- **Knockout Bracket View:**
  - Desktop/Tablet: Balanced 4-column direct 8-team connected bracket (`8 Besar / Quarter Final` -> `Semi Final` -> `Grand Final & Perebutan Juara 3` -> `Podium Juara`) with DOM-measured orthogonal SVG connectors.
  - Mobile: 3-stage segmented control (`8 Besar` | `Semi Final` | `Final & Juara`) with `44px` minimum touch targets, plus toggle to view full horizontal bracket.
- **Peraturan View (`?tab=rules`):**
  - Scannable athletic editorial rulebook covering all 4 official committee sections: Kategori & Format, Penentuan Pemenang & Klasemen Pool (with high-contrast `%` formula block), Ketentuan Peserta & Pendaftaran, and Kehadiran, Jadwal & Tata Tertib (`45 Menit` check-in & `3 × 3 Menit` WO callouts).
- **Admin Panel (`/admin`):**
  - Deep Pine Emerald top bar, Warm Ivory workspace, structured Race-To editor for active stages, and collapsible/structured `Pengumuman Peraturan Resmi` editor persisting into `tournaments.rules_config`.

## 3. Localization Structure (`src/i18n/id.ts`)

- All UI copy externalized into `src/i18n/id.ts` (zero hardcoded Indonesian strings scattered in components).
