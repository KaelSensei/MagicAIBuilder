# I-117: Responsive Layout: Every Page Usable On A Phone And A Tablet

> **Initiative:** I-117, on the [roadmap](../roadmap.md) · **Status:** Next — proposed 2026-12-21 · **Priority:** Now, at the owner's request of 2026-12-21 ("le site n'est pas responsive design") · **Paid:** never · **Written 2026-12-21**
> **Placement:** the layout contract of every page at 360 to 430 px (phones) and 768 px (tablets): no horizontal page scroll, a navigation that fits, panels that stack or switch, tables that scroll inside their own box or stack, dialogs that fit the screen, and touch targets a thumb can hit. Its gate is the Playwright phone projects.
> **Research:** a static read of the code on `origin/dev` at 799d696c, 2026-12-21. No dev server was started (the machine was loaded), so every finding below is from the source and must be confirmed on screen by slice 1's captures.
> **Owns:** the breakpoints and the width contract, the page-by-page responsive fixes, the touch rules (no hover-only action, target size), and the phone viewport gate's page list. **Does not own:** the Playwright phone projects' infrastructure and the Lighthouse mobile preset ([I-40](i40-installable-app-and-card-scanning.md) slice 4, which this initiative pulls forward and reuses); the installed-app presentation, safe areas and manifest ([I-40](i40-installable-app-and-card-scanning.md) slices 1 to 3, done); the visual direction and its 390 px threshold ([I-13](i13-visual-direction.md)); loading states and general visual stability ([I-04](i04-ux-stability-and-visual-quality.md)); the editor's swipe gestures and mobile toolbar content ([I-37](i37-editor-depth.md)); the public deck page and share page redesign (the `feat/ledger-design` branch, see [Coordination with Ledger](#coordination-with-the-ledger-redesign)).

**Proposed changes to neighbours, for the integrator:**

| Initiative | Change                                                                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I-40       | Slice 4 (Playwright mobile WebKit and Chromium projects, Lighthouse mobile preset) becomes I-117 slice 1's dependency and is built with it; I-40 keeps ownership of the harness. |
| I-04       | Requirement 11's "responsive behaviour" is delivered and measured by I-117; I-04 keeps hierarchy and spacing.                                                                    |
| I-13       | The "no horizontal body scroll at 390 px" threshold is tightened to 360 px and checked by I-117's gate for every page, not only redesigned ones.                                 |
| I-37       | The editor's phone toolbar and swipe rows build on I-117 slice 3's builder layout; I-37 keeps their content.                                                                     |

## Overview

The owner opened the site on a phone and wrote, on 2026-12-21: "Dans la roadmap il faut ajouter un point crucial, le site n'est pas responsive design." Players build and check decks at the table and in the store, so a phone is a primary device, not a secondary one. CLAUDE.md says "Mobile QA currently means responsive web viewport checks", yet no automated check runs at a phone width: every Playwright project uses `devices["Desktop Chrome"]`.

The code is not without responsive work. The header has a mobile menu, the builder switches between three panels with a bottom tab bar, most card and deck grids start at one column, and wide tables scroll inside their own box. What is missing is a contract and a gate: several places bypass the breakpoints (an inline width, `100vh` heights, fixed-column grids, hover-only controls, small close buttons), and nothing fails when a page scrolls sideways at 360 px. I-117 writes the contract, fixes the pages one at a time, and makes the phone viewport a blocking gate.

## Current state in this codebase

Read on 2026-12-21 from `origin/dev` (799d696c). Line numbers are those of that commit.

**What already works**

- `src/app/[locale]/layout.tsx:101` exports `viewport` with `viewportFit: "cover"`; Next.js adds `width=device-width, initial-scale=1` by default, and no `maximum-scale` or `user-scalable=no` blocks zoom.
- `src/components/layout/Header.tsx:177` shows a menu toggle below `lg`, which opens `HeaderMobileMenu` with the same links.
- The builder switches panels below `lg` (`src/app/[locale]/builder/[deckId]/page.tsx:1148`, `:1290`, `:1328`) through `src/components/builder/BuilderMobileTabBar.tsx`, whose tabs are at least 48 px tall (`min-h-12`, line 67).
- My Decks, the public profile and collection stats start at one column (`src/app/[locale]/decks/page.tsx:241`, `:320`; `src/components/profile/PublicProfileView.tsx:96`; `src/components/collection/CollectionStats.tsx:65`).
- `src/components/deck/CommandZoneRemoveButton.tsx:40` is the pattern to copy: shown on hover on desktop, always shown and 32 px under `@media (hover: none)`.

**What breaks, or is likely to**

1. **Builder search panel ignores the phone width.** `src/app/[locale]/builder/[deckId]/page.tsx:1143` sets `style={{ width: searchPanelWidth, minWidth: 220, maxWidth: 520 }}` (300 px by default, line 468); an inline width beats the `max-lg:w-full` class at line 1147, so on a phone the search tab is a 300 px column, not the full screen.
2. **`100vh` heights hide the bottom bar.** The builder root is `h-screen overflow-hidden` (`page.tsx:941`) and its tab bar is `absolute bottom-0` (`BuilderMobileTabBar.tsx:57`). In iOS Safari and Chrome Android `100vh` is the tallest viewport, so with the address bar shown the tab bar sits under the browser chrome. The same `h-screen` shell is on `src/app/[locale]/collection/page.tsx:9` and `src/app/[locale]/settings/{account,api-keys,notifications}/page.tsx` (lines 22, 13, 12).
3. **Builder toolbar crowds one row.** `page.tsx:946` to `:1130` puts the deck name and about eight pill actions in a non-wrapping `flex` row; below `sm` the labels hide (`hidden sm:inline`, line 1057 and following) but every pill stays, at about 26 px tall (`px-2.5 py-1.5 text-xs`, icon `w-3 h-3`, line 1053). At 360 px it overflows or squeezes the deck name.
4. **My Decks table is about 820 px wide.** `src/components/deck/DeckListTable.tsx:112` to `:173` sets `min-w-[280px]`, `[120px]`, `[90px]`, `[90px]`, `[120px]`, `[120px]` on its cells; it scrolls inside `overflow-x-auto` (line 58), so the page does not scroll, but a phone sees one and a half columns and no stacked card view.
5. **Collection table needs 640 px.** `src/components/collection/CollectionPageClient.tsx:288` sets `min-w-[40rem]` and lines 289 and 448 use `grid-cols-[1fr_120px_80px_80px_100px_40px]`; it scrolls in its box (line 287), with no stacked row below `sm`.
6. **Hover-only controls.** `src/components/card/CardSearchListItem.tsx:54` (the add icon on a search result) and `src/modules/meta-insights/ui/TournamentDeckRow.tsx:51` (the external-link icon) are `opacity-0 group-hover:opacity-100` with no `hover: none` or focus fallback, so a touch user never sees them.
7. **Close and row buttons under 24 px.** `p-1` around a 16 px icon gives about 24 px: `src/components/deck/ImportDialog.tsx:345`, `src/components/layout/KeyboardShortcutsModal.tsx:89`, `src/components/deck/SnapshotsPanel.tsx:389` and `:397`; `p-1.5` at `src/components/onboarding/OnboardingWizard.tsx:110` and `src/components/deck/ShoppingListModal.tsx:110`. WCAG 2.5.8 sets 24 px as the floor; this initiative aims at 44 px on touch.
8. **Dialogs sized in pixels and `vh`.** Dialogs use a fixed width with a `vw` cap (`ImportDialog.tsx:335` `w-[480px] max-w-[90vw]`, `BulkEditModal.tsx:212` `w-[580px] max-w-[95vw] max-h-[90vh]`, `ShoppingListModal.tsx:101`, `ProxyExportModal.tsx:227`, `OnboardingWizard.tsx:103`, `KeyboardShortcutsModal.tsx:77`). The width fits, but `max-h-[90vh]` centred with `-translate-y-1/2` can put the top or the action row under the on-screen keyboard; on a phone a dialog should be a full-height sheet.
9. **Three fixed columns for card images.** `src/components/card/CardGrid.tsx:74` is `grid-cols-3` at every width: about 105 px per card at 360 px, under the size at which a card name is readable.
10. **Toasts can touch the edges.** `src/components/ui/Toast.tsx:86` is `min-w-[240px] max-w-[360px]`, fixed bottom right with a 1 rem margin; at 360 px a 360 px toast is wider than the room left and is clipped on the left.
11. **No phone in the gates.** `playwright.config.ts:56` to `:91` defines `warmup`, `chromium`, `auth` and `authenticated`, all `devices["Desktop Chrome"]`; `lighthouserc.yml` uses `preset: desktop` (I-40, "Current state"). A page can scroll sideways at 360 px and every check stays green.
12. **Desktop-only skeleton grids.** `src/components/layout/RouteSkeleton.tsx:17` and `src/components/deck/DeckUnavailableState.tsx:34` are fine (one column below `lg`), but the skeleton's three-column shape at `lg` does not match the phone layout the page then shows, a layout shift I-04 cares about.

Not yet read line by line: the card page, search, stats, rules pages, precons, `/u/` profile tabs and the settings forms. Slice 1's captures list what breaks there before their slices are cut.

## Coordination with the Ledger redesign

**Updated 2026-12-22:** Ledger merged into `dev` as #2226 on 2026-12-22, after slices 1 to 5 and part of 6, and reached production the same night (#2228). Slice 7 no longer waits for it. The rest of this section records the plan as written on 2026-12-21.

A redesign branch, `feat/ledger-design`, is local, unmerged and owned by another session (status file: `~/mab-orchestration/ledger-design/RESUME.md`, updated 2026-12-21). It rebuilds the public deck page and the share page on `DeckShowcase.tsx` and `ReadOnlyDeckList.tsx` (removing `PublicDeckCards`, `DeckPreviewChrome` and `deck-preview`), restyles about 480 files, and already holds itself to "no horizontal scroll at 390 px". So:

- **The public deck page (`/deck/[id]`) and the share page (`/share/[token]`) wait for Ledger.** I-117 does not touch their components until Ledger merges; their slice (7) then checks the rebuilt pages against this contract and fixes only what remains.
- **Every other slice may start now,** but each one touching a file Ledger also edits (the header, the builder toolbar, dialogs) checks `git log origin/dev` and the Ledger status file first, keeps class changes small, and rebases onto Ledger if it merges first. If Ledger has not merged when a slice is ready, that slice lands first and Ledger rebases; neither waits for the other except slice 7.
- **The gate (slice 1) is independent of Ledger** and is what will prove Ledger's own 390 px claim at 360 px.

## Functional requirements

### 1. Breakpoints and width

1.1 The supported widths are 360 px (the smallest common Android width) to 1920 px. The checked widths are 360, 390, 430 (phones), 768 (tablet portrait), 1024 and 1440.
1.2 The breakpoints are Tailwind's defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280. No page adds a custom breakpoint without a written reason in its file.
1.3 At every checked width, no page scrolls horizontally: `document.documentElement.scrollWidth <= window.innerWidth`. Wide content (a table, a code block, a chart) scrolls inside its own container, which has a visible edge or fade.
1.4 No layout uses an inline `width` or a `w-[NNNpx]` without a `max-w-full` or a breakpoint prefix that removes it below `lg`. An inline width from a resize handle applies only at `lg` and up.
1.5 Full-height shells use the dynamic viewport (`h-dvh` / `min-h-dvh`) rather than `h-screen`, so a bar at the bottom edge stays above the browser chrome.
1.6 Text reflows at 320 CSS px with 400 % zoom on desktop (WCAG 1.4.10): no content or function is lost and only two-dimensional content (tables, the mana curve) may scroll in two directions.

### 2. Navigation

2.1 Below `lg` the header shows the logo, the menu toggle and at most two actions; every primary link is in the mobile menu.
2.2 The mobile menu traps focus while open, closes on Escape, on a link and on a tap outside, and returns focus to its toggle.
2.3 The header never wraps to two rows at 360 px in English, French or German (the longest of the ten locales).

### 3. The builder on a phone

3.1 Below `lg`, each of the three panels (search, deck, stats) takes the full width and the height between the toolbar and the tab bar; the tab bar is always visible and never under the browser chrome.
3.2 The toolbar at 360 px shows the deck name (truncated with its full name available) and at most three actions; the others move to one overflow menu.
3.3 Adding a card from search on a phone needs one tap on a visible control, and tells the player which zone received it.
3.4 At 768 px (tablet portrait) the builder shows two panels side by side (search and deck, or deck and stats, the player's choice kept), not one.

### 4. Tables and lists

4.1 Below `sm`, the My Decks table and the collection table show each row as a stacked card (name, then the two most used values, then actions); at `sm` and up they keep the table, scrolling in its box when wider.
4.2 A card-image grid has at least two and at most three columns at 360 px and never shows a card narrower than 140 px.

### 5. Dialogs

5.1 Below `sm` a dialog is a full-width sheet, from the bottom edge or full screen, sized with `dvh`, with its title and close control fixed at the top and its main action fixed at the bottom, above the on-screen keyboard.
5.2 At `sm` and up a dialog keeps its current width cap.

### 6. Touch

6.1 Every control has a hit area of at least 24 by 24 CSS px (WCAG 2.5.8, AA); on `(pointer: coarse)` the target is 44 by 44 px for primary controls and close buttons (WCAG 2.5.5, AAA, Apple's HIG).
6.2 No action is reachable by hover alone: a control hidden until hover is always shown under `@media (hover: none)` and on focus, as `CommandZoneRemoveButton` does.
6.3 Card previews that open on hover open on tap on a touch device, and close on a second tap or a tap outside.
6.4 On a touch screen, the text of a field is 16 px or more, so Safari on an iPhone does not enlarge the page when the field takes the focus; no page forbids a visitor to zoom _(done 2026-12-26: one rule for every field, checked on every page of the gate)_.

### 7. The gate

7.1 The Playwright phone projects (I-40 slice 4: WebKit as iPhone 15, Chromium as Pixel 7, plus a 360 × 800 Chromium project) run a `@phone` suite on every PR that visits every page in the page list and asserts 1.3, 2.1 and the absence of hover-only controls on the page's main actions.
7.2 The page list lives in one file under `e2e/` and grows with each slice; a slice is done when its pages are in the list and green.
7.3 Each slice's PR carries captures at 360, 390, 768 and 1440 px in both themes, before and after.

## Non-goals

- A native app, a store build or TestFlight (I-40 owns that decision; there is no native build today).
- A separate mobile site or an `m.` domain; one responsive site.
- Redesigning pages: I-117 changes layout, not the visual direction (I-13, Ledger).
- New phone-only features (swipe rows, camera scanning): I-37 and I-40.
- Supporting widths under 360 px beyond WCAG 1.4.10's 320 px reflow.
- Landscape phone layouts beyond "nothing is lost"; portrait is the target.

## Testing strategy

- **Gate (E2E, Docker-backed Playwright):** the `@phone` suite of 7.1 on every page in the list: no horizontal scroll (`scrollWidth <= innerWidth`), the header in one row, the mobile menu reachable and closable by keyboard, the builder's tab bar inside the visual viewport.
- **Component (Vitest, jsdom):** a builder test that the search panel has no inline width below `lg` (the `useResizePanel` width applies only when `matchMedia("(min-width: 1024px)")` matches); dialogs render as a sheet when `matchMedia("(max-width: 639px)")` matches; hover-only controls carry the `hover: none` class.
- **Lint guard:** a custom ESLint rule or a `pnpm arch`-style grep check that fails on `h-screen` in `src/app/**` and on `w-[NNNpx]` without `max-w-` in dialogs.
- **Visual regression:** the captures of 7.3; I-13's visual regression baseline adds the 360 px width.
- **Red first:** slice 1's first Red is the `@phone` test that `/fr` at 360 px has no horizontal scroll and the header fits one row, run before any fix; slice 3's first Red is the builder test that the search panel is full width at 390 px, which fails today on the inline `width: 300px`.

## Delivery slices

| #   | Slice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Depends on                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1   | The gate: I-40 slice 4's phone projects, a `@phone` suite with the no-horizontal-scroll check on the landing, sign-in and My Decks; the header and mobile menu fixed (2.1 to 2.3); captures of every page at 360 and 768 px recorded to cut the later slices _(done 2026-12-21, #2213: the four phone projects, the landing, sign-in and My Decks in the page list, 2.2's menu and 2.3's one-row landing bar; the captures are taken by each gate run and kept out of the repository; a German landing entry stays open)_                                                                                                                                                                                                                                                                                                          | I-40 slice 4 (built here)      |
| 2   | Shells and touch basics: `h-screen` to `h-dvh` everywhere, toasts inside 360 px, the hover-only controls (6.2) and the sub-24 px buttons (6.1) listed above _(done 2026-12-21, #2206; 6.1 then reached the playtest, 44 px on touch, #2252, "Select all" in the side zones, #2258, and the bulk move and delete buttons, #2268)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 1                              |
| 3   | The builder on a phone: full-width panels (fixes the inline width), the tab bar above the browser chrome, the toolbar's overflow menu (3.1 to 3.3) _(done 2026-12-21: 3.1 and 3.2, the full-width search panel and the "More actions" overflow, #2209, the shell already `h-dvh` from #2206; 3.3, the add names the zone that received the card and the + is 44 px on touch, #2217, and a refused add no longer claims one, #2218; card names in the phone list, #2257; no panel under the tab bar, #2258, #2265; a deck opened on a phone shows five or six cards where it showed two or none, #2291; "More actions" closes on a press outside it, #2300)_                                                                                                                                                                        | 1, 2                           |
| 4   | Dialogs as sheets below `sm` (5.1), starting with import, bulk edit, shopping list and proxy export _(done 2026-12-21, #2210; 5.1 then reached onboarding, keyboard shortcuts, the printing selector and printing deck usage, with named close buttons on the shopping list and proxy export, #2219, and the printing selector's body stacks on a phone, #2220; the folder, deck and comment questions, #2285)_                                                                                                                                                                                                                                                                                                                                                                                                                    | 1                              |
| 5   | My Decks and collection tables stacked below `sm` (4.1); card grids (4.2) _(done 2026-12-21, #2211; My Decks' sort and list view, hidden on a phone until then, #2247)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 1                              |
| 6   | Search, the card page, stats, rules, precons, `/u/` profiles and settings, each added to the page list and fixed as slice 1's captures show _(partly done 2026-12-21: stats, `/rules/game-changers`, precons and a seeded `/u/` profile, #2215, and the three settings pages and a seeded collection, with the collection fixed for WebKit at 768 px, #2216; 2026-12-25: the Comprehensive Rules, what changed in Commander and one announcement, in French, with the glossary in a test of its own, #2322; 2026-12-26: sign-up, install help, the API changelog, the not-found page, the offline page, "What I changed" of a precon, the public decks of a commander, saved decks and a deck completed from the collection; open: search and the card page, which have no route of their own, search living only in the builder)_ | 1                              |
| 7   | The public deck page and the share page, checked against this contract after Ledger merges _(done 2026-12-26: Ledger merged, #2226; the public deck page is in the page list in English and French, for a visitor and its owner, and its save, share and print row fits 360 px in French, #2236; both table views are in the list, #2231; the share page is in the list, 2026-12-26)_                                                                                                                                                                                                                                                                                                                                                                                                                                              | 1; `feat/ledger-design` merged |
| 8   | The builder at 768 px with two panels (3.4) _(done 2026-12-25, #2348)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 3                              |

Slices 1 to 5 and 7 are done and 6 waits on the decision below (2026-12-26). Slice 8 is done too (#2348). Requirement 6.1's 44 px and 16 px field text hold on every page of the gate since #2373; smaller on purpose or still open: the builder's tile buttons, the search filters and the tablet view buttons.

**Owner decision, open, slice 6:** search and the card page have no route of their own, so the gate has no page to check. Either the slice closes without them, or they get a route first.

Requirement 6.1 also reached, since slice 7 started:

- the public deck page's Edit, Copy link, Save deck and Report deck links, and the Follow button, 44 px on touch (#2272);
- the folder tabs of My Decks and the fields and buttons of their panel, 44 px on touch (#2273);
- the questions before a deletion or a new name (#2285), the collection's import, sort, filter and pages (#2288, #2290), and the figures of the Stats (#2289), 44 px on touch;
- the deck's warnings, commander, zone tabs and "Deck view" button on a phone, 44 px (#2291), and the cards' actions in the Stacks view (#2296);
- the view buttons of a public or shared deck (#2317), the controls of the collection's grid (#2320), the rows of quick add (#2321), and the search, tabs, list check and announcement links of the rules pages (#2322), 44 px on touch;
- the menu button of every page, sign-in and sign-up, the share page and its categories (also on the public deck and precon pages), the votes and filter of a commander's public decks, the comparison of two decks and its copy buttons, saved decks and their folders, the completion page and the not-found pages, 44 px on touch (2026-12-26);
- the theme buttons and the home link of every page, every shared button, My Decks, the stats, the collection, the landing page, the settings and the game changers search, 44 px on touch; the gate now checks the size of every control on every page of its list, header and open menu included, at 360 and 768 px (2026-12-26).

Open under 6.1: the buttons on a grid tile of the builder are 32 px on a touch screen (#2291).

## Decisions

On 2026-12-21 the owner delegated the open questions below to the coordinator ("je te trust sur tout"), which took the recommended answer for questions 2 to 6:

- **Builder on a phone:** full editing, with heavy tools behind the overflow menu (slice 3).
- **Touch targets:** 44 px for primary controls on a coarse pointer, the 24 px AA floor elsewhere.
- **Tablet:** tabs first; slice 8 later.
- **Ledger:** only the deck and share pages (slice 7) wait for it; Ledger rebases on the other slices.
- **The gate:** blocking for the pages in its list from day one; a page joins the list once it passes.

Question 1 stays open until the owner names the page and the phone.

## Open questions

1. **Which pages and which phone did you see?** The audit found the builder, the tables and the dialogs; if the page that prompted "le site n'est pas responsive" is another one, it goes first after slice 1. Recommended: send a screenshot or the URL and the phone.
2. **The builder on a phone: edit, or read and add?** Full editing (3.1 to 3.3) or a lighter phone mode that lists the deck and adds cards, with heavy tools (bulk edit, snapshots, proxies) on desktop only? Recommended: full editing, with heavy tools behind the overflow menu.
3. **Touch target size.** 44 px on touch for every control (AAA, Apple), or 44 px for primary controls and the 24 px AA floor elsewhere? Recommended: the latter, to keep dense deck lists dense.
4. **Tablet layout.** Is two builder panels at 768 px (slice 8) worth it now, or is one panel with tabs enough on a tablet? Recommended: tabs first, slice 8 later.
5. **Ledger.** Should responsive fixes to shared files (header, builder toolbar, dialogs) wait for Ledger to merge, to avoid a second restyle of the same lines? Recommended: no wait except for the deck and share pages; Ledger rebases.
6. **The gate as blocking.** May the `@phone` suite block a PR from day one, or run advisory for a week while slices 2 to 6 land? Recommended: blocking for the pages in its list, which only grows when a page passes.

## Sources

Read on 2026-12-21 unless stated otherwise.

1. W3C, WCAG 2.2, Success Criterion 1.4.10 Reflow (content at 320 CSS px without two-dimensional scrolling). <https://www.w3.org/WAI/WCAG22/Understanding/reflow.html>
2. W3C, WCAG 2.2, Success Criterion 2.5.8 Target Size (Minimum), 24 by 24 CSS px, AA. <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>
3. W3C, WCAG 2.2, Success Criterion 2.5.5 Target Size (Enhanced), 44 by 44 CSS px, AAA. <https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html>
4. Apple, Human Interface Guidelines, Accessibility: 44 by 44 pt minimum hit target. <https://developer.apple.com/design/human-interface-guidelines/accessibility>
5. MDN, viewport-percentage lengths: `dvh`, `svh`, `lvh` and why `100vh` is the largest viewport on mobile. <https://developer.mozilla.org/en-US/docs/Web/CSS/length#viewport-percentage_lengths>
6. Next.js, `generateViewport` / `viewport` export and its default `width=device-width, initial-scale=1`. <https://nextjs.org/docs/app/api-reference/functions/generate-viewport>
7. Tailwind CSS, responsive design and default breakpoints. <https://tailwindcss.com/docs/responsive-design>
8. Playwright, emulation and device descriptors (`devices["iPhone 15"]`, `devices["Pixel 7"]`). <https://playwright.dev/docs/emulation>
