# MagicAIBuilder — Progress Tracker

## Overview

| Field         | Value                                  |
| ------------- | -------------------------------------- |
| Current Phase | Phase 15 — Internationalization (i18n) |
| Last Updated  | 2026-12-28                             |
| Status        | 🚀 Active Development                  |
| Main Branch   | `main`                                 |

## Recorded metrics (updated where verified)

| Metric              | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit tests          | 17,043 passing, 0 failing and 42 skipped across 1,312 files (1,307 passed, 5 skipped), read in the log of the required check of #2335 on 2026-12-25 — see the note below                                                                                                                                                                                                                                                                                                                                                                                                 |
| E2E tests           | 399 passed in GitHub's nightly "Playwright in Docker" run of 2026-12-25 (10:43 UTC) on `dev` at `b951add65` (#2324), none failed; 360 passed the day before at `5cd46e372` (#2313). 86 spec files under `e2e/` at `c9579e24d` (`git ls-tree -r --name-only`), against 76 at `d96264db2`. The number of tests per project was not listed again: on 2026-12-20 it was 135 in `chromium` and 33 in `authenticated`, 47 files                                                                                                                                                |
| Coverage            | **97.34% statements**, 94.55% branches, 97.47% functions, 97.34% lines (v8), read in the log of the required check of #2335 on 2026-12-25, the run of the unit-test row                                                                                                                                                                                                                                                                                                                                                                                                  |
| SonarCloud          | Quality Gate **failed**: 5 bugs, 2 vulnerabilities, 0 security hotspots, 27 code smells, 171 minutes of debt and 97.6% coverage, read from the SonarCloud API without a token on 2026-12-25, for the analysis of `c9579e24d` (#2326), 13:32 UTC, filed under `main`. The failing conditions are the reliability and security ratings of new code. The bugs are five CSS findings in `src/styles/globals.css` (S8767, S8776); the vulnerabilities are two rules on the dummy hash of `src/lib/auth/password-hash.ts`. See [Sonar status](../engineering/sonar-status.md). |
| Source files        | 1,786 (`.ts`/`.tsx` under `src/`, excluding tests), on 2026-12-25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Components          | 604 — every `.tsx` under `src/` excluding tests, pages included (the label undercounts what it measures; `src/components` alone is 513), on 2026-12-25                                                                                                                                                                                                                                                                                                                                                                                                                   |
| API routes          | 76, on 2026-12-25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Prisma models       | 30, on 2026-12-25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Prisma migrations   | 44, on 2026-12-25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Hooks               | 78, on 2026-12-25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Locales served      | 2 (`en`, `fr`) + 8 dormant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Production database | Neon (Vercel Marketplace)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| CI workflows        | 6 — CI, SonarCloud and Lighthouse on PRs into `staging`, `dev`, `main`; E2E on PRs into `staging` and `main` and nightly on `dev` (#1372); Mutation on Sundays on `dev`, advisory (#2323; nightly until that file reaches `main`), and on PRs that touch a `domain/` folder (#1466); Rules freshness weekly, Mondays at 06:23 UTC, and on demand (#2167)                                                                                                                                                                                                                 |

> The earlier metrics table in this file was years out of date (it read "~38 components" and "111 tests"). Regenerate these figures rather than editing them by hand.

> **How the structural rows were counted.** Recounted on 2026-12-25 against `origin/dev` at `c9579e24d` (#2326), with `git ls-tree -r --name-only c9579e24d` and the definitions at the end of this note; the same commands reproduce the figures at `d96264db2`. From there, source files rose from 1,691 to 1,786, components from 562 to 604 (472 to 513 in `src/components`) and hooks from 72 to 78; API routes stay at 76, Prisma models at 30 and migrations at 44. The files added in `src/hooks` are `signed-out-toast.ts`, `useDeckSort.ts`, `useLibraryFilters.ts`, `usePrintingSets.ts`, `useQuickOpenDecks.ts`, `useShownReaderView.ts` and `useStoredFormatName.ts`, of which the first is not a hook. The previous count: recounted on 2026-12-23 against `origin/dev` at `d96264db2` (#2304), without #2305 and the two merges after it, with the commands described below, which reproduce the previous figures at `d5fe90dd`. From there, source files rose from 1,320 to 1,691, components from 414 to 562 (330 to 472 in `src/components`), API routes from 75 to 76 and hooks from 48 to 72; Prisma models stay at 30 and migrations at 44. The other rows were not measured again. The previous count: recounted on 2026-12-20 against `origin/dev` at `d5fe90dd` (#2173), the tip after the merges from #2064 to #2173, with `git ls-tree -r --name-only`; the same commands reproduce the previous figures at `e2a41829` (#2062). Source files rose from 1,215 to 1,320 (105 added, none deleted) and components from 369 to 414 (298 to 330 in `src/components`). The 45 new components are the bracket audit's `BracketAuditDialog.tsx`, `BracketAuditDialogSlot.tsx` and `BracketAuditRulesChange.tsx`, `BracketBadgeHeader.tsx` and `BracketTermBars.tsx`; the on-demand slots `ExportModalSlot.tsx`, `ManaBaseCheckPanelSlot.tsx`, `DeckWizardSlot.tsx` and `OnboardingWizardSlot.tsx` with `OnDemandDialog.tsx` and `OnDemandFailure.tsx` (#2064, #2099); the Mana base check's `ManaBaseSourceTargets.tsx`, `ManaBaseDemandTable.tsx`, `ManaBaseNotPlacedList.tsx`, `ManaBaseLandSourcesNow.tsx` and `ManaBasePartialSources.tsx`; the export dialog's `ExportOptionBox.tsx`, `ExportTargetOptions.tsx`, `ExportCockatriceOptions.tsx` and `ExportTableTextOptions.tsx`; `SuggestionIgnoreButton.tsx` (#2068); `CollectionStats.tsx`; `OwnedCommanderPicker.tsx` and `CommanderOnlyDeckButton.tsx` (#2106, #2107); `CommanderRulesNotice.tsx`, `OutdatedTargetNotice.tsx` and, in `src/app/[locale]/rules/changes`, the list and dated pages and `YourDecks.tsx`; the rules-reference module's `AnnouncementChanges.tsx`, `CommanderAnnouncementView.tsx`, `CommanderChangesView.tsx`, `CommanderListCheck.tsx`, `DecksToReviewView.tsx`, `GameChangerGroups.tsx`, `RulesChapterArticle.tsx`, `RulesSearchResults.tsx` and `StandingLines.tsx`; the completion page `decks/[deckId]/complete/page.tsx` with `DeckCompletion.tsx`, `DeckCompletionLandSlots.tsx` and `DeckCompletionLine.tsx`; and the deck comparison's `ComparisonCardSections.tsx`, `ComparisonColorFilter.tsx` and `ComparisonCopyButton.tsx`. API routes rose from 72 to 75: `GET /api/decks/[id]/completion` (#2121), `GET /api/decks/rules-changes` (#2116) and `GET /api/rules/commander` (#2122). Hooks rose from 47 to 48: `useOnDemandPart.ts` (#2064). The other 56 added files are modules and test support, 7 of them under a `testing/` or `fixtures/` folder (the Forge and table text fixtures among them). Prisma models stay at 30 and migrations at 44: no migration merged from #2064 to #2173 (`git log e2a41829..origin/dev -- prisma/migrations` is empty). CI workflows rose from 5 to 6 with `.github/workflows/rules-freshness.yml` (#2167). Source files are `.ts`/`.tsx` under `src/` excluding `*.test.*` and `*.spec.*`; components are the `.tsx` subset; API routes are `route.ts` files under `src/app/api`; models are `model` blocks in `prisma/schema.prisma`; migrations are `prisma/migrations` directories holding a `migration.sql`; hooks are `use*` files in `src/hooks`. Before 2026-11-09 these rows had not been recounted since 2026-08-23.
>
> **Unit tests and coverage.** On 2026-12-25 both figures come from GitHub's run for #2335, "Test with coverage", and were not measured for this entry. The five skipped files are the Prisma contract tests: the four named below and #2288's `prisma-import-store.prisma.test.ts`. What follows describes the figures of 2026-12-21, taken from the merge queue's log. Before pushing #2187, the queue's gate ran one full `TZ=UTC pnpm test -- --maxWorkers=2` on its tip, checked on top of #2186 before #2186 merged as `72f402a6`: 1,003 files passed and 4 skipped, and 12,474 tests passed and 31 skipped. #2187 merged with no other commit between, so the count covers every merge from #2174 to #2187. The four skipped files are the Prisma contract tests, which run only with their database URL: `deck-repository.prisma.test.ts`, #1645's `public-fork-store.prisma.test.ts`, #2032's `prisma-commitment-rows.prisma.test.ts` and #2180's `username-filter.prisma.test.ts`. From 12,332 at `d5fe90dd` (#2173), the suite grew by 142 passing tests and 8 test files. The coverage row was not measured again for this entry: it is still the figure of `7ef9a73c`. Measured then, `vitest.config.ts` had not changed since `1cdd6689`, so it is comparable with the 94.81% measured at `24919413`, the 94.78%, 94.63%, 94.51%, 94.28% and 94.30% before that and the 91.69% of 2026-11-12; the 50.52% and 83.09% before them used other denominators.

### Latest delivery

- 2026-12-29, #2473 to #2481, on `dev`:
  - #2481: the euro price saved with each deck card (I-96 slice 4), with the migration `add_deck_card_price_eur`, to apply before the code. The builder is at 453 kB.
  - #2473: 35 hover titles become words, names or nothing (I-64 slice 11, second part); 53 are left.
  - #2476: the search row of each public deck (I-75 slice 1), with the migration `add_public_deck_search`, to apply before the code. The search route waits for D-84.
  - #2478: three more parts out of the builder's first load (I-71 slice 7), 456 kB to 448 kB. No browser spec opens the meta panel.
  - #2474 and #2479: dependencies; with Radix the builder is at 452 kB, for a budget of 457.7 kB.
- 2026-12-29, #2466 to #2471, on `dev`:
  - #2467: "Fill from my decks" on the wanted list (I-56 slice 2), with the migration `add_wanted_item_source`. Borrowed flags wait for I-51.
  - #2468: deck projects (I-113 slice 2), with the migration `add_deck_project`.
  - #2470: the gift link (I-56 slice 3), with the migration `add_wishlist_settings`. Not built: the filter by type and price band, and a QR code.
  - #2471: the checklist of a deck project (I-113 slice 3), without a migration.
  - #2466 and #2469: tests only, the wanted list in the phone gate and an unsteady two-step test.
- 2026-12-29, #2460, #2463 and #2464, on `dev`, without a migration:
  - #2460: paste and text export of the wanted list (I-56 slice 1, second part). Slice 1 is done but its sealed items, which are slices 11 and 12.
  - #2464: the copied collection can be pasted back, foil included.
  - #2463: a wait of none in the shared request limits, and two unsteady tests.
- 2026-12-28, #2456 to #2458, on `dev`, with one more migration that production does not have (`add_wanted_item`; until it is applied, the wanted list says it is not open yet):
  - #2458: a private list of wanted cards (I-56 slice 1, first part).
  - #2456: the swap kit, swap sheets and switch lists (I-55 slice 12).
  - #2457: refused AI suggestions shown with their rule (I-02 slice 4).
- 2026-12-28, #2450 and #2452 to #2454, on `dev`, with one more migration that production does not have (`add_deck_build_visibility`; until it is applied, no build can be shown):
  - #2452 and #2454: a build from another deck, similar decks, and builds shown on public and share pages (I-55 slices 8 and 11).
  - #2453: the AI's cards priced in the printing the player gets, against their limit (I-57 slice 7).
  - #2450: the meta panel's hover titles said in words (I-64 slice 11, first part).
- 2026-12-28, #2438 and #2447 to #2449, on `dev`, with two more migrations that production does not have; production also needs the key `TWO_STEP_KEY` before it can offer two-step sign-in:
  - #2449: two-step sign-in with an app and recovery codes (I-61 slice 9).
  - #2447 and #2448: copies counted over the builds of a deck, a build playtested (I-55 slices 9 and 10).
  - #2438: the weekly mutation run scores each context in its own job, and turns red without a score.
- 2026-12-28, #2439 to #2445, on `dev`, with three more migrations that production does not have, one of which erases stored Google tokens:
  - #2439 and #2443: a build's held changes reviewed, changes promoted, a build made the main one (I-55 slices 6 and 7).
  - #2442: Google linked from the settings (I-61 slice 10).
  - #2441 and #2444: help from empty areas, beside the problem report and in card search (I-64 slices 8 to 10).
  - #2445: hidden help panels kept on the account.
- 2026-12-28, #2431 to #2437, on `dev`, with two more migrations that production does not have:
  - #2434 and #2437: two lists of a deck compared, and the figures of each build (I-55 slices 4 and 5).
  - #2431: a deck's own printing rule (I-57 slice 10).
  - #2436: passkeys (I-61 slice 8).
  - #2432 and #2435: the help search, and an info button beside the statistics (I-64 slices 7 and 4).
  - #2433: the open SonarCloud findings.
- 2026-12-27, #2417 to #2429, on `dev`, with three more migrations that production does not have:
  - #2417, #2421 and #2428: a deck keeps several builds, created, opened and edited beside the main one (I-55 slices 2 and 3).
  - #2418, #2420, #2422 and #2426: the printing rule everywhere, at a copy, in the selector, and pinned printings (I-57 slices 5, 6, 8, 11 and 12).
  - #2419 and #2425: changing a password, and refusing a leaked one (I-61 slices 6 and 7).
  - #2423: the releases that are new since the last visit (I-52 slice 7).
  - #2424 and #2429: the help centre and its first ten articles (I-64 slices 1, 3 and 5).
  - #2427: the OpenSSF Scorecard and stricter workflows.
- 2026-12-27, #2402 to #2413, on `dev`, with six more migrations that production does not have:
  - #2402, #2404 and #2413: the player's printing rule, saved, followed and applied to a deck (I-57 slices 3, 4 and 9, 5 partly).
  - #2403 and #2406: a completion applied and taken back in one press, and an owned card in place of a missing one (I-58, I-76).
  - #2405 and #2410: sessions, a recent proof and Settings → Security (I-61 slices 2 to 4).
  - #2407 and #2412: a deck's theme is kept (I-102), and a player follows their reports (I-52).
  - #2408, #2409 and #2411: a preview over a dialog, source maps for Sentry, and one browser test.
- 2026-12-26 and 27, night, #2387 to #2400, on `dev`, with five migrations that production does not have:
  - #2389, #2391, #2397 and #2398: reports of problems and of content, and the moderators' decisions (I-52, I-38).
  - #2393 and #2395: shared rate limits and Argon2id (I-05, I-61).
  - #2394 and #2399: primer videos, and a deck's image on other sites (I-36).
  - #2400: why a deck row holds its printing (I-57).
  - #2388, #2390, #2392 and #2396: CI, audits and tests.
- 2026-12-26: release 0.3.0, #2343 to #2384, no migration; #2385 (test only) is on `dev`.
- 2026-12-26, evening, #2378 to #2385:
  - #2384: a card is found by its French name (I-11); #2382: the methods page (I-34 slice 3).
  - #2380: the last defects of a first visit.
  - #2378 and #2383: the required check and the browser suite run in parallel.
- 2026-12-26, #2356 to #2377:
  - #2360 and #2367: "Why?" beside a warning (I-27 slices 1 to 5).
  - #2361 and #2372: a bought precon joins the collection, and a precon's link has an image (I-17).
  - #2356: saving pauses while the site is down (I-71 slice 11, partly).
  - #2365: account deletion (I-38 slices 3 and 5); #2366: the deck embed (I-36 slice 3, partly).
  - #2368 and #2375: "What's new" (I-52 slice 6) and the glossary (I-64 slice 2, partly).
  - #2357, #2369 and #2373: the phone's one toolbar, every page in the phone gate, thumb-sized controls (I-37 slice 7, I-117).
  - #2359, #2363 and #2371: the last statuses by icon and words (I-49 slices 7 and 10).
  - #2374, #2376 and #2377: the landing's starts and the defects of a first visit (I-39 slice 7).
- 2026-12-25 and 2026-12-26, #2343 to #2355, on `dev` only:
  - #2354: a sample deck opens in one press, without an account (I-39 slices 7 and 8).
  - #2352, #2355 and #2343: five official precons, a page for each, and one line side by side (I-67 slice 13 in part, I-17 slice 2, I-106 slice 2).
  - #2350 and #2348: the card panel, and two panels on a tablet (I-37 slice 4, I-117 slice 8).
  - #2344, #2345 and #2351: statuses by icon and words (I-49 slices 4 to 6).
  - #2349 and #2353: a lighter first load on every page, and the first images early (I-71 slice 7).
  - #2346 and #2347: a 404 for an unknown file, and SonarCloud findings.
- 2026-12-25: release 0.2.0 on `main` (#2342, then #2339), no migration.
- 2026-12-25, #2327 to #2336, on `dev` only:
  - #2329: one deck saved on a device and read with no connection (I-19 slices 2 to 6).
  - #2327: dollars and euros on quick add and on the deck total (I-96 slices 2 and 3).
  - #2331: on-theme alternatives for an off-theme card (I-102 slice 4).
  - #2336: quick add runs the builder's commands (I-37 slices 22 and 23).
  - #2328 and #2335: the first images load with the page, and the animation library after it (I-71 slice 7).
  - #2330, #2332, #2333 and #2334: unstable tests, SonarCloud findings and known defects, among them a guest deck emptied by Ctrl/Cmd+S.
- 2026-12-25, up to #2326, on `dev` only:
  - #2321: quick add opens another deck by its name (I-37 slice 23, partly).
  - #2322: the rules pages fit a thumb and join the phone gate (I-117 slice 6, partly).
  - #2324: the keep rule is chosen, and a deck is compared with a saved version (I-21 slices 4 and 5).
  - #2325: the Game Changers page arrives with its cards in the HTML.
  - #2326: Zod leaves the builder's first load, now 516.5 kB of a budget lowered to 522.5 (I-71 slice 7).
  - #2323: the full suites run on GitHub, and only the touched tests before a push (ADR 0011).
  - #2303: a `verify` skill, and the security, product and design principles written down.
- 2026-12-24: eight merges on `dev`, after #2311 had promoted #2294 to #2309 to `staging`. #2316 adds the Duel Commander format (I-42 slice 3) and #2319 makes two-player playtests follow their rules and offers the format on import (I-42 slice 7; slice 5, partly); #2315 simulates opening hands from a seed (I-21 slices 2 and 3); #2314 shows the deck as a table (I-37 slice 8) and #2317 shows someone else's deck as stacks and text (I-37 slice 19); #2318 undoes a change of copies, counts only the saved cards of an import and leads an ended session to sign-in (I-01, I-06, I-10); #2320 filters the collection by set (I-06); #2313 shows the owned share of a completion (I-76 requirement 7.4). Each passed a full unit suite (15,999 to 16,447 tests). No migration on either day.
- 2026-12-23, day and evening, what merged after the release to `main` was cut; #2294 to #2309 are on `staging` since #2311 (01:36 UTC on 2026-12-24), #2310 on `dev` only:
  - #2294 and #2304: companions, exports, brackets, Game Changer marks and link previews follow the deck's format, and a constructed deck's Arena file keeps its sideboard (I-50 requirement 3.5).
  - #2296 and #2298: the deck in stacks, and as text to copy and print (I-37 slice 5; slice 8, partly).
  - #2297: a misspelt line of a pasted list offers the card it means (I-10).
  - #2300 and #2302: the builder read aloud (I-04, partly) and the screen reader list (I-24 slice 3, partly). No person who uses a screen reader has tried either.
  - #2301: Bulk Edit applies the printing a line names (I-37 slice 16, partly).
  - #2305: the first deck's checklist (I-39 slice 9, partly).
  - #2306: My Decks filters by commander and by last edit (I-01, partly).
  - #2308: "Find a card" covers the Sideboard and Considering (I-37 slice 6, partly).
  - #2310: two rows of cards under the bars on a computer (I-37). Its browser specs: 98 of the 99 that ran passed, the failure being the one #2309 repairs; the last 14 did not run.
  - #2307 and #2309: Stryker runs again, and the cases its run of the night found missing.
  - #2295 and #2299: repairs to five browser tests, and nine SonarCloud findings.
- 2026-12-23, day: sixteen merges, in production since that evening. #2288 imports a collection file with a preview, all or nothing (I-26, provenance left out), and #2290 sorts, filters and pages the collection (I-06); #2274 and #2287 complete the main deck's selection (I-37 slice 9), #2289 shows the cards of a pressed figure (I-37 slice 6, partly) and #2291 shows the deck's cards on opening it on a phone (I-117, I-37 slice 7, partly); #2280 saves a playtest and #2292 undoes and redoes card moves only (I-07); #2279 reads lists copied from other sites and words import failures (I-10, I-62 slice 1, partly); #2281 asks no commander of a constructed deck; #2282 lets Undo go back past a removal (I-01); #2283 makes every Copy button answer and #2285 replaces the browser's own dialogs; #2277 and #2284 steady the unit suite; #2286 parks the play features as I-118. #2275 (#2263 to #2273) and #2293 (#2274 to #2292) went to `staging`, and #2243 released #2223 to #2292 to `main` at 21:44 UTC: 60 commits, tree `4107cc88` equal to `staging`'s, no migration, Vercel deployment successful, main pages answering. Each merge of the day passed the merge queue's full unit suite (14,621 to 15,860 tests at the rebase tips, #2277 to #2305). Whole browser suite: 335 passed on #2292's tree; 348 passed and 4 failed on #2298's, repaired in #2299; 357 passed and 2 failed on `dev` plus #2308, repaired in #2309. Mutation testing: the scores are in the [changelog](changelog.md).
- 2026-12-23, end of the night, one line per merge:
  - #2272: the public deck page credits only an original the reader can open and shows the companion; a player's own profile no longer asks them to sign in (I-36 requirement 6.3, partly).
  - #2271: an undone removal keeps the card's note after a reload, and a card saved without a picture can come back (I-01).
  - #2273: every folder change in My Decks answers, whatever the network does (I-01).
  - #2276: three more dialogs of the builder load on demand, and its budget goes down to 545,600 bytes (I-71 slice 7).
- 2026-12-22, evening, and 2026-12-23, night: fourteen merges on `dev`. #2265 finds a card inside the open deck (I-37 slice 6, partly) and #2268 selects several cards of the main deck, with one undo per bulk action (I-37 slice 9, partly); #2256 plays a saved version, #2266 adds the keep drill and #2269 folds the result form on a phone and names what an undo took back (I-07); #2257 shows the card names in the phone list and #2258 frees its last row and offers every deck in "Add to another deck" (I-117); #2267 words the deck's warnings in French (I-04 AC-04-07, I-11) and #2270 corrects the ten companion rules; #2263 gives the shared deck the builder's numbers (B2-41); #2259 makes copying a deck always answer (I-08) and #2261 does so for a collection change that is not saved (I-06); #2260 adds the skip link, the main regions and reduced motion (I-24 bundle 6, partly, I-49 requirement 6.1); #2264 clears four Sonar issues. #2262 promoted #2244 to #2261 to `staging`, and #2275 the rest, up to #2273, on the morning of 2026-12-23. Each passed the merge queue's full unit suite (14,048 to 14,524 tests at the rebase tips). No migration. The metrics above were not recounted for this entry.
- 2026-12-22, day: eleven features and one CI fix on `dev`. #2239 replaces the onboarding modal with a start panel in the empty builder (I-39 slice 5); #2253 remembers the view, the card size and each deck's folded groups, and groups the grid (I-37 slice 2); #2247 and #2251 let My Decks filter by colour identity and bracket, sort on a phone and read every deck, not the 20 latest (I-01); #2248 and #2252 add the library search, the actions on several permanents and thumb-sized controls to the playtest (I-07); #2254 makes the deck charts readable without colour, as a table and in larger text (I-49 slices 8 and 9); #2249 steps through the table view card by card (I-93); #2250 shows what changed since the last playtest (I-82); #2246 keeps the printing named by foil lines, CSV rows and deck URLs (I-62 slice 1, partly, I-57 slice 6, partly); #2244 prints the target bracket and the fork's original on the deck image (I-36 requirement 3.1); #2245 gives CI's main job 30 minutes. #2241 and #2242 promoted #2223 to #2239 to `staging`; the rest is on `dev` only. Each passed the merge queue's full unit suite (13,622 to 14,028 tests at the rebase tips). No migration. The metrics above were not recounted for this entry.
- 2026-12-22: the Ledger redesign in production, and a night of merges. #2226 restyles the whole app and reached `main` the same night (#2227, #2228), after #2222 and #2177 had released #2167 to #2221; 24 migrations production lacked were applied on 2026-12-21, so its schema is up to date at 44. On `dev` since: #2231 adds the table view of a public or shared deck (I-50 slice 9) and #2235 the export by any visitor (I-50 slice 8, requirement 5.2); #2232 imports the printing a line names (I-62 slice 1, partly); #2233 shows the server's legality verdict in the builder (I-42 slice 2); #2234 adds every copy an import asks for to a row already held; #2236 names each Game Changer's category in the bracket audit (I-48 slice 14), limits community writes per account (I-38 requirement 5.3) and fits the public deck's actions on a phone in French. #2237 gives each slot of a completion its alternatives, a skip and "Fill this role" (I-76 slice 8, partly). #2223, #2225 and #2229 update dependencies. Each feature and fix passed the merge queue's full unit suite (13,277 to 13,605 tests at the rebase tips). No migration merged. The metrics above were not recounted for this entry.
- 2026-12-21, late night: the phone gate and the phone layout. #2213 adds a blocking `@phone` Playwright gate in mobile Chromium and WebKit and fixes the header's phone menu and the landing bar (I-117 slice 1, I-40 slice 4's phone projects); #2215 and #2216 add stats, Game Changers, precons, a public profile, settings and the collection to it (I-117 slice 6, partly); #2217 names the zone a search add went to, with a 44 px + on touch (I-117 3.3), and #2218 stops a refused add from claiming one; #2219 and #2220 turn the remaining dialogs into phone sheets and stack the printing selector (I-117 5.1). Each passed the merge queue's full unit suite (13,083 to 13,113 tests at the rebase tips). No migration. The metrics above were not recounted for this entry.
- 2026-12-21, night: Discord embed and the phone layout. #2203 and #2204 serve a public deck's Discord component embed in the page's language (I-46 requirement 2.8); #2208 counts a public deck's main deck and command zone only; #2212 words its bracket "Target bracket N"; #2205 and #2207 add I-117 Responsive layout and its decisions; #2206, #2209, #2210 and #2211 deliver its slices 2, 4 and 5 and requirements 3.1 and 3.2; #2202 names an owned card's badge for a screen reader (I-04). Each passed the merge queue's full unit suite (13,028 to 13,080 tests at the rebase tips). No migration. The metrics above were not recounted for this entry.
- 2026-12-21: The Mana base check, the completion, Tabletop Simulator, stats and chat previews. #2188 lets the Mana base check skip a driver not needed on curve (I-58 requirement 3.3); #2190, #2191, #2193 and #2194 give the completion its average mana value and Game Changers before and after, the basics by source target, an add-everything button after a snapshot, and the cards a rule kept out (I-76 requirements 7.4, 6.2, 8.1 and 4.6); #2197 exports to Tabletop Simulator (I-50 slice 7); #2195 lets the stats page count all decks (I-60 requirement 3.1); #2199 names a deck's commanders, card count and declared bracket in its chat preview (I-46 requirement 2.3); #2198 gives a profile one canonical whatever the letter case; #2192 guards against Scryfall's retired image sizes (I-05); #2196 clears the four SonarCloud findings on `main`. The metrics above were not recounted for this entry.
- 2026-12-20, evening: Saved cards, link addresses, sign-in and the builder's weight. #2176 keeps a saved double-faced card's back and gives a one-sided card none; #2183 saves the Game Changer and banned marks on every way into a deck and restores them on read (I-48 requirement 2.2); #2184 makes a card package add whole cards; #2185 lists each two-card combo as its pair (I-77 requirements 2.1 and 5.1); #2179 names the address that answers in canonicals and previews instead of the unregistered `magicaibuilder.com`; #2180 stops `_` in a username from matching any character; #2181 adds oEmbed (I-46 requirement 2.7); #2186 and #2187 make sign-in do the same work for an unknown address and limit it per IP (I-61 requirements 8.6 and 8.2); #2182 loads the playtest on demand, taking the builder's first load from 575.7 to 552.5 kB (I-71 slice 7); #2174 steadies the community E2E specs. Each passed its unit suite (12,332 to 12,474 tests). No migration. `staging` holds #2173 and before; #2174 to #2187 wait for the next promotion.
- 2026-12-18 to 2026-12-20: The Mana base check, the completion, the comparison and the chat previews. #2153 and #2158 make the check count a one-mana driver's untapped lands and Karsten's partial sources (I-58 requirements 3.6 and 3.5), #2170 names the lands that cannot be the first land (3.8) and #2171 reads mana of "any one color"; #2156 and #2160 rank a completion by colour demand and show Karsten's land count for the projected deck (I-76); #2157 adds a page per Commander announcement (I-48 requirement 5.1); #2159 opens the share sheet on a phone (I-50 requirement 5.4); #2161 and #2163 copy each comparison section as text and filter it by colour (I-08); #2172 gives a deck, profile or commander link a title, description and site cut to fit (I-46); #2173 stores a split, flip or adventurer card's text; #2167 adds a weekly check for a new rules edition (I-47 requirement 3.6) and #2168 brings the bracket guide up to Wizards' text of 2026-12-14. Each passed its unit suite (12,183 to 12,332 tests). No migration. `staging` was released to `main` in three parts the same day (#2155, #2165 and #2166, 215 commits, the owner's go-ahead given on 2026-12-20), so `main` holds #1912 to #2163; `dev` holds #2167 to #2173 beyond `main`, and `staging` holds them all, #2169 and #2175 having promoted #2167 and #2168 and #2170 to #2173.
- 2026-12-14 to 2026-12-17: Commander rules changes, completion from the collection and the new brackets. #2109, #2110, #2111, #2114, #2116, #2118 and #2122 add a "what changed in Commander" page, today's status on saved decks, a "Your decks" section, a deck list notice and a bracket before and after (I-48), #2130 and #2131 enter the lists of 2026-12-14 and the Game Changers page's five categories, #2137 the brackets of 2026-12-14 with a notice for a target set before them, #2151 groups the Game Changers tab by category; #2108, #2119, #2120, #2121, #2123, #2129, #2140 propose cards to complete a deck from the collection (I-76), #2106 and #2107 start the wizard from an owned commander or the commander alone (I-54), #2139, #2142 and #2149 count each colour's land sources and replace Mana Alignment's advice (I-58), #2141 and #2144 serve the Comprehensive Rules of 2026-11-06 with an address per rule (I-47), #2112, #2133 and #2143 bound collection writes (I-05 M3), #2147 adds deck JSON-LD (I-92) and #2150 deletes the edge allowlist (I-05 L2); #2134 and #2135 move two Dependabot groups. Each passed its unit suite (11,780 to 12,174 tests) and the Docker E2E gate on push. No migration. The builder's first-load budget was raised to 575,800 bytes on 2026-12-17 on the owner's order to merge the open pull requests.
- 2026-12-09 to 2026-12-13: Exports, accessibility and bundle weight. #2085 and #2086 export a table text for TableCommander, #2088 writes Magic Online catalogue ids, #2090 says "Not yet tested" on each play-online row (I-50), #2089 makes Lighthouse judge each URL by its median run (I-71 slice 6), #2099 loads the tutorial and the AI deck wizard on demand and brings three routes back under budget (I-71 slice 7), #2087, #2091 and #2092 count every changeling and Mistform Ultimus under Seluma and Valko (I-03, I-102), #2093 and #2094 name the Game Changers page's addresses and list it in the sitemap (I-34), #2095, #2096 and #2100 stop showing $0.00 for an unknown total (I-06, I-08), #2104 gives link previews a PNG image (I-46) and #2101 clears the SonarCloud findings left on `dev`; #2084 and #2080 move two Dependabot groups. Each passed its unit suite (11,661 to 11,767 tests) and the Docker E2E gate on push. No migration.
- 2026-12-06 to 2026-12-08: Accessibility, the Forge export and the bracket badge. #2064 loads the bracket audit, the export dialog and the Mana base check on demand, with a local failure and Try again, and drops the builder's budget to 574,200 bytes (I-71 slice 7); #2065 headlines the badge as an estimate and words the target warning from it (I-77 slice 2); #2066 exports a deck to Forge, and #2076, #2077, #2078, #2082 and #2083 add the Cockatrice options, keep both files readable and name each card written without a printing (I-50); #2067 names each colour's source target (I-58 slice 3); #2068 to #2075 name eight more buttons after their card in the player's language (I-04). Each passed its unit suite (11,481 to 11,631 tests) and the Docker E2E gate on push, 136 to 137 tests. No migration.
- 2026-12-04 to 2026-12-06: Exports, the bracket audit, the mana base check and the AI suggestions panel. #2061 makes the MTG Arena export a Brawl list with Arena printings, availability and Brawl notices and a coverage line (I-50 slice 3), and #2062 exports a deck to Cockatrice (`.cod`) and XMage (`.dck`) (I-50 slice 4); #2060 opens an audit of the bracket estimate from the badge, and the badge shows the floor alone under 60 cards (I-77 slice 2, first half); #2059 adds a read-only Mana base check against Karsten's formula and one land definition for the stats, the check and the playtest (I-58 slice 3, first half); #2053, #2054, #2055, #2057 and #2058 name the search grid's Own button after its card in the player's language, bring a list row's explanation button and the AI panel's row buttons to 24 px, keep the AI panel's pick buttons' names with `aria-pressed`, and name its priority filter in the player's language (I-04); #2052 recorded #2046 to #2051. Each passed its unit suite (11,259 to 11,463 tests) and the Docker E2E gate on push, with no `SKIP_E2E`. No migration. #2056 promoted #2020 to #2055 to `staging`, so `dev` now holds #2057 to #2062 beyond `staging`; #1988, which promotes `staging` to `main` (#1912 to #2055), waits for the owner's production release.
- 2026-12-04: The installable app, exports and the AI wizard. #2047 adds an install help page in English and French, with no automatic prompt (I-40 slice 3); #2051 keeps every page clear of the notch and the home bar, gives sign-in a way back, opens other sites outside the app and puts the language switch in the header's menu below 1,024 px (I-40 slice 2); #2050 writes a multi-face card under the name each export target reads, from a layout read by printing, and reads Magic Online's `A/B` names on import (I-50 slice 2); #2045 keeps the English rejection sentences on the server and cuts a model-written card name in a rejected build to 80 characters, and #2049 does the same in a corrected build's corrections (I-02 slice 3); #2048 names, shows and sizes a sideboard card's selection box (I-04 slice 15); #2046 recorded #1932 to #2045. Each passed its unit suite (11,064 to 11,259 tests) and the Docker E2E gate on push, with no `SKIP_E2E`. No migration. `dev` now holds #2020 to #2051 beyond `staging`.
- 2026-12-04: Touch screens. #2044 shows a double-faced list row's Turn over button on touch screens, 24 px tall (I-04 slice 15). It passed its unit suite (11,026 tests) and the Docker E2E gate on push with 131 tests. No migration. `dev` now holds #2020 to #2044 beyond `staging`.
- 2026-12-03: Fixes and touch screens. #2036 keeps a just-added card's printing once its save answers (I-01); #2040 makes four collection and card-package routes accept only a Scryfall id (I-06); #2039 says a Rule 0 sheet could not be loaded and offers a retry (I-15); #2038 ends the bulk-edit dialog's timers with the dialog; #2037 makes the offline worker's tests catch `on<event>` handlers, a dropped `waitUntil` and every form of registration (I-19 slice 1); #2035 moves four production dependencies; #2041, #2042 and #2043 show a deck list row's note button and quantity stepper and the description's Edit button on touch screens at 24 px (I-04 slice 15), and #2042 returns a deck's cards in the order they were added. Each passed its unit suite (10,959 to 11,024 tests) and the Docker E2E gate on push. No migration. #2040's body holds a read-only query for rows already stored with a printing that is not a Scryfall id; cleaning them is the owner's call.
- 2026-12-02: Review fixes and upkeep. #2031 makes the install icons opaque and serves a manifest per locale (I-40 slice 1); #2032 makes the free and committed counts follow the player's edits and agree in number (I-16 slice 6); #2034 names a rejected build's model and words the placeholder in the player's language (I-02 slice 5); #2033 has SonarCloud analyse test support as test code; #2029 makes the production dependency audit pass again; #2023 moves three development dependencies; #2030 and #2028 bring a main-deck tile's remove button to 24 px and show a list row's Set as commander, Change printing and More buttons on touch screens (I-04 slice 15). Each but the Dependabot PR passed its unit suite (10,831 to 10,906 tests) and the Docker E2E gate on push. No migration.
- 2026-11-30 and 2026-12-01: Touch screens. #2020, #2021, #2022, #2025, #2026 and #2027 show a double-faced card's turn-over button, the commander banner's remove button, a search result's "Own", the Sideboard and Considering tiles' remove button, the collection list row's buttons and the deck list row's move and remove buttons to keyboards and touch screens, at 24 px or more (I-04 slice 15). Each passed its unit suite (10,818 to 10,831 tests) and the Docker E2E gate on push (120 to 125 tests). No real touch device was used. No migration.
- 2026-11-29: Roadmap slices and their review fixes. Nine slices merged at the owner's request before their review: #1997 (I-14 slice 4), #1998 (I-01 slice 5), #1999 (I-15 slice 2), #2000 (I-16 slice 6), #2001 (I-02 slice 3), #2002 (I-19 slice 1), #2003 (I-02 slice 5), #2004 (I-40 slice 1) and #2006 (I-50 slice 1), pushed with `SKIP_E2E=1`. Their fixes followed: #2009, #2011 to #2014, #2016 and #2017 that day, and #2031, #2032 and #2034 on 2026-12-02. The slices passed their authors' unit runs (10,610 to 10,623 tests); the fixes passed their unit suites (10,620 to 10,804 tests) and the Docker E2E gate on push. No migration.
- 2026-11-29: Accessibility. #2005 announces My Decks' failures; #2007 names the provenance badge in French; #2008 and #2018 show the list row's Duplicate and Delete and the command zone's remove buttons to keyboards and touch screens (I-04). Each passed its unit suite (10,608 to 10,816 tests) and the Docker E2E gate on push. No migration.
- 2026-11-29: Release. #2010, #2015 and #2019 promote `dev` through #2018 to `staging`; the SonarCloud gates of #2015 and #2019 failed on findings in test code, which #2017 and #2033 addressed. #1988, the draft that promotes `staging` to `main`, waits for the owner's production release and for #1612's migration to be checked on production. No migration.
- 2026-11-28: Names and release. #1991, #1993, #1994 and #1995 name the last four unnamed fields (I-04 slice 14); #1996 promotes `dev` through #1995 to `staging`. Each field PR passed its unit suite (10,585 to 10,601 tests) and the Docker E2E gate on push. No migration.
- 2026-11-27: Language and the AI wizard. #1989 words every deck-store toast through the catalogue (I-04); #1987 tags an AI suggestion's model sentence "Model reasoning" (I-02 slice 2); #1990 gives icon-only options a tooltip (I-04); #1992 keeps a save from an earlier opening of the wizard off the screen (I-02); #1962, #1971 and #1986 name three fields (I-04 slice 14). Each passed its unit suite (9,731 to 10,598 tests) and the Docker E2E gate on push. No migration.
- 2026-11-26: AI build, search and import. #1975, #1979 and #1984 make a failed or partial AI build say what happened, in the player's language (I-02); #1961 and #1968 stop retrying a search Scryfall rejects and honour its rate limit (I-01); #1963 counts what a text import added (I-01); #1969 names a copy in the player's language (I-04); #1953 reopens the deck a player had open (I-37). Each passed its unit suite (9,703 to 10,202 tests) and the Docker E2E gate on push. No migration.
- 2026-11-26: Accessibility and design. #1972 draws one visible focus ring (I-04 bundle 5); #1978, #1983 and #1985 make view switches one segmented control with a raised choice (I-04); #1980 marks the current page (I-04); #1977 and #1982 name and size the title bar's controls and return focus after a rename (I-04, I-37); #1964 lets Tab leave the zone menu (I-04); #1965 makes the share header readable in the light theme, and #1967 and #1974 make empty screens say what to do next (I-13); #1973 ends a pick on a tab switch (I-37); #1966 writes the French catalogue in « vous » (I-04). Each passed its unit suite (9,764 to 10,206 tests) and the Docker E2E gate on push. No screen was looked at in a browser. No migration.
- 2026-11-26: Upkeep. #1976 refuses a negative heal (I-07); #1955 reads fewer card rows for `/stats` (I-60); #1960 explains the collection's Total Value (I-06); #1954 adds an E2E journey for a refused card removal (I-01); #1970, #1959, #1958 and #1957 split or rename code with no behaviour change. Each passed its unit suite (9,703 to 10,083 tests) and the Docker E2E gate on push. No migration.
- 2026-11-26: Release. #1951 promotes `dev` through #1949 to `staging`, and #1981 through #1980. No migration.
- 2026-11-25: Failures, figures and fields. #1935, #1940, #1941 and #1942 make bulk edit, import, delete and duplicate say what happened and keep typed text (I-01); #1943 stops two slow reads after 15 seconds (I-04 slice 1); #1947 lets a guest build when storage is blocked (I-39); #1938 words an AI suggestion's curve line in the player's language (I-01); #1932, #1933, #1948, #1949 and #1952 bring the summary bar, the curve, a dropped card, the comparison and the grid in line with the deck's other figures (I-77, I-37, I-31); #1937, #1912, #1920, #1945, #1946 and #1950 name four fields, size the rating stars, keep the "View" link's language and offer the single-key switch in the playtest (I-04, I-08, I-07); #1939 clears the SonarCloud findings on `main`; #1936 turns off Vercel previews for pull-request branches. Each passed its unit suite (9,405 to 9,691 tests) and the Docker E2E gate on push. No migration.
- 2026-11-25: Failures in the player's language. #1915 words the deck store's failed-save, refresh, open and removal toasts through the catalogues (I-01); #1904 opens a deck the server does not have on "Deck not found" (I-01); #1917 and #1928 report a failed new deck and a failed or successful duplicate without raw errors (I-01); #1924 says why a card search failed (I-01); #1927 makes the History panel say when loading, saving, deleting or restoring a snapshot fails (I-01); #1901 says the AI suggestions could not be loaded (I-39); #1930 says why a package card is blocked and how many cards an apply added (I-01); #1931 says "Price unknown" for a deck with no known price (I-01). Each passed its unit suite (9,366 to 9,548 tests) and the Docker E2E gate on push. No screen was looked at in a browser. No migration.
- 2026-11-25: The copy limit and deck rules. #1895 says why a search add at the copy limit added nothing and #1896 makes the server count a card across every row (I-37); #1929 makes a card package count the deck like the editor, Considering left out (I-37; GitHub still lists it open, its commit is on `dev`); #1909 refuses an unpairable commander and partner at creation (I-03); #1923 keeps the warning lists in name order (I-03); #1902 prices the deck you play in the comparison and #1908 aligns the share link's average mana value with the builder's (I-37); #1899 restores a snapshot's companion (I-37); #1926 moves the deck to its next version on a restore or a package apply (I-01). Each passed its unit suite (9,317 to 9,531 tests) and the Docker E2E gate on push. No migration.
- 2026-11-25: Language, accessibility and the collection. #1894 translates the playtest's game log and #1907 joins its card lists the reader's way (I-07); #1903 writes the Stats panel's percentages in the reader's locale (I-97); #1900 keeps the reader's language on the "Forked from" credit (I-08); #1905 points the shortcut list to the playtest's keys (I-07); #1906 names the comment box and the export preview, and #1918 announces card search to screen readers (I-04); #1921 links each deferred deck to its builder and #1922 says when there is nothing to buy now (I-06). Each passed its unit suite (9,307 to 9,478 tests) and the Docker E2E gate on push. No screen was looked at in a browser. No migration.
- 2026-11-25: Saves, the header, import and tests. #1919 rolls deck details back to their last saved value (I-01); #1925 keeps the header's "New Deck" and "Import" disabled until they can act, the most frequent pre-push E2E flake (I-01); #1916 resets the import dialog after a URL import (I-62); #1898 says combos are still being checked (I-77); #1897 and #1913 steady three load-sensitive unit tests. Each passed its unit suite (9,333 to 9,506 tests) and the Docker E2E gate on push. No migration.
- 2026-11-25: Release. #1910 promotes `dev` at #1909 to `staging`; #1911 and #1914 promote `staging` to `main` in two parts, because GitHub would not rebase-merge 105 commits at once, so `main` holds #1608 to #1909. The QA alpha cycle on `staging` was skipped at the owner's request. #1612's Rule 0 migration is on `main` and must be applied to the production database before the Rule 0 sheet and the account data download work there.
- 2026-11-24: Fixes. #1889 makes a playtest move to a card's own zone change nothing (I-07); #1890 counts a card's copies across every row and zone in the editor (I-37); #1891 heads an Oathbreaker sheet's command zone "Oathbreaker" (I-50); #1892 makes a retried wizard save reuse its deck (I-02); #1893 names a double-faced card's emblem after its face (I-19). Each passed its unit suite (9,182 to 9,204 tests) and the Docker E2E gate on push. No migration.
- 2026-11-24: Roadmap slices and dependencies. #1886 builds the owned pool a deck completion draws from (I-76 slice 4); #1887 fails CI when a key route's first-load JavaScript is over its budget (I-71 slice 7); #1888 adds the mass-land-denial and extra-turn rows to the bracket floor, with the estimate unchanged (I-77 slice 3); #1882 and #1883 move the two Dependabot groups. The three slices passed their unit suites (9,128 to 9,159 tests) and the Docker E2E gate on push. No migration.
- 2026-11-24: Release. #1885 promotes `dev` at #1884 to `staging`, the 9 commits after #1880; #1884 recorded #1878 to #1881. The promotion passed the gate with 105 tests. No migration.
- 2026-11-23: Fixes and tooling. #1668 puts a restored snapshot's commander and partner back on the deck, in the same transaction as its cards (I-37); #1881 tells a signed-out player that AI suggestions need an account, with links to create one or sign in, instead of a raw 401 (I-39); #1669 lets the pre-push E2E gate skip a push whose every commit changes no file (I-74 slice 6). Each passed its unit suite (9,087 to 9,121 tests) and the Docker E2E gate on push. No screen was looked at in a browser. No migration.
- 2026-11-23: Roadmap slices with no screen yet. #1635 classifies a land's colours, fetch types and entry from a dated cycle table (I-58 slice 2); #1653 fills a project's colour-identity slots from the owner's decks (I-113 slice 1); #1654 sets out the deck stages and what each counts for, while storing a stage waits for D-107 (I-114 slice 1); #1655 compares one precon line's decks on labelled signals (I-106 slice 1); #1872 adds a pure palette module for contrast, simulated colour vision and distance (I-49 slice 2). Nothing user-visible exists yet. Each passed its unit suite (9,039 to 9,117 tests) and the Docker E2E gate on push. No migration.
- 2026-11-22: Release. #1880 clears the one SonarCloud finding that failed the promotion's new-code gate, with no behaviour change; #1879 promotes `dev` at `96955e7d` to `staging`, the 70 commits after #1606 through #1880, for the QA alpha cycle; #1878 recorded #1667 to #1877. #1880 and #1878 passed their unit suites (9,025 tests) and the Docker E2E gate on push, and the promotion passed the gate with 105 tests. No migration; #1612's Rule 0 migration must be applied to a deployment's database before `main` is promoted.
- 2026-11-22: Deck-editor fixes. #1748 prices the deck you play, the main deck and the command zone, so the Sideboard and Considering leave the total (I-32); #1868 makes "Add to another deck" count a card's copies across the receiving deck's main deck, sideboard and commanders, and show its new count in the deck list (I-37); #1869 deletes the open deck without a "Deck not found" flash (I-01); #1870 draws the split curve, its medians and its total on the share link (I-37); #1871 says why a dropped or pasted card at its copy limit was not added (I-37); #1873 renders the update date the same on the server and in the browser (I-92); #1874 shows the "Collection" switch in the List view only (I-37); #1875 shares one percentage format between the opening-hand lands and the draw odds, with no visible change (I-97). Each passed its unit suite (8,952 to 9,015 tests) and the Docker E2E gate on push. No screen was looked at in a browser. No migration.
- 2026-11-22: Quick add, import and the owner's answers. #1867 brings back the builder's keyboard quick-add palette, Ctrl+K or ⌘K, which #1620 built but which never reached `dev` (I-37); #1877 skips a `.dek` file's XML comments (I-62); #1876 stops the import dialog's form reset from outliving the dialog or wiping a quickly reopened one; #1670 records the owner's answers to D-34 and D-109 and marks #1656 to #1665 done; #1667 recorded #1652 to #1666. The three code PRs passed their unit suites (8,978 to 9,025 tests) and the Docker E2E gate on push. No screen was looked at in a browser.
- 2026-11-22: Project tracking. The roadmap gained GitHub issues: 195 of them, #1671 to #1866 (#1748, in that range, is a pull request), in three milestones: Alpha QA (staging) 59, Public beta 132 and Paid launch 4. The slices are linked to their initiative as sub-issues, and the issues were generated from the roadmap and the specs.
- 2026-11-21: Deck editor. #1656 adds a deck summary bar with the count, format, bracket, price and counts by type (I-37); #1657 adds a card dropped or pasted from a Scryfall or EDHREC link (I-37); #1661 adds a deck row's card to the collection or to another of the player's decks (I-37); #1665 adds a "Collection" switch that hides or shows the Owned and Buy badges, kept in this browser and on by default (I-37); #1662 deletes the open deck from the builder after a confirmation (I-01); #1663 shows when a deck was created and last updated, in the builder and on its public page (I-92). Each passed its unit suite (8,712 to 8,945 tests) and the Docker E2E gate on push. No screen was looked at in a browser. No migration.
- 2026-11-21: Deck statistics, prices, import and the roadmap. #1658 splits the curve into permanents and spells, adds its median and total, and lists a bar's cards (I-37); #1664 gives the average lands of an opening hand and the chance of each land drop (I-97); #1659 shows a price subtotal on each deck-list group heading and a total without basic lands (I-32); #1660 reads `.txt`, `.dek` and `.csv` decklist files into the import (I-62); #1666 adds I-116 and owner decision D-109 in the twentieth roadmap pass; #1652 recorded #1641 to #1651. The four features passed their unit suites (8,780 to 8,925 tests) and the Docker E2E gate on push. No screen was looked at in a browser.
- 2026-11-21: Playtest, rules reference, deck and export. #1651 deals up to seven chosen main-deck copies into the opening hand to try new cards, and keeps such a game out of the recorded sessions (I-07); #1650 adds a card from the Game Changers and banlist zoom to the deck open in this session (I-37); #1647 lists the game pieces a deck needs beside its tokens, from the monarch to poison counters, and names each emblem after its card (I-19); #1648 prints a one-page decklist registration sheet from the export dialog (I-50). Each passed its unit suite (8,633 to 8,684 tests) and the Docker E2E gate on push. No screen was looked at in a browser.
- 2026-11-21: Library, community, account and collection. #1644 finds the decks in a player's library that run, or leave out, a card, with `GET /api/decks/search` (I-01); #1645 lists the public forks a public deck inspired (I-08); #1646 adds Settings → Account with "Download my data", the export half of I-38 slice 5, while deletion waits on re-authentication; #1649 makes the acquisition plan read each deck's proxy-now and buy-later choices (I-06). Each passed its unit suite (8,577 to 8,654 tests) and the Docker E2E gate on push. No migration.
- 2026-11-20: Playtest keys and the bracket path. #1642 gives the playtest keys for draw, shuffle, next turn and card moves, with a cheat sheet, and stops its keys from undoing or saving the deck behind it (I-07); #1643 lists what stands between a deck and its target bracket (I-77 slice 4); #1641 recorded #1623 to #1640. #1642 and #1643 passed their unit suites (8,493 and 8,542 tests) and the Docker E2E gate on push.
- 2026-11-20: Upkeep. #1626 and #1640 load the header's lazy chunk and the ESLint configuration before their first test is timed, the two load timeouts of the latest full runs, with no behaviour change; #1639 adds I-108 to I-115 in the nineteenth roadmap pass; #1625 recorded #1605 to #1622. #1626 and #1640 passed their unit suites (8,178 and 8,458 tests) and the Docker E2E gate on push.
- 2026-11-20: Fixes. #1623 fills at most the commander and partner slots from an Archidekt deck; #1624 keeps a built deck the server could not save and saves it again without a new build; #1628 counts a snapshot's card copies, not its rows, with `schemaVersion` 1 kept for the owner to confirm; #1632 gives the auth fields autocomplete, announces their errors and keeps toasts readable, an error until dismissed and others 8 seconds (I-04 slice 14); #1633 moves the deck card's Duplicate and Delete beside its link (I-04 slice 15); #1634 raises every border to 3:1 and stops using the accent fill as text (I-13 slice 1); #1637 names a minimum above the cards drawn and a deck without lands instead of 0.0% (I-97 slice 2); #1638 strips share tokens, usernames and query strings from the URLs sent to monitoring (I-39 slice 4). Each passed its unit suite (8,173 to 8,458 tests) and the Docker E2E gate on push. No migration.
- 2026-11-20: Features. #1627 tracks the monarch, the initiative, the Ring, day and night, the city's blessing and poison, energy and experience counters in the playtest (I-07); #1629 shows a player's own statistics on `/stats` with `GET /api/user/stats` (I-60 slice 2); #1630 adds a Theme panel that counts the deck's cards on the owner's handles (I-102 slice 3); #1631 links `[[Card]]` mentions in a primer to the deck's cards, with a preview (I-36 slice 6); #1636 reads Scryfall's bulk-data index and streams its files, writing nothing (I-67 slice 1). Each passed its unit suite (8,212 to 8,410 tests) and the Docker E2E gate on push. No screen was looked at in a browser.
- 2026-11-20: Release and upkeep. #1622 makes the two tests that flaked under a loaded full run wait for the outcome they check; #1606 clears the five SonarCloud findings on the code promoted from `dev`, with no behaviour change; #1605 and #1607 promote `dev` at `0ce607f2` through `staging` to `main`, skipping the staging QA cycle at the owner's request; #1621 refreshes the roadmap glance. #1606 and #1622 passed their unit suites (7,976 and 8,167 tests) and the Docker E2E gate on push, and each promotion passed the gate with 105 tests.
- 2026-11-20: #1619 keeps the search results' card art clear behind two small buttons; #1614 names the wizard budget as a per-card cap (I-02); #1612 keeps a private Rule 0 sheet per deck, with the `RuleZeroSheet` migration (I-15 slice 1); #1618 publishes `/precons`, an append-only precon catalogue that stays empty until the first import (I-17 slice 1); #1610 names a preview card in the legality verdict with its release day (I-73 slice 2). Each passed its unit suite (8,033 to 8,165 tests); #1610 passed the Docker E2E gate, and the four others were pushed with `SKIP_E2E=1`. Only #1619 was looked at in a browser, in desktop screenshots.
- 2026-11-20: Roadmap slices with no screen yet: #1608 reads Spellbook's route facts and maps a result to how it ends the game (I-65 slice 2); #1609 shuffles a library from a recorded seed (I-21 slice 1); #1611 checks a league list against its round allowance (I-104 slice 1); #1613 types every suggestion claim as checked or reasoned (I-02 slice 1); #1615 declares a rate limit for every API route (I-05); #1616 indexes the copies a deck commits against the collection (I-16 slice 4); #1617 forms a night's pods from brackets and table size (I-41 slice 1). Each passed its unit suite (8,032 to 8,047 tests); #1608 passed the Docker E2E gate, and the six others were pushed with `SKIP_E2E=1`.
- 2026-11-20: Exports, builds and costs. #1595 exports everything tied to an account as one versioned JSON archive from `GET /api/user/export`, free and limited to one an hour (I-38 slice 4); #1594 puts every deck export behind one contract whose notices the export dialog shows, and stops TappedOut from putting Considering and Sideboard cards in the main deck (I-50 slice 0); #1566 resolves a second build of a deck against the main build as pure functions (I-55 slice 1); #1584 adds the price book and the per-player cost model (I-66 slice 1). Each passed its unit suite (7,910 to 7,970 tests) and the Docker E2E gate on push. They merged after the metrics above were measured at `1cdd6689`: #1595 adds the 67th API route.
- 2026-11-20: Copy limits and copy counts. #1579 makes the first add of a card respect the copy limit, #1587 and #1603 make every deck route that writes a quantity apply it on the server, with a silent clamp the owner is asked to confirm; #1580 makes a constructed deck complete from 60 cards with no maximum; #1548, #1563, #1588 and #1599 make every counter use the format's size and count card copies, not rows, and say "complete" or "N cards short" in words; #1562 pinned the store's behaviour first. Each passed its unit suite (7,246 to 7,861 tests) and the Docker E2E gate on push. No migration shipped.
- 2026-11-20: Imports. #1582 imports MTGTop8 decks from their real MTGO export instead of a URL that answered 404 for every deck, and #1602 seats an MTGTop8 Commander deck's commander; #1592 keeps both partner commanders of an AetherHub deck; #1569 pinned the EDHREC, MTGTop8 and AetherHub sources on recorded pages. Each passed its unit suite (7,501 to 7,849 tests) and the Docker E2E gate on push. The live MTGTop8 site was not called again.
- 2026-11-20: #1601 classifies a deck's cards into Deck Lab kinds with their rule (I-31 slice 2); #1591 explains the bracket estimate as floors and terms, with `scoreBracket` as its projection (I-77 slice 1); #1593 chooses a deck's format at creation and in deck settings, with a preview of what breaks (I-42 slice 1); #1597 previews the primer beside its Markdown (I-37 slice 21); #1589 tallies commander damage to up to three opponents (I-07); #1590 scopes builder search to the commander's colour identity and #1586 draws mana symbols in folder names (I-01); #1583 removes the Game Changers a generated deck's bracket does not allow (I-02 slice 8). Each passed its unit suite (7,634 to 7,841 tests) and the Docker E2E gate on push. None was checked in a real browser.
- 2026-11-20: Tests and dependencies. #1600 and #1598 make a meta panel test and an E2E test deterministic after each failed a gate; #1572 characterizes the collection page; #1581 makes the comment panel's tests check the reload; #1546 and #1568 bump the production and dev dependency groups, the latter with the Playwright image `v1.65.1-jammy`; #1596 overrides `effect` 3 to 3.22.1 or later so CI's production audit passes. Each passed its unit suite (7,485 to 7,812 tests) and the Docker E2E gate on push, except the Dependabot #1546, which records no verification.
- 2026-11-19: Rulebreaker commanders (I-03). #1547 and #1549 (2026-11-16) apply the eight rulebreaker commanders' deck-construction exceptions to the identity, companion, deck size, search, copy limit and suggestion checks (CR 903.5e); #1557 and #1575 name the commander that admits an off-identity card in the list and grid views; #1576 gives the command-zone slots one rule. Each passed its unit suite (7,243 to 7,563 tests) and the Docker E2E gate on push.
- 2026-11-19: Playtest and AI. #1560 derives the loss on life so a heal clears it (CR 704.5a); #1577 refuses negative damage; #1571 reads both AI streams through one reader that skips malformed events; #1556 (one command union and reducer), #1559 (the playtest prompt section in the AI code) and #1565 (suggestion evidence as pure functions) are structural. Each passed its unit suite (7,364 to 7,568 tests) and the Docker E2E gate on push.
- 2026-11-19: Structural slices, no behaviour change: #1578 (snapshot use cases), #1573 (saved-deck library use cases), #1570 (commander discovery use case), #1564 (the comment panel on the shared hook), #1558 (report reasons from one constant), #1561 (one double-faced card mapper) and #1567 (search types in the catalog). Each passed its unit suite (7,454 to 7,606 tests) and the Docker E2E gate on push. The Prisma adapters were not run against PostgreSQL.
- 2026-11-19: #1550 adds a typed deck search query with one canonical URL (I-75 slice 0); #1551 counts a player's statistics across their decks (I-60 slice 1); #1552 lets Vercel's CDN keep a proxied card image and logs its bytes (I-66 slice 4); #1553 shows Scryfall's dollar and euro prices side by side (I-96); #1554 computes the sign-ups a month a number of payers needs (I-72 slice 5). Each passed its unit suite (7,281 to 7,301 tests) and the Docker E2E gate with 105 tests. No screen reads #1550, #1551 or #1554 yet, and a CDN hit needs a deployment to observe.
- 2026-11-19: Documentation only. #1506, #1516, #1544, #1574 and #1585 are the fourteenth to eighteenth roadmap research passes, adding I-102 to I-107 and a competitor feature matrix; #1475 recorded the merges from #1343 to #1471 in this file and the changelog. Sonar was not run for any of them.
- 2026-11-16: #1526 adds Karsten's mana-base tables as data and #1533 splits the wizard's added basics by source targets (I-58 slices 1 and 4); #1538 tells preview, upcoming and released cards apart and #1543 names a preview card the copilot removes, with its release day (I-73 slices 1 and 2); #1539 matches a card to a player's theme and counts the deck's coverage (I-102 slice 1); #1540 checks a side deck against its CR construction rules (I-103 slice 2). Each passed its unit suite (6,964 to 7,167 tests) and the Docker E2E gate on push; none names a `dev` tip for its full run.
- 2026-11-15: SonarCloud reaches zero code smells: #1534, #1535 and #1536 clear the 23 open on `a6eff2d5`, and #1537 the three that #1535 introduced; the analysis of `main` on 2026-11-16 reports 0 issues. Each passed its unit suite (7,081 to 7,103 tests) and the Docker E2E gate on push.
- 2026-11-15: #1528 lets a failed sign-up recover and logs a failed preferences read or save; #1529 never stores a malformed Scryfall price as NaN; #1525 renders the structured data on the server with the site's own URL; #1527 (Pino out of the browser bundle), #1517 (an injectable clock for the Scryfall queue) and #1524 (the deck library's view as a pure function) are structural; #1515 pins the identity screens and #1531 gives the builder's search tests a limit above their own waits. Each passed its unit suite (6,785 to 7,036 tests) and the Docker E2E gate on push.
- 2026-11-15: Community. #1522 makes the ratings panel ignore a stale answer through a new `useRemoteResource` hook; #1521 shows the failure banner when a library folder write fails on the network; #1518, #1520 and #1530 move votes, ratings, reports, saves, follows and comments into use cases over ports; #1519 moves the vote and follow buttons to the typed client; #1523 makes the primer parser a pure module; #1532 moves the commander slug into the community context. Each passed its unit suite (6,836 to 7,036 tests) and the Docker E2E gate on push.
- 2026-11-14: #1494 (2026-11-13) and #1502 add the draw odds panel to the builder (I-97); #1499 (2026-11-13) keeps the onboarding dialog shut on public pages and #1503 stops random session replay (I-39); #1504 and #1505 keep the picked printing and its price (I-57); #1511 signs the browser out when its account is deleted (I-05); #1508 guards production schema commands (I-71 slice 1); #1509 publishes a changelog for the public read API (I-95); #1510 shows a data-as-of line on every deck (I-86); #1507 characterizes command-zone selection and the AI route gate. Each passed its unit suite (6,535 to 6,749 tests); #1494, #1499, #1502 to #1505 and #1511 passed the Docker E2E gate (103 to 105 tests), and #1507 to #1510 were pushed with `SKIP_E2E=1` because their environment had no Docker.
- 2026-11-13: #1492 keeps accented letters in export file names as their base letter; #1490 (one deck visibility policy), #1491 (a typed community client), #1495 (the badge rules out of the profile read) and #1496 (one moderator check) are structural; #1493 pins that viewer-relative data is never shared through a cache, and #1498 characterizes card faces, the server fetch and the shared cache. Each passed its unit suite (6,350 to 6,645 tests) and the Docker E2E gate on push.
- 2026-11-13: Meta insights. #1483 reloads the meta panel's sources when the commander changes; #1479, #1480, #1481, #1482 and #1488 move the context into `src/modules/meta-insights`, split its hook, route and panel, give each provider its own adapter and close it with boundaries at error; #1489 fixes a racing characterization test. Each passed its unit suite (6,188 to 6,322 tests) and the Docker E2E gate on push.
- 2026-11-13: Playtest, structural: #1484 (session recording hook), #1485 (action log split), #1486 (dealing out of the store), #1487 (the engine split by concern) and #1497 (one helper per duplicated step). Each passed its unit suite (6,280 to 6,610 tests) and the Docker E2E gate on push.
- 2026-11-13: Rules reference. #1477 gives the card zoom the shared modal's focus handling; #1473 and #1476 (2026-11-12) and #1478 move the context into `src/modules/rules-reference`, split its page and close it with boundaries at error; #1472 (2026-11-12) clears the E2E stand-in's SonarCloud findings. Each passed its unit suite (6,143 to 6,186 tests) and the Docker E2E gate on push. No Playwright spec drives the rules page.
- 2026-11-12: #1444 changes the command zone in one request and one transaction that steps `Deck.version` (I-01); #1458 makes `PATCH /api/decks/[id]` refuse the command fields with a 400 that points to the new route; #1465 puts the bulk edit behind the deck repository, refusing a stale `expectedVersion` with 409 and stepping the version; #1471 sends the version with every browser write through one queue per deck and recovers from a 409 with a rollback, one reload and a localized message. Each passed its unit suite (5,789, 5,992, 6,052 and 6,136 tests) and the Docker E2E gate on push. A real PostgreSQL rollback runs only in the opt-in contract runner, and the non-versioned deck writes still have no timeout.
- 2026-11-12: The combos pilot closes: #1384 and #1401 (2026-11-11) pinned the behaviour and moved the context into `src/modules/combos` behind three entry points, #1445 publishes a `Combo` value type, #1457 extracts one use case with three ports, #1463 adds the `ComboSource` contract suite, #1466 adds nightly advisory mutation testing on every `domain/` folder, #1468 writes the technical README and the functional doc, and #1470 enforces the module's boundaries at error in `pnpm arch`. Each passed its unit suite (5,261 to 6,104 tests) and the Docker E2E gate on push. The request schema still sits in `domain/`, and the panel's ten-card gate and the hook disagree on which zones count (B2-43).
- 2026-11-12: #1413 keeps the builder open after a card is removed from a row (I-01); #1428 mounts the share popover again and purges a revoked link's page at once (I-08); #1438 keeps the import dialog open on mobile; #1439 caps copies by the deck's format (I-03); #1440 gives the AI allowance back on a malformed reply (I-30); #1443 lets the commander banner's remove button take the click and adds a commander journey spec; #1448 and #1452 read the share, profile and commander pages in-process instead of over the app's own HTTP; #1450 reads the last stream event without a trailing newline (I-02); #1467 says the card lookup failed instead of showing "signal timed out" (I-01). Each passed its unit suite (5,713 to 6,067 tests) and the Docker E2E gate on push.
- 2026-11-12: #1417 classifies primer links by resolved origin so protocol-relative and upper-case external links open as external (I-05); #1418 makes the playtest follow CR 103.8 for the first draw, Brawl's life totals and mulligans down to zero cards (I-07); #1419 transliterates accents in commander slugs the way EDHREC does, with a new SQL index (I-09); #1437 quotes multi-word subtypes and keywords; #1442 and #1462 fix the MTGTop8 matcher for accented names and for a card search the site ignores (I-09); #1451 announces the search filter toggles and names every filter field (I-04); #1459 opens the Game Changers page a link names; #1460 lists a public deck whose commander row is missing; #1464 keeps the player's acquisition choices across a slow load and says when a save fails (I-06). Each passed its unit suite (5,709 to 6,036 tests) and the Docker E2E gate on push. No screen-reader pass and no rules-page E2E spec exist.
- 2026-11-12: Sonar clean-ups. #1421, #1422, #1420 and #1435 clear the findings SonarCloud reported on `c3df4bf8`, `9b86da43` and `a1a07fc5`, two of them real defects (quadratic regexes on rules text, a `reduce` that threw on an empty rate list); #1436 moves two of Sonar's rules into ESLint at error and turns the share popover, the commander banner, the save indicator and the resize handle into native elements; #1415 makes the builder search-query characterization deterministic after a CI timeout; #1425 runs lint-staged with `--no-stash` so the pre-commit hook never touches the shared stash. Each passed its unit suite (5,694 to 5,959 tests) and the Docker E2E gate on push; the Sonar re-analysis itself was left to CI.
- 2026-11-12: Dead code. #1410 deletes unused exports, #1416 eight unused hooks, providers and layout leftovers, #1431 two dead store actions and two dead deck client functions, #1432 the eight library scaffolds OD-02 released and the unused `validateDeck` engine, and #1433 the orphaned UI, the favourites and templates stubs and their four tables, with a migration the owner must apply after checking the row counts. Each passed its unit suite (5,685 to 5,992 tests) and the Docker E2E gate on push; none ran `next build` locally.
- 2026-11-12: Structural slices, no behaviour change: #1407 (Prisma helpers), #1408 (Scryfall constants and id validator), #1409 (`CatalogCard` and its mapper, no consumer yet), #1423 (the catalog owns its shared-cache lookups), #1424 (category and pairing tuples, one `CardFace`), #1427 (enums, record guards and the text download in one home), #1429 (the header's deck actions as a lazy slot, with a fix that reports a failed deck creation), #1430 (store hydration composed in the providers, shared stale times, link button variants), #1453 (meta types out of the fetch module) and #1456 (one source for the playtest session enums). Each passed its unit suite (5,772 to 6,009 tests) and the Docker E2E gate on push.
- 2026-11-12: Test kit and characterization. #1406 approves the full AI prompts and golden event streams; #1412 characterizes the search filters; #1414, #1446, #1449 and #1461 move every component and hook test onto one render helper with the real catalogs, a no-retry query client and shared builders, and an ESLint rule refuses a new hand-rolled provider; #1426 finds every editor control by role and adds six E2E journeys, with two small a11y fixes; #1447 characterizes the Game Changers page; #1454 the acquisition-intent hook; #1455 replays recorded EDHREC and MTGTop8 pages; #1469 answers Scryfall from recorded fixtures in the E2E stack, so the gate no longer depends on the live API (I-05). Each passed its unit suite (5,764 to 6,091 tests) and the Docker E2E gate on push.
- 2026-11-11: Phase 1 of the clean-code programme. #1357 injects randomness and the clock into the playtest engine under 46 characterization tests and a golden game; #1364 and #1370 make the E2E fixtures survive a connection reset (I-05); #1376, #1377, #1383 and #1403 pin the deck store's surface, payloads, `isSyncing` truth table and HTTP boundary, with one shared fake deck API; #1379, #1380, #1381 and #1382 pin every route's auth policy, the error body shapes, deck folders, duplicate, snapshots and the OpenAPI route; #1396 pins today's rule divergences and #1399 the decklist parser corpus; #1402, #1404 and #1405 characterize the builder shell, the wizard flow and the community pages; #1394, #1395 and #1397 are structural (game constants, a route kit, analysis types out of the core deck types). Each passed its unit suite (4,571 to 5,660 tests) and the Docker E2E gate on push. The wizard's Playwright journey is not written.
- 2026-11-11: Phase 0 of the clean-code programme. #1350 fails on a stale `vi.mock` path; #1351 moves to ESLint 9 with `--max-warnings 0`; #1367 ratchets file size, type escapes and import boundaries; #1356 marks fifteen server modules `server-only`; #1365 adds the `pnpm arch` dependency-cruiser gate with a known-violations baseline; #1368 and #1389 add the idempotent move codemod; #1378 adds MSW; #1386 type-checks every `vi.mock` factory; #1372 runs the E2E suite in CI on a prebuilt server (I-05); #1354 rewrites the stale agent rules; #1392 records the coverage scope by layer (ADR 0010). Each passed its unit suite (4,456 to 5,349 tests) and the Docker E2E gate on push. 59 string mocks stay in the baseline, and `.husky/pre-push` does not run `pnpm arch`.
- 2026-11-11: Documentation only. #1353 adds ADRs 0001 to 0009, the context map, the glossary and the documentation standard; #1366 adds I-38 to I-79, the owner and legal registers, the audits and the merges up to #1342; #1373 adds I-80 to I-98 and moves every initiative's detail into its spec; #1385 adds the architecture audit of `95b5197f` and the target structure. #1353 and #1366 passed their unit suites (4,506 and 4,681 tests) and the gate on push; #1373 and #1385 skipped the gate with `SKIP_E2E=1` because their environments had no Docker.
- 2026-11-11: #1371 makes the image proxy refuse redirects and limits it to 300 requests a minute per client (I-05); #1374 neutralises formulas in every CSV export (I-05); #1375 lets the CDN keep shared Scryfall cache answers for their TTL (I-66); #1387 self-hosts Inter and Geist so builds never depend on Google Fonts (I-05); #1388, #1390 and #1391 give Scryfall calls a 10-second timeout and one User-Agent, quote-safe exact lookups and the published pacing (I-05). Each passed its unit suite (4,713 to 5,349 tests) and the Docker E2E gate on push (#1375 with 83 Playwright tests). Nothing backs off after a Scryfall 429 yet.
- 2026-11-11: #1393 makes the four single-card writes and the printing-swap merge atomic (I-01); #1400 adds `Deck.version` behind a repository port and refuses a stale card write with 409, with a migration the owner must apply before deploying (I-01); #1398 adds exact hypergeometric draw odds with the committed I-97 example, no UI yet (I-97). Each passed its unit suite (5,359, 5,463 and 5,409 tests) and the Docker E2E gate on push (#1398 with 84 Playwright tests). The client did not send the version until #1471.
- 2026-11-11: #1358 builds the deck social image from stored data at `/og/deck/{id}` and removes the free-text `/api/og` route (I-36); #1359, #1361 and #1362 re-mount the owned and buy badges, the row's quantity, commander and printing controls and card notes, and the tags, description, target bracket and budget editors (OD-01, I-01); #1360 makes the "Collection only" toggle filter results (OD-03, I-06); #1363 limits `GET /api/deck/[id]` to 60 reads a minute per client (I-05); #1369 shows an editable Scryfall query for a plain-language description (I-14). Each passed its unit suite (4,605 to 4,733 tests) and the Docker E2E gate (#1363 with 76 then 8 tests; #1369 records 76/76 and 8/9 on its first run, the heading fix, and no rerun of its own). The wizard's chosen bracket is still not saved on the deck.
- 2026-11-11: #1343 scores decks against the official Commander Brackets 1 to 5 and drops the tutor dimension (I-28 slice 2); #1344 meters every AI call and enforces a monthly allowance with a spend ceiling, with a migration the owner must apply (I-30 slices 1 and 2); #1347 saves card notes again (I-01); #1348 keeps edited collection quantities on screen (I-06); #1346 keeps both partner commanders in the acquisition plan (I-06); #1349 treats snow-covered basics as basic lands everywhere (I-03); #1352 pairs commanders only as their partner abilities allow (I-03); #1355 keeps apostrophes and quotes in card names sent to the model (I-02); #1345 keeps localized private pages out of robots (I-34). Each passed its unit suite (4,295 to 4,508 tests) and the Docker E2E gate on push. `POST /api/decks` still stores the client's `pairingType` as sent.
- 2026-11-11: #1340 rebuilds the shared modal on Radix Dialog and gives the playtest the same dialog semantics: a name, a focus trap, focus returned on close, and Escape closing only the top dialog (I-04). #1341 translates the public deck views, the AI badges, the rating and profile keys and the default deck names, which are now stored in the creator's locale (I-11). #1342 localizes page titles, descriptions and Open Graph text, so French pages no longer carry English titles (I-11). Each passed its unit suite (4,140, 4,167 and 4,193 tests) and the Docker E2E gate on push. Three dialogs opened from state still drop focus to `<body>` on close, and page titles carry the brand twice.
- 2026-11-10: #1339 pins the Playwright Docker image to 1.65.0, the version #1310 installed, after the toolchain guard test from #1285 flagged the drift (I-05); 4,114 unit tests and the full Docker suite passed. #1310 (six dev dependencies, merged on 2026-11-10) and #1332 (five production dependencies, `next` 15.5.29 among them) are Dependabot group bumps and record no verification of their own.
- 2026-11-10: #1327 adds `x-default` to every sitemap entry from the helper the pages use, and #1338 keeps profiles with no public deck out of the sitemap and the index (I-34 slice 1). Each passed its unit suite (3,912 and 4,114 tests) and the Docker E2E gate (75 + 8). A general index policy with the spec's thresholds waits for the data pages.
- 2026-11-10: #1336 forks a public deck from its public fields only, lets only moderators force a meta refresh and keeps a closed report closed, security findings L1, L3 and L4 (I-05). #1331 removes the unused 3D stack and its textures: 53 packages and 133.4 MB of installs (I-13). #1337 clears #1324's SonarCloud findings by keeping test fixtures out of duplication and fixing two issues in `CombosPanel.tsx` (I-05). Each passed its unit suite (4,082, 3,986 and 4,105 tests) and the Docker E2E gate on push. Card notes are still never saved.
- 2026-11-10: #1333 offers a signed-in guest to save the browser's guest deck to the account in one idempotent request, and limits sign-in and sign-up callbacks to same-site paths (I-39). #1334 blocks result recording during a mulligan's bottom choice and lets Commander and Oathbreaker players say whether a game is multiplayer, which decides the free mulligan (I-07). #1335 translates import, export and rules browsing, with the rules' effective date in the reader's locale (I-11). Each passed its unit suite (4,052, 4,069 and 4,092 tests) and the Docker E2E gate on push. The guest AI panel still shows a raw 401.
- 2026-11-10: #1328 flags Arcane Signet, Command Tower and Path of Ancestry under a colourless commander, as a labelled rules check (I-03). #1329 moves card images to Scryfall's WebP versions and rewrites stored JPEG URLs when they are read, ahead of the 2027-01-01 cutoff (I-05). #1330 adds a server-side legality verdict from Scryfall data and reports an unknown format as unsupported (I-42). #1326 restores the previous tags when their save fails (I-01). Each passed its unit suite (3,949, 3,985, 4,000 and 3,913 tests) and the Docker E2E gate on push. The builder does not show the server verdict yet.
- 2026-11-10: #1319 keeps a deleted account deleted: a token whose user row is gone now gets 401 instead of re-creating the user (I-05, I-38). #1321 stops linking a Google sign-in to an unverified password account, security finding H2 (I-05). #1322 lets only the server write the shared Scryfall caches and caps their rows, finding H3 and the cache part of M3 (I-05). #1325 serves share links through an explicit field allowlist (I-08, I-38). Each passed its unit suite (3,743, 3,788, 3,842 and 3,816 tests) and the Docker E2E gate on push. The delete route still leaves the session cookie, and sign-up still answers 409 for a registered email.
- 2026-11-10: #1318 checks generated decks against Scryfall card data on the server, removes or repairs failing cards and shows each correction (I-02). #1320 adds an off switch for single-key shortcuts and leaves plain keys to focused controls (I-04). #1323 localizes the editor's mobile controls (I-11). #1324 makes one Commander Spellbook lookup per deck, cached and rate-limited, and shows each combo's prerequisites (I-09). Each passed its unit suite (3,772, 3,814, 3,821 and 3,833 tests) and the Docker E2E gate on push. The Game Changer count of a generated deck is still unchecked. SonarCloud, which is advisory, failed #1324's gate on duplicated lines in a test fixture and two issues in `CombosPanel.tsx`; `chore/sonar-combos-followup` is queued.
- 2026-11-10: #1315 files every run recorded in the playtest under a snapshot of the deck as saved, so the snapshot comparison receives the runs players record (I-07). #1317 keeps one row per command-zone slot, so a replaced commander no longer returns on reload (I-01). #1316 fixes the flaky i18n navigation E2E test (I-05). Each passed its unit suite (3,687, 3,743 and 3,665 tests) and the Docker E2E gate on push. Decks saved before #1317 can still hold extra commander rows.
- 2026-11-09: #1314 makes bulk edit save only the changed lines, in one transaction through `PATCH /api/decks/[id]/cards`; unchanged lines keep their printings, categories and notes (I-01). 3,691 unit tests across 361 files passed, and the Docker E2E gate passed on push. A printing typed in the text is still not applied (I-37).
- 2026-11-09: #1312 serves public decks from `GET /api/deck/[id]` through an explicit field allowlist, so owners' notes, budget, folder and settings no longer leave (I-08). #1313 opens the rules pages to signed-out visitors from one public-path list, marks empty commander listings `noindex` and answers impossible slugs with a 404 (I-28, I-34). Each passed its unit suite (3,673 and 3,677 tests) and the Docker E2E gate on push. The deck route's rate limit and the share-link route remain open.
- 2026-11-09: #1309 leaves Ctrl/Cmd+Z to the focused text field (I-04); #1297 restores the previous commander when its save fails (I-01); #1304 stops the Moxfield import impersonating moxfield.com, explains refusals and points to paste import (I-10). Each recorded its Reds, a full unit run (3,645, 3,515 and 3,530 tests) and the Docker E2E gate (74 + 8). With honest headers Moxfield refused both probes with HTTP 403; the supported route is the owner's decision.
- 2026-11-09: #1307 deals every copy, stops dealing Sideboard and Considering rows, and starts the commander in a command zone (I-07); on a 36-land list, opening hands with 0–1 land fall from 59.8% to 20.3%. #1305 reports AI replies cut off at the token cap and raises the suggestion cap to 4,096 tokens (I-02). #1303 gives stage-aware keep advice for Commander opening hands (I-07). Each passed its unit suite (3,630, 3,585 and 3,586 tests) and the Docker E2E gate (74 + 8).
- 2026-11-09: Documentation only. #1306 records merges #1111 to #1302 and recounts these metrics; #1308 adds I-30 to I-37 with their specs and section 10 of the competitive landscape. Both record Prettier and the Docker E2E gate (74 + 8) passing.
- 2026-11-09: #1302 keeps the pre-push E2E gate from blocking pushes that have no failing test. Concurrent runs on one machine now queue behind a lock instead of replacing each other's containers, and root-owned report folders are cleared without `sudo`. The two script tests were observed red; 3,540 unit tests across 348 files and the Docker E2E gate (74 + 8) passed. The flaky i18n onboarding race remains open.
- 2026-11-09: #1301 makes the playtest follow the London mulligan. Every mulligan draws a fresh seven, and the player chooses the cards to bottom; Commander, Brawl and Oathbreaker give the first mulligan free. This addresses the open I-07 scope that #1298 recorded. Red/Green per behavior; 3,555 unit tests across 345 files, typecheck, lint and the Docker E2E gate (74 + 8) passed. A per-session multiplayer toggle, stage-aware opening-hand advice and a browser check of the bottom-choice layout remain open.
- 2026-11-09: #1300 delivers I-28 slice 1: official bracket names and limits in the English and French picker, and official bracket rules in the copilot prompt. It adds 23 tests; 3,538 unit tests across 347 files and the Docker E2E gate (74 + 8) passed. Slice 2 remains open: shared bracket constants, the indicator's "Casual" label, the two-card-combo scoring rule and bracket 5. #1295 extends the same-Oracle commander check to card additions (I-03); 3,515 unit tests and the Docker E2E gate (74 + 8) passed.
- 2026-11-09: Documentation only. #1296 adds the sourced bracket-building guide and the I-28 spec, #1298 the opening-hand, mana-curve and play-style guide with its seeded simulator, and #1299 the I-29 cross-site deck index proposal. Each records typecheck, lint, the unit suite and the Docker E2E gate passing.
- 2026-11-08: #1292 names each warned card once across printings (I-03); 3,510 unit tests and the Docker E2E gate (74 + 8) passed on the third attempt, after an unrelated onboarding race. #1285 documents the 11 E2E Compose variables behind a drift test (I-05). #1286-#1288 replay three ungated automation fixes. #1284, #1289, #1293 and #1294 refresh the competitive analysis and add specs and initiatives I-14 to I-27; none enters Now. #1290 and #1291 promoted #1283 and #1289 to `main`.
- 2026-11-07: #1283 restores the previous partner when its save fails; 3,505 unit tests passed, and the Docker E2E gate (74 + 8) passed on the first commit. #1275 and #1276 restored playtest readability and fixed Sonar S2871. They were promoted to `main` under an owner-approved waiver while the editor E2E gate was red (#1277, #1278). #1279 then cleared the maintainability findings and repaired that gate: 3,501 unit tests and the full Docker suite passed without retries, and #1280-#1282 promoted it.
- 2026-11-06: The Lumen light/dark redesign (#1259, #1265-#1269), one card list for deck zones (#1263), cross-zone drag with keyboard and touch alternatives (#1264), bounded session and profile loading (#1271), audit fixes (#1260), helper refactors (#1261, #1262), the grid default (#1256), saving public decks (#1257) and editor E2E specs (#1258, #1270, #1274). Unit suites passed where recorded (3,439-3,478 tests), but most of these PRs were pushed with `SKIP_E2E=1` because Docker was unavailable, and without Sonar; #1279 restored the E2E gate. Promoted to `main` the same day (#1272, #1273).
- 2026-11-05: Guest deck creation stays local and the builder render loop is gone (#1231). Snapshot restores keep zones and notes and reload the editor (#1250, #1252); stale collection reloads (#1247), panel width (#1246) and hidden-deck vote tallies (#1251) are fixed; share tokens leave the logs and the production audit is clean (#1234, #1235). Imports (#1238, #1244, #1249), meta-source disclosure (#1236, #1242), French localization and keyboard access (#1232, #1233, #1237, #1239-#1241, #1243, #1245, #1253) and an honest landing page (#1248) complete the day. Unit suites reached 3,407 tests; Docker E2E (67 + 8) passed where run, and Sonar was unavailable without a token. Promoted to `main` on 2026-11-06 (#1254, #1255).
- 2026-11-04: I-13 deck library and workspace clarity (#1217-#1219, #1222, #1228), share-page noindex (#1220), pairing type in API exports (#1221), saved quantity edits (#1223), Archidekt secondary zones (#1226), description save recovery (#1229), USD labels (#1224, #1230), meta-source health (#1225) and Scryfall lookup latency (#1227). 3,385 unit tests and Docker E2E (66 + 8) passed where run.
- 2026-11-03: #1208 repaired the Docker Playwright image, unblocking the E2E gate that had been skipped since #1188. Also: route loading fallbacks (#1210, #1212-#1216), USD labels (#1194, #1196, #1209), a notification settings page (#1197), a 15-second Moxfield profile limit (#1199, #1200), save-indicator fixes (#1203, #1205), combo freshness (#1206), acquisition-intent hardening (#1207), home JSON-LD (#1211), a cross-platform Sonar launcher (#1201, #1202) and a dependency bump (#1193). Unit suites reached 3,370 tests.

## Latest product delivery

- 2026-11-02: Imports (#1161-#1163, #1170, #1183, #1189), recommendation provenance and meta disclosure (#1164, #1165, #1173, #1181, #1184, #1186, #1191), deck feedback (#1168, #1174, #1175, #1177, #1182), collection acquisition (#1166, #1171, #1179, #1185), locale formatting (#1167, #1178, #1190), loading limits (#1172, #1188, #1192), zone-tab drop targets (#1187), playtest evidence (#1169) and notification preferences (#1180), plus contract fixtures (#1158, #1176). Many PRs recorded focused tests with full suites still running, and two pre-existing provenance failures showed in several full runs; the full suite reached 3,359 tests by #1192. Docker E2E could not start from #1188 onward because the Playwright image lacked Corepack.
- 2026-10-31: Skeletons for shared decks and commander deck lists (#1149, #1150; 3,301 unit tests, SonarCloud Quality Gate OK, Docker E2E 66 + 8), and contract tests (#1151, #1156). Promoted to `main` through #1152-#1155.
- 2026-10-30: Deterministic warnings (#1133, #1134, #1142), blank commander IDs rejected (#1135), 15- and 30-second limits for snapshots, combos, rulings and meta (#1136-#1138, #1140, #1141), and latency logging on six routes (#1143-#1148). Each PR recorded 3,247-3,287 unit tests and a SonarCloud Quality Gate OK with zero project code smells; Docker E2E (66 + 8) passed for most. #1139 reconciled the roadmap.
- 2026-10-29: #1131 rejects same-Oracle commander pairs on create and update (37 focused route tests, full suite and build; SonarCloud Quality Gate OK with zero code smells). #1132 records profile mutation latency (3,245 unit tests).
- 2026-10-28: #1127 removed the remaining import-dialog complexity (3,241 unit tests and build) and was promoted through #1128 and #1129. #1130 recorded the shipped deterministic AI golden evaluations.
- 2026-10-28: #1123 addresses the one remaining main-branch Sonar code smell in the import dialog after #1122 reduced the count from 20 to one. The refactor preserved 11 focused tests; VPS TypeScript, lint, 3,241 unit tests and build passed, followed by green PR checks and zero open PR issues. QA approved this complementary fix; the main-branch count still requires a fresh analysis after promotion.
- 2026-10-28: #1117 keeps deck comparisons tied to the selected pair even when an earlier request finishes late; #1118 displays exact-printing copies still needed in the cross-deck acquisition plan. Their focused Red/Green tests, VPS TypeScript and lint passed. #1119 addressed the original 20 code-smell locations with behavior-preserving refactors; VPS TypeScript, lint, 3,238 unit tests and build passed, followed by green PR checks. All three were promoted through staging to main in #1121 and #1122. The larger I-08/I-06/I-05 scopes and the directional 30-50 active-iteration estimate remain open.
- 2026-10-28: #1110 delivers five focused I-03/I-04/I-06/I-10/I-11 refinements: companion legality grouping, locale-aware USD budget labels, known acquisition prices across decks, encoded public-profile usernames and case-insensitive HTML import deduplication. It also resolves a Sonar duplicate-name sorting finding. Focused Red/Green cycles, 3,238 VPS unit tests, typecheck, lint, build, Sonar, Docker E2E and PR checks passed. The broader initiatives remain open; approximately 30-50 small PR-sized iterations remain for active Now/Next work, excluding 11 conditional or parked scopes.
- 2026-10-27: #1108 hardens four I-03/I-04/I-06/I-10 boundaries: safe collection quantities, stable quantity-aware Game Changer warnings, split-card names before trailing comments and failed public-profile avatars. Focused Red/Green cycles, 3,232 VPS unit tests, typecheck, lint, build, Sonar, Docker E2E and PR checks passed. The parent initiatives remain open; the directional estimate is still 30-50 small PR-sized iterations for active Now/Next work, excluding 11 conditional or parked scopes.
- 2026-10-27: #1106 delivers four focused I-03/I-04/I-06/I-10 slices: stable duplicate-warning order, loaded-profile Moxfield pagination, cent-rounded acquisition CSV totals and simple split-card text imports. Red/Green tests, 3,227 VPS unit tests, typecheck, lint, build, Sonar, Docker E2E and PR checks passed. The four parent initiatives remain open; approximately 30-50 small PR-sized iterations remain for active Now/Next work, excluding 11 conditional or parked scopes.
- 2026-10-20: #1069 labels each pasted-list preview card with its destination zone before confirmation. English/French and locale-parity tests pass; VPS typecheck, lint, 3,178 unit tests and build passed, along with CI, SonarCloud, Vercel and the performance/accessibility audit. Docker E2E, exact-printing fidelity and QA promotion remain open.
- 2026-10-20: #1067 shows canonical-name duplicate decisions in pasted-list previews, including commander/main-deck repeats, without mutating the deck. Two focused Red/Green cycles; VPS typecheck, lint, 3,176 unit tests and build passed. CI, SonarCloud, Vercel and the retried performance/accessibility audit passed. Docker E2E, exact-printing fidelity and QA promotion remain open.
- 2026-10-20: #1065 checks pasted card names during preview and warns about unresolved names before deck mutation. Confirmation reuses the validated cards; text edits and dialog closure discard stale validation. Focused Red/Green; VPS typecheck, lint, 3,174 unit tests and build passed, as did CI, SonarCloud, Vercel and performance/accessibility checks. Docker E2E and QA promotion remain open; duplicate warnings followed in #1067, while exact-printing choices remain open.
- 2026-10-20: #1058 makes EDHREC recommendation add actions visible without hover, with a 40 px touch target and keyboard focus outline. Focused Red/Green; VPS typecheck, lint, 3,169 unit tests, build and 72 Docker E2E scenarios passed. CI, SonarCloud, Vercel and performance/accessibility checks passed. Integrated into `dev`; broader responsive polish and QA promotion remain open.
- 2026-10-20: #1056 displays already-owned copies on each missing-printing row in the collection acquisition plan. Focused Red/Green; VPS typecheck, lint, 3,168 unit tests, production build and 72 Docker E2E scenarios passed. CI, SonarCloud, Vercel and performance/accessibility checks passed. Integrated into `dev`; QA promotion and persistent acquire state remain open.
- 2026-10-20: #1054 shows each contributing deck's required copies in the collection acquisition plan, without changing ownership or aggregate purchase calculations. Focused Red/Green; VPS typecheck, lint, 3,168 unit tests, build and 72 Docker E2E scenarios passed. CI, SonarCloud, Vercel and the performance/accessibility audit passed. The Playwright Docker image now matches the 1.64.1 package. Integrated into `dev`; QA promotion and persistent acquire state remain open.
- 2026-10-20: #1052 labels each generated AI card rationale separately from Scryfall verification in English and French. Bilingual Red/Green; VPS typecheck, lint, 3,167 unit tests, build and all 72 Docker E2E checks passed. CI, SonarCloud, Vercel and the performance/accessibility audit passed. Integrated into `dev`; broader I-09 source separation and QA promotion remain open.
- 2026-10-20: #1050 adds a phase filter to the playtest action log, optionally within one turn. Switching turns clears the phase choice; stored actions and exports remain complete. Focused Red/Green; VPS typecheck, lint, 3,165 unit tests, build and all 72 Docker E2E scenarios passed. CI, SonarCloud, Vercel and the retried performance/accessibility audit passed. Integrated into `dev`; QA promotion is pending.
- 2026-10-19: #1045 adds a turn selector to the playtest action log. It filters visible actions and evidence, not the stored session or exports. Two observed Red/Green cycles plus a full-export regression; VPS typecheck, lint, 3,163 unit tests, build on retry and all 72 Docker E2E checks passed. QA approved; promoted through `staging` to `main` in #1046 and #1047.
- 2026-10-19: #1043 lets players cancel an action-log edit with Escape without saving its draft. Observed focused Red/Green; VPS typecheck, lint, 3,160 unit tests and production build passed. QA promotion remains pending.
- 2026-10-18: #1042 localizes playtest turn and phase labels plus human-readable exports for English and French. VPS typecheck, lint, 3,159 unit tests, build and Docker E2E passed. CI, SonarCloud and Lighthouse passed; Vercel failed and the user explicitly approved merging into `dev` despite it. QA promotion remains pending.
- 2026-10-18: #1040 lets players copy their playtest action log, confirms success and explains browser clipboard failures. Two focused Red/Green cycles; VPS typecheck, lint, 3,157 unit tests, build and all 72 Docker E2E checks passed. CI, SonarCloud, Lighthouse and Vercel passed before merge into `dev`; QA promotion remains pending.
- 2026-10-18: #1036 adds privacy-conscious timing/status logs for external Scryfall searches and server-side cache outcomes. VPS typecheck, lint, 3,154 unit tests, build and all 72 Docker E2E checks passed; all PR checks passed before merge into `dev`. Browser search logs are local to the browser, while cache logs appear in server logs. Profile and other Scryfall paths, plus QA promotion, remain open.
- 2026-10-18: #1034 records `GET /api/decks` status and duration without user identifiers. The full Docker pre-push suite passed in two phases (65 anonymous and 7 authenticated tests) on the VPS, alongside typecheck, lint, 3,145 unit tests and build. All PR checks passed before merge into `dev`; profile and Scryfall observability and QA promotion remain open.
- 2026-10-18: #1031 adds Docker-backed Playwright coverage for searched-card addition and reload. Focused E2E passed (4 tests, including warmup), as did VPS typecheck, lint, 3,144 unit tests, build, and all PR checks. Other add/recovery E2E variants remain open; QA promotion remains pending.
- 2026-10-18: #1029 adds Docker-backed Playwright coverage for a rejected Sideboard-to-Considering save, including visible error, retained API zone, and reload recovery. Focused E2E passed (3 tests, including warmup), as did VPS typecheck, lint, 3,144 unit tests, build, and all PR checks. Add-flow and broader recovery E2E remain open; QA promotion remains pending.

- 2026-10-18: #1027 suppresses obsolete card-move error feedback after the card is removed while keeping recovery for cards still in the deck. The focused test failed before the fix; VPS typecheck, lint, 3,144 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Broader concurrent mutation ownership, Docker E2E and QA promotion remain open.
- 2026-10-17: #1025 suppresses obsolete card-move error feedback after a deck is removed while keeping recovery for existing decks. The focused test failed before the fix; VPS typecheck, lint, 3,143 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Broader concurrent mutation ownership, Docker E2E and QA promotion remain open.
- 2026-10-17: #1023 exposes unresolved names after a pasted decklist import, while keeping the cards that resolved successfully. The focused name-resolution test failed before implementation; VPS typecheck, lint, 3,142 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Exact-printing and category round trips, Docker E2E and QA promotion remain open.
- 2026-10-17: #1021 localizes strategy and bracket names/descriptions in the deck creation wizard without changing their selected values. Two separate French UI tests were observed red before implementation. VPS typecheck, lint, 3,141 unit tests and production build passed; CI, SonarCloud, Lighthouse and Vercel passed before merge into `dev`. Docker E2E and QA promotion remain pending.

- 2026-10-17: #1019 localizes accessible color names and tooltips in the deck creation wizard while retaining the mana symbols and color-selection behavior. The French accessible-name test was observed red. VPS typecheck, lint, 3,139 unit tests and production build passed; CI, SonarCloud, Lighthouse and Vercel passed before merge into `dev`. Docker E2E and QA promotion remain pending.

- 2026-10-17: #1017 localizes the deck creation wizard's budget choices using existing English and French catalogs while preserving USD limits. Its French label test was observed red. VPS typecheck, lint, 3,138 unit tests and production build passed; CI, SonarCloud, Lighthouse and Vercel passed before merge into `dev`. Docker E2E and QA promotion remain pending.

- 2026-10-17: #1015 uses the active locale to format AI suggestion impact mana values and USD prices, with no currency conversion. Two observed focused Red/Green cycles; VPS typecheck, lint, 3,137 unit tests and build passed. CI, SonarCloud, Lighthouse and Vercel passed. Other regional formatting, Docker E2E and QA promotion remain open.
- 2026-10-17: #1013 bounds stalled collection loading to 15 seconds, gives an initial failure a localized retry instead of a false empty state, and keeps cached cards visible with a refresh warning. Focused Red/Green cycles; VPS typecheck, lint, 3,135 unit tests and build passed. CI, SonarCloud, Lighthouse and Vercel passed. Profile latency, Docker E2E and QA promotion remain open.
- 2026-10-17: #1011 ends the endless My Decks skeleton for signed-out visitors after session resolution, while retaining it for pending sessions and authenticated deck fetches. The focused regression test failed before implementation; VPS typecheck, lint, 3,131 unit tests and build passed. CI, SonarCloud, Lighthouse and Vercel passed. Profile latency, Docker E2E and QA promotion remain open.
- 2026-10-17: #1009 replaces initial builder loading text with an accessible editor-shaped skeleton in English and French. The focused test failed before implementation; VPS typecheck, lint, 3,130 unit tests and build passed. CI, SonarCloud, Lighthouse and the final Vercel preview passed. Profile latency, other loading states, Docker E2E and QA promotion remain open.
- 2026-10-17: #1007 keeps category editing available when the Main list is grouped by mana value or color. The focused test failed before implementation; VPS typecheck, lint, 3,128 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Other mobile drag alternatives, Docker E2E and QA promotion remain open.
- 2026-10-17: #1005 adds accessible category editing beneath Main-grid cards, without changing views or dragging. The focused test failed before implementation; VPS typecheck, lint, 3,127 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Other mobile drag alternatives, Docker E2E and QA promotion remain open.
- 2026-10-17: #1003 keeps Main-grid moves to Sideboard and Considering and card removal visible on touch devices, with larger targets. Two focused tests failed before their respective changes; VPS typecheck, lint, 3,126 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Other mobile drag alternatives, Docker E2E and QA promotion remain open.
- 2026-10-17: #1001 adds both legal move destinations to secondary-zone cards in grid view and keeps grid/list move controls visible on touch devices. Three focused tests failed before their respective changes; VPS typecheck, lint, 3,124 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Other mobile drag alternatives, Docker E2E and QA promotion remain open.
- 2026-10-16: #999 adds a touch-friendly category selector to categorized deck cards and persists the choice through the existing deck store action. The focused component test failed before implementation; VPS typecheck, lint, 3,121 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Other mobile drag alternatives and QA promotion remain open.
- 2026-10-16: #997 makes category reorder handles keyboard-focusable and enables dnd-kit keyboard sorting in the deck editor. The focused test failed before implementation; VPS typecheck, lint, 3,120 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Mobile alternatives for remaining drag actions and QA promotion remain open.
- 2026-10-16: #995 bounds stalled acquisition-plan loading to 15 seconds and reveals the existing localized retry action on timeout, while preserving cancellation on panel close or filter changes. The focused test failed before implementation; VPS typecheck, lint, 3,119 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Other loading ownership and QA promotion remain open.
- 2026-10-16: #993 keeps real public-deck 404s distinct from temporary API, network and invalid-response failures, which now reach the existing retryable route error. Public-deck loading is bounded to 15 seconds. Observed Red/Green cycles; VPS typecheck, lint, 3,118 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Authentication latency, broader loading ownership and QA promotion remain open.
- 2026-10-16: #991 adds a localized and accessible route-level loading skeleton for public decks, sharing the visual fallback with public profiles. Two observed Red/Green cycles plus a semantic-status correction; VPS typecheck, lint, 3,113 unit tests and build passed. CI, SonarCloud, Lighthouse and Vercel passed; Sonar new-code duplication was 0%. Other route loading states, cached data and QA promotion remain open.
- 2026-10-16: #989 distinguishes unavailable public profiles from missing users and bounds the API fetch to 15 seconds. The existing localized route error offers retry. Two observed Red/Green cycles; VPS typecheck, lint, 3,111 unit tests and build passed, as did CI, SonarCloud, Lighthouse and Vercel. Authentication latency, the underlying profile API and QA promotion remain open.
- 2026-10-16: #987 adds a localized and accessible route-level loading skeleton for public profiles. Typecheck, zero-warning lint, 3,108 unit tests, production build, CI, SonarCloud, Lighthouse and Vercel passed before merge into `dev`. Cached profile data, other loading states and QA promotion remain open.
- 2026-10-16: #984 ignores superseded deck-list responses, and #985 warns with a localized retry when cached decks remain visible after a failed refresh. Both were merged into `dev` after CI, SonarCloud, Lighthouse and Vercel passed. VPS validation covered typecheck, lint, 3,105 unit tests and a production build for #985. Initial loading ownership, profile latency and QA promotion remain open.

- 2026-10-15: #978 adds an optional owned-only filter to the printing selector used during direct deck additions. The default remains all editions; normal and foil ownership both count, an empty filter explains the result, and no printing is chosen automatically. Three observed Red/Green cycles; VPS validation: TypeScript, lint, 3,101 unit tests, build and 69 Docker E2E scenarios passed. Automatic owned-printing matching during imports remains open; QA promotion is separate.

- 2026-10-15: #976 adds an explicit individual-deck loading error and retry to direct builder navigation, preventing the lightweight listing stub from appearing as an empty editor. Observed Red/Green and a 503-to-retry browser regression; VPS validation: TypeScript, lint, 3,099 unit tests, build and 69 Docker E2E scenarios passed. SonarCloud public issue search showed zero open issues. Broader initial loading ownership and profile latency remain open; QA promotion is separate.

- 2026-10-15: #974 distinguishes failed builder deck-list loading from a genuinely missing deck and offers a localized retry. Observed Red/Green; VPS validation: TypeScript, lint, 3,097 unit tests, build and 68 Docker E2E scenarios passed. SonarCloud showed zero open issues and all PR checks passed. Integrated into `dev`; individual deck-fetch errors, initial loading ownership and QA promotion remain open.

- 2026-10-10: #955 and #956 restore the Sonar reliability baseline and simplify 23 maintainability findings. The report moved from 120 open issues to 65, with zero bugs and a green Quality Gate. Both PRs passed CI and full VPS validation; no local tests/builds, new rule suppression or new coverage exclusion. Remaining findings are tracked in [Sonar status](../engineering/sonar-status.md). Integrated into `dev`, pending QA promotion.

- 2026-10-10: #953 fixes premature completion in URL imports, existing-card quantity additions and deck activation for imports, forks and the AI wizard. Observed Red/Green regression; VPS validation: 3,074 unit tests across 274 files, typecheck, lint, production build and 66 Docker E2E scenarios passed. CI, performance and Vercel passed. Sonar CI remains blocked before analysis by HTTP 403; no green quality gate is claimed. Integrated into `dev`; QA promotion is pending.

- Added [Fix History](fix-history.md), a dated register of conventional fix commits since project inception, generated from Git evidence with an explicit source snapshot. It separates historical commits from open follow-ups and does not infer QA or deployment status. Regeneration runs on the VPS.

- Bulk removal and manual bracket completion preserve each other's pending save activity (#947). Two observed Red/Green cycles cover both completion orders. VPS: 3,073 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker E2E passed 66 scenarios. CI, performance and Vercel passed. Sonar HTTP 403 before analysis. Other action combinations, mutation ownership and promotion beyond dev remain open.

- Overlapping bulk removal batches retain save activity until all batches finish (#945). Observed Red/Green. VPS: 3,071 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker E2E passed 66 scenarios. CI, performance and Vercel passed. Sonar HTTP 403 before analysis. Cross-action activity, overlapping recovery ownership and promotion beyond dev remain open.

- Bulk removals ignore identifiers absent from the active deck; entirely stale selections are a no-op (#943). Observed Red/Green plus no-op characterization. VPS: 3,070 unit tests across 274 files, TypeScript, lint and build passed. Initial E2E: 64 passed and two authenticated deck-list failures; a fresh full run passed all 66 without assertion changes, retries or bypass. CI, performance and Vercel passed. Sonar HTTP 403 before analysis. Intermittent loading/session failure is not claimed fixed; cross-batch ownership and promotion beyond dev remain open.

- Repeated card identifiers within a bulk removal now produce one request per card (#941). Observed Red/Green. VPS: 3,068 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker E2E passed 66 scenarios. CI, performance and Vercel passed. Sonar failed before analysis with HTTP 403. Cross-batch ownership and promotion beyond dev remain open.

- Bulk removal failures now produce one retry notification per completed batch rather than one per rejected card, preserving per-card recovery and deleted-deck suppression (#939). Observed Red/Green. VPS: 3,067 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker E2E passed 66 scenarios. CI, performance and Vercel passed. Sonar failed before analysis with HTTP 403. Overlapping removal ownership and promotion beyond dev remain open.

- Rejected bulk removals preserve relative card order even when failures finish out of order, without restoring successful removals (#937). Observed Red/Green plus reverse-order characterization. VPS: 3,066 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker E2E passed 66 scenarios. CI, performance and Vercel passed. Sonar failed before analysis with HTTP 403. Overlapping removal recovery, aggregate failure feedback and promotion beyond dev remain open.

- Rejected bulk card removals restore only failed cards with original zone and quantity, retaining successful removals and leaving deleted decks absent (#935). Observed Red/Green plus deletion characterization. VPS: 3,064 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker E2E passed 66 scenarios. CI, performance and Vercel passed. Sonar failed before analysis with HTTP 403. Original ordering, overlapping recovery, aggregate error feedback and promotion beyond dev remain open; bulk undo behavior is unchanged.

- Overlapping manual bracket saves retain the compact activity indicator until all requests finish, including failures (#933). Observed Red/Green plus passing failure characterization. VPS: 3,062 unit tests across 274 files, TypeScript, lint and build passed. First E2E run: 63 passed, authentication socket hang up, two not run; a fresh full run passed all 66 scenarios without retries or bypass. CI, performance and Vercel passed. Sonar HTTP 403 before analysis. Cross-action accounting, server ordering and promotion beyond dev remain open; intermittent authentication failure is not claimed fixed.

- Rejected manual bracket overrides or returns to automatic calculation restore the previous displayed setting when the attempted value remains current, with retry feedback; different newer settings and deleted decks are preserved (#931). One observed Red/Green cycle plus three passing characterization tests. VPS: 3,060 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker Playwright passed 66 scenarios. CI, performance and Vercel passed. Sonar failed before analysis with HTTP 403. General write serialization, repeated values, confirmed-baseline recovery and promotion beyond dev remain open.

- Rejected budget saves or clears restore the prior displayed budget when the attempted value remains current and show retry feedback, preserving a different newer budget and leaving deleted decks absent (#929). One observed Red/Green cycle plus passing characterization. VPS: 3,056 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker Playwright passed 66 scenarios with diagnostic logging and unchanged exclusions. CI, performance and Vercel passed. Sonar HTTP 403, general budget serialization, repeated values, confirmed-baseline recovery and promotion beyond dev remain open.

- Rejected target bracket saves restore the prior displayed target when the attempted value remains current and show retry feedback, preserving a different newer target and leaving deleted decks absent (#927). One observed Red/Green cycle plus passing characterization. VPS: 3,053 unit tests across 274 files, TypeScript, lint and build passed; full blocking Docker Playwright passed 66 scenarios with diagnostic logging and unchanged exclusions. CI, performance and Vercel passed. Sonar HTTP 403, general target serialization, repeated values, confirmed-baseline recovery and promotion beyond dev remain open.

- Failed deck renames restore the prior displayed name when the attempted name remains current and show a retry notification; different newer names and deleted decks are preserved (#925). One observed Red/Green cycle plus passing characterization. VPS: 3,050 unit tests across 274 files, TypeScript, lint and build passed. Full Docker Playwright: 66 passed with diagnostic logging and unchanged exclusions. CI, performance and Vercel passed. Sonar HTTP 403, general rename serialization, repeated identical names, confirmed-baseline recovery and promotion beyond dev remain open.

- Failed manual deck refresh now asks the player to retry while preserving the current deck; late failure after deletion is silent (#923). Two observed Red/Green cycles. VPS: 3,048 unit tests across 274 files, TypeScript, lint and build passed. Full blocking Docker E2E eventually passed 66 scenarios after two authentication setup failures; the intermittent server outage remains unresolved and evidence is retained. CI, performance and Vercel passed. Sonar HTTP 403, dedicated visual retry states and promotion beyond dev remain open.

- Save refresh responses no longer recreate a deck deleted while the request was pending or announce misleading success; rejected deletion still allows refresh (#921). One observed Red/Green cycle plus passing rejection and feedback characterization. VPS: 3,046 unit tests across 274 files, TypeScript, lint and production build passed. Docker Playwright: 66 scenarios passed with existing exclusions. CI, performance and Vercel passed. Sonar HTTP 403, broader stale-response ownership and promotion beyond dev remain open.

- Late undo completion for a deleted deck no longer displays misleading success feedback or recreates the deck (#919). One observed Red/Green cycle and supplementary restoration characterization. VPS: 3,044 unit tests across 274 files, TypeScript, lint and build passed. Docker Playwright: 66 scenarios passed with existing exclusions. CI, performance and Vercel passed. Sonar HTTP 403, broader mutation ownership and promotion beyond dev remain open.

- Failed in-flight undo additions/removals do not resurrect retry entries after their original deck has been deleted (#917). Two separate observed Red/Green cycles; VPS validation passed 3,042 unit tests across 274 files, TypeScript, lint and build. Docker Playwright passed 66 scenarios with existing exclusions. CI, performance and Vercel passed. Sonar HTTP 403, successful late responses, unloading races and promotion beyond dev remain open.

- Successful deck deletion removes only its undo entries, so other decks' undo stays usable; rejected deletion preserves state (#915). One observed Red/Green cycle and an additional rejected-deletion regression. VPS: 3,040 unit tests across 274 files, TypeScript, lint and build passed. Docker Playwright: 66 scenarios passed after disambiguating existing zone selectors, with unchanged external/performance exclusions. CI, performance and Vercel passed. Sonar HTTP 403, concurrent delete/undo ownership and promotion beyond dev remain open.

- Failed individual deck opening displays a retry error notification without creating a fake empty deck (#911). Red observed before implementation. VPS validation passed 3,038 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Dedicated visual error/retry states, Sonar HTTP 403 and deferred Docker E2E remain open.

- Individual server deck fetches now stop waiting after 15 seconds, including JSON reading; guest decks remain local (#909). Red observed before implementation. VPS validation passed 3,037 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and broader loading/retry work remain open.

- Ambiguous legacy name-only undo no longer deletes an arbitrary printing: cards and the action are preserved, with an error (#907). Red observed before implementation. VPS validation passed 3,036 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and broader undo concurrency remain open.

- Undo additions prioritize the recorded card ID over an earlier same-name printing, preserving other editions (#905). Red observed before implementation. VPS validation passed 3,035 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and legacy fallback ambiguity remain open.

- Undo additions/removals retain their action when the original deck is unloaded and ask the player to open it, without issuing server mutations (#901). Both regressions failed before implementation. VPS validation passed 3,034 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and broader undo concurrency remain open.

- Obsolete removal undo no longer duplicates an already present saved card or issues another addition request; current zone/quantity are preserved (#899). Red observed before implementation. VPS validation passed 3,032 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and broader undo concurrency remain open.

- Undo removal uses the original printing identifier and adopts the returned saved row identifier, retaining zone/quantity and enabling subsequent removal (#897). Both regressions failed before implementation. VPS validation passed 3,031 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and broader undo concurrency remain open.

- Failed undo removals roll back the unsaved restored card, retain the retry action and display an error instead of success (#895). Red observed before implementation on the VPS; 3,029 tests across 274 files, TypeScript, lint and build passed there. CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and concurrent undo/mutation ownership remain open.

- Failed undo of a card addition restores the card with its zone and quantity, retains the retry action and shows an error rather than success (#893). Red observed on the VPS; 3,028 tests across 274 files, TypeScript, lint and build passed there. CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and broader undo concurrency/ordering remain open.

- Undo additions/removals now targets the recorded deck after a deck switch instead of modifying the current deck (#891). Both regressions failed before implementation. VPS validation passed 3,027 tests across 274 files, TypeScript, lint and build; CI, performance and Vercel passed. Sonar HTTP 403, deferred Docker E2E and broader undo failure/concurrency remain open.

- Rejected removals restore the card before surviving original successors, preserving concurrent successful removals and their undo entries (#889). Red observed on the VPS; 3,025 tests across 274 files, TypeScript, lint and build passed there. CI, performance and Vercel passed. Sonar HTTP 403, Docker E2E and wider removal concurrency remain open.

- Rejected card removals restore the card with its zone and quantity, remove only the failed operation's undo entry and ask the player to retry (#887). Red observed before implementation on the VPS; all 3,024 tests across 274 files, TypeScript, lint and build passed there. CI, performance and Vercel passed. Sonar HTTP 403, Docker E2E and wider remove/undo concurrency remain open.

- Rapid category saves execute in order per card and recover the last confirmed value after failed edits (#882). Two Red regressions observed on the VPS; 3,023 tests across 274 files, TypeScript, lint and build passed there. CI passed after rerunning a transient Next.js font-loader failure; performance and Vercel passed. Sonar HTTP 403 and Docker E2E remain unresolved. Broader mutation recovery remains open.

- Failed category edits restore the previously displayed category if the attempted value is still current and show a retry error (#880). Red observed on the VPS; 3,021 unit tests across 274 files, TypeScript, lint and build passed there. CI, performance and Vercel passed. Sonar fails before analysis with HTTP 403. Rapid category-edit serialization, broader save recovery and Docker E2E remain open.

- Quantity, note and zone saves keep the compact indicator visible while any of these tracked writes remain pending (#877, #878). Red regressions observed before implementation; 3,020 unit tests across 274 files, TypeScript, lint and build passed on the VPS. GitHub CI, performance and Vercel passed. The inherited high-severity source-map-js dependency was patched and the production audit passed. Sonar still fails before analysis with HTTP 403; Docker E2E and broader mutation activity remain open.

- Editor save activity now remains visible across concurrent zone moves and overlapping card-note writes (#870, #874). Failed notes restore their confirmed text without reverting a successful zone move. Red observed on VPS; final #874 validation passed all 3,017 tests, TypeScript, lint and build there, plus GitHub CI, performance and Vercel. Sonar failed before analysis with HTTP 403; Docker E2E remains deferred.

- Card-note writes are serialized per card and recover the last confirmed note after failed rapid edits (#872). Two regressions failed before implementation; VPS focused/full tests, TypeScript, lint and build passed, followed by GitHub CI, performance and Vercel. Broader mutation recovery and undo remain open.

- Bulk zone moves restore each failed card to its confirmed zone while keeping successful moves (#871). Red observed on the VPS; all 3,013 tests, TypeScript, lint and build passed there. GitHub CI, performance and Vercel passed; Sonar failed before analysis with HTTP 403. Docker E2E remains deferred.

- Downloaded text imports accept case-insensitive trailing edition codes without changing commander roles, quantities or secondary zones (#869). Red observed on the VPS; all 3,012 tests, TypeScript, lint and build passed there. CI passed after rerunning a transient font-loader failure; exact-printing restoration remains outside scope.

- Package application now respects each reviewed row instead of admitting all rows sharing a ready Scryfall ID (#861). A blocked duplicate row cannot bypass copy limits through another ready row. The API regression failed before implementation; all 12 package API tests and all 3,004 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Downloaded plain-text decklists retain lines with uppercase X quantity markers, preserving commander roles, quantities and secondary zones (#867). The regression failed before implementation; all 24 parser tests and all 3,008 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Import previews detect duplicate lines whose front-face and full names resolve to the same canonical Scryfall name (#865). First imported spelling, rows, quantities and zones remain unchanged; unresolved names retain the existing normalization. The regression failed before implementation; all seven focused tests and all 3,007 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Rejected package rows no longer consume copy capacity and block later valid additions (#863). Existing deck quantities and ready rows still count toward the same limits. Two regressions failed before implementation; all 21 focused tests and all 3,006 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Card packages enforce a one-copy limit for cards whose canonical Scryfall format legality is restricted (#859), combining package and existing deck quantities without misclassifying a single copy as banned. Two regressions failed before implementation; all 14 focused tests and all 3,003 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Card package preview and application now use canonical Scryfall Oracle text for the existing multiple-copy exception policy (#854). Stored author text cannot bypass copy limits; missing Oracle text retains format defaults. The policy ceiling remains 99 copies. The canonical-exception regression failed before implementation; the forged-metadata regression passed. All 11 focused tests and all 2,998 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Reusable card packages now enforce existing format copy limits outside singleton formats too (#852), combining existing deck quantities and different package printings. Basic lands and named capped-copy exceptions retain their existing behavior. Both regressions failed before implementation; all seven package tests and all 2,996 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred. Oracle-text unlimited-copy exceptions remain separate scope.

- Card package previews and application honor existing named capped-copy exceptions in singleton formats (#850). Quantities already in the deck and across package printings are combined; ordinary singleton, basic-land, banned-card and color-identity checks are preserved. Both regressions failed before implementation; all five package tests and all 2,994 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred. Oracle-text unlimited-copy exceptions and non-singleton copy limits remain separate scope.

- URL import previews group equivalent missing-name warnings using the existing name normalization (#848). First spelling and order are preserved; imported quantities, zones and duplicate-line decisions are unchanged. The focused regression failed before implementation; all 2,992 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Deck CSV exports quote carriage returns in card names and metadata without removing their content or changing the schema (#846). Three regressions failed before implementation; all 2,991 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred. Spreadsheet-client import remains unverified.

- Downloaded plain-text imports recognize colon-terminated sections, including counted and commented headings (#844), preserving commander, partner, Sideboard and Considering roles. Both regressions failed before implementation; all 2,988 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred. Printing resolution and external category fidelity remain open.

- Simple and full deck CSV exports now retain Scryfall printing IDs and application categories in trailing columns (#842). Missing printing IDs stay blank, never replaced with internal IDs. Both regressions failed before implementation; all 2,986 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred. CSV reimport and external-tool category mapping remain open.

- Simple and full deck CSV exports include each card's zone in a trailing column (#840). Existing columns, quantities and export scope are unchanged; CSV reimport and command-zone rows are not added. Both regression tests failed before implementation; all 2,984 tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Exported card counts and type percentages now account for quantities rather than distinct rows (#838). The existing export scope and price totals are unchanged. Both quantity regressions failed before implementation; all 2,982 unit tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- Downloaded plain-text decklists now accept CR, CRLF and LF line endings without losing commander, quantities, sideboard or Considering cards (#836). The CR regression failed before implementation; all 2,980 unit tests across 274 files, TypeScript, lint and build passed on the VPS only. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred. Exact printing and category round trips remain open.

- The meta-history panel ignores responses superseded by a newer request or reset, including late failures. Three deterministic regressions failed before implementation; all 2,977 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Request cancellation and timeouts remain separate scope; Docker E2E remains deferred.

- Meta trend bounds now use retained, deduplicated card values rather than discarded duplicate entries. The regression failed before implementation with a -0.85 disappearance bound instead of -0.05; all 2,974 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Broader trend disclosure remains open; Docker E2E remains deferred.

- Plain-text card notes now use an explicit comment prefix on every line, including CRLF, LF and CR line endings. Notes resembling card quantities or zone headings cannot alter the deck structure during text reimport. The regression failed before implementation; all 2,973 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Saved notes remain unchanged; note rehydration is not added. Docker E2E remains deferred.

- Meta trends no longer infer inclusion changes from an empty baseline or current snapshot. The existing unavailable-report state is returned because an empty response supplies no observed cutoff. Both regression cases failed before implementation; all 2,972 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Broader trend disclosure remains open; Docker E2E remains deferred.

- The Moxfield text exporter now retains companion and secondary-zone sections without changing saved deck data. A sociable export/import regression failed before implementation and now preserves commander, partner, companion and zone quantities. All 2,971 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Live Moxfield comment-header compatibility remains unverified; Docker E2E remains deferred.

- Arena exports now retain the selected companion and include it in the exported sideboard without adding another copy when already present or mutating the saved deck. The two companion regression tests failed before implementation; text reimport preserves companion metadata and zone quantities. All 2,970 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Live Arena client import remains unverified; Docker E2E remains deferred.

- User initialization now keeps its eight-second deadline active while reading and validating the response body. A response that sends headers but stalls its body no longer leaves onboarding and collection initialization pending indefinitely. User-scoped request deduplication remains unchanged. The streaming-body regression test failed before implementation; all 2,968 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Database latency remains separate scope; Docker E2E remains deferred.

- Archidekt exports no longer promote Sideboard or Considering cards into Mainboard or inflate its count. Commander, partner and category tags remain unchanged. The regression test failed before implementation; all 2,967 unit tests, TypeScript, lint and production build passed on the personal VPS. GitHub CI, Lighthouse and Vercel passed; SonarCloud failed before analysis with HTTP 403. Dedicated Archidekt secondary-zone export remains open. Docker E2E remains deferred.

- The EDHREC missing-card filter now announces when all popular cards are already in the deck instead of displaying a blank panel. Removing the filter restores the list. The component regression test failed before the fix; 2,966 unit tests, TypeScript, lint and production build passed on the VPS. GitHub CI, Lighthouse and Vercel passed. SonarCloud failed before analysis with HTTP 403; Docker E2E remains deferred.

- EDHREC popular-card recommendations now rank the top 20 by observed inclusion across source categories instead of taking the first category's entries. The regression test failed before implementation; all 2,965 unit tests, TypeScript, lint and production build passed on the personal VPS. GitHub CI, Lighthouse and Vercel passed. SonarCloud returned HTTP 403 before analysis; Docker E2E was not run. High-synergy recommendations remain a separate roadmap item.

- Shopping-list buy-later choices now survive reopening in the same browser, scoped to the signed-in owner and deck. Buy-now totals and exports still exclude deferred printings; collection ownership is unchanged. One focused test failed before implementation. On the VPS, 2,964 unit tests, TypeScript, lint and production build passed; GitHub CI, Lighthouse and Vercel passed. SonarCloud returned HTTP 403 before analysis and Docker E2E was not run. Cross-device acquisition state and proxy tracking remain open.

- Ten import-fidelity increments now preserve Unicode names, smart-apostrophe lookups, commented and colon-terminated paste sections, set-only suffixes, count-labelled URL sections, scheme-less supported URLs, and distinct EDHREC average cards. Previews also disclose normalized duplicate lines and repeated commanders. Each focused test failed before its fix; the integrated `dev` passed 2,962 unit tests, TypeScript, lint and production build on the personal VPS. The isolated VPS build logged a sitemap database diagnostic because `DATABASE_URL` is absent there. All ten PRs passed CI, Lighthouse and Vercel; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run. Exact-printing/category round trips and localized-name resolution remain open.
- Deck-list requests now abort after 15 seconds rather than leaving loading active indefinitely; the existing failure and retry UI can recover. Profile loading remains open in I-04. The regression test failed before implementation; all 2,950 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The collection acquisition plan now links each missing printing to the player's contributing decks, making its cross-deck needs actionable without changing ownership or costs. The focused test failed before implementation; all 2,949 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- URL import previews now disclose Scryfall-unresolved card names before the player confirms a partial import, without falsely warning on valid front-face names of double-faced cards. The focused test failed before implementation; all 2,949 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The collection acquisition plan now shows each missing printing's known-price subtotal or an explicit unavailable-price message in its row. Overall cost remains a known-price subtotal, not a complete quote. The focused test failed before implementation; all 2,948 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The shared printing selector now prioritizes exact owned editions and shows regular-plus-foil quantities, without silently changing the player's current selection. The focused test failed before implementation; all 2,947 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- Players can now filter the read-only collection acquisition plan to one of their decks or return to all decks; the summary and CSV follow the selection, and foreign deck IDs are rejected. Route and component tests failed before implementation; all 2,945 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- Collection cards now show the signed-in player's decks that use the exact printing, with zone, quantity and a deck link. Usage loads only when requested and remains read-only. Route and component tests failed before implementation; all 2,942 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The cross-deck acquisition plan now exports a generic CSV containing only missing quantities, printing IDs and known prices. This does not yet link to regional sellers or preserve collection condition/finish choices. The focused export test failed before implementation; all 2,937 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The collection page now offers an on-demand, read-only acquisition plan across all owned decks. Players can see missing copies, contributing decks, a known-price subtotal, and unpriced copies, then refresh or retry without mutating ownership. The focused component test failed before implementation; all 2,936 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The private acquisition-plan API combines the signed-in player's deck requirements and owned printing quantities into a read-only list of missing copies. Persistent acquire state remains open. The focused route test failed before implementation; all 2,933 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The deck shopping list now lets players defer missing printings for later in the current session. The buy-now subtotal, copied list and CSV exclude deferred cards; the deck and collection remain unchanged. Persistent acquisition state and proxy tracking remain roadmap work. Two focused tests failed before implementation; all 2,931 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- EDHREC feed validation now rejects malformed or missing card lists rather than caching them as empty recommendations. Explicitly empty lists and 404s still remain valid empty results; the meta route can serve stale cache after a malformed response. Focused tests failed before the fix; all 2,928 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- Deck collection and shopping-list cost summaries now count unpriced missing copies separately, show only the known-price subtotal, and say when no price is available instead of showing a misleading zero-dollar estimate. Three focused tests failed before implementation; all 2,926 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis and Docker E2E was not run.
- The deck collection sidebar no longer removes globally owned copies through an ambiguous Reset button. It links to collection management for deliberate inventory edits. The regression test failed before the fix; all 2,923 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed. SonarCloud still returns HTTP 403 before analysis; Docker E2E was not run.
- EDHREC recommendation rows now show validated per-card sample counts alongside inclusion percentages when the source provides them. Invalid counts are omitted; no sampling date range is inferred. Red-to-green tests, all 2,924 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed. SonarCloud still returns HTTP 403 before analysis; Docker E2E was not run.
- Card printing changes now restore the previous printing after a network failure or rejected save, preserving the card's quantity and zone and showing an error toast. Both new tests failed before implementation. All 2,887 unit tests, TypeScript, lint and production build passed on the personal VPS; CI, rerun Lighthouse and Vercel passed. SonarCloud returned HTTP 403 before analysis, and Docker E2E was not run.
- MTGO XML export now escapes reserved characters in card names, so generated files parse correctly and preserve the original names. The focused test failed before implementation; 2,886 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud returned HTTP 403 before analysis. Docker E2E was not run for this slice.
- MTGO XML export now preserves sideboard quantities and excludes Considering cards from the playable deck. The focused test failed before the change; 2,885 unit tests, TypeScript, lint and production build passed on the personal VPS. CI, Lighthouse and Vercel passed; SonarCloud still fails with HTTP 403 before analysis. Docker E2E was not run for this slice.
- Plain-text deck export, import and bulk edit now preserve the partner, companion, sideboard and Considering zones with their quantities. Bulk edit rejects unresolved names before clearing the deck, resets stale client state before rebuilding, and reloads the full saved deck afterward. External-format printing and category fidelity remains open work.
- Validation for this batch ran on the personal VPS: 2,884 unit tests, TypeScript, ESLint, production build and dependency audit passed. Docker E2E was not run because its configured host database port 5433 is occupied by another VPS service; no service was changed.
- Deck owners can save reusable card packages, browse their private packages, and preview legal additions before applying them. Package metadata is reverified against Scryfall at preview and apply time so forged legality or color identity cannot bypass deck checks.
- Goldfish playtests now summarize cards drawn, mana produced and additional cards seen for each turn, with readable and versioned JSON exports.
- The production dependency audit reports no known vulnerabilities. SonarCloud analysis remains blocked by an HTTP 403 token response; local `pnpm sonar` is blocked by the missing Linux Rollup optional binary in WSL. E2E was not rerun locally.
- AI recommendations now separate verified hard legality failures from optional strategic advice. Off-color and Commander-illegal cards retain an explanation but cannot be selected, including inside alternative recommendations.
- Reviewed AI deck changes now include a deterministic before/after comparison for card count, average mana value and known card value. The preview flags unverified, off-color and Commander-illegal additions rather than presenting incomplete evidence as certain.
- Signed-in users can now organize owned decks in private folders, filter their library, rename or safely delete folders, and move up to 100 selected decks at once. Folder deletion returns affected decks to Unfiled without changing ownership.
- Signed-in community members can now report public decks for spam, harassment, illegal content or another reason directly from the deck page. Owners and anonymous visitors do not see the action; moderator review UI remains open roadmap work.
- Goldfish sessions now maintain a chronological, editable and undoable action log for engine events plus manual actions such as mana production. Players can export the session by turn as readable text or a versioned JSON contract; aggregate cards-seen summaries remain separate roadmap work.
- Goldfish sessions now provide the deck's detected tokens and emblems, independent card copies, existing permanent counters, and unbiased d6/d20 rolls. All generated objects and rolls remain session-only, support undo/reset, and never mutate the saved decklist.
- Public deck pages now present complete primers with readable headings, paragraphs, lists and safe links instead of truncating the description. The focused renderer keeps raw HTML inert, rejects unsafe protocols and adds no runtime dependency.
- Deck owners can now insert a localized, structured primer into an empty description without overwriting existing writing or saving before review. The editor also uses valid sibling controls instead of nested buttons, removing the associated hydration risk.
- Deck statistics now expose a deduplicated checklist of required tokens and emblems that players can copy or download for game night.
- Playtest history can now compare evidence recorded against two distinct deck snapshots. The UI reports directional changes in self-reported win rate, winning-turn speed and mulligans, while explicitly avoiding tournament-performance claims.
- Snapshot comparisons disclose both cohort sizes, flag fewer than three runs per version as an early signal, and describe regressions without ambiguous negative wording.
- Recorded playtest sessions now retain deterministic cards-seen and additional-draw evidence instead of losing those engine signals when the modal closes.
- Opening-hand evidence now identifies missing mana colors and dead hands using visible lands and affordable spell costs before the player commits to a keep.
- Playtest results now store a proposed deck change separately from the evidence note and expose both in history, so observation and the next experiment remain distinct.
- AI suggestions now receive at most five meaningful playtest records loaded server-side by deck and authenticated user. The prompt labels them as private anecdotal observations, sanitizes player-authored text and degrades to no evidence if history is unavailable.
- Players can now give AI suggestions a bounded brief for theme, desired play pattern and dislikes. The existing commander, budget and target bracket complete the requested intent, and brief changes invalidate the suggestion cache.
- AI deck generation now pauses on a structured plan that exposes the gameplan, win conditions, role targets and hard constraints before selecting cards. The server independently rebuilds the reviewed plan and includes it in the provider prompt.
- AI suggestions now pair provider rationale with Scryfall-verified role, curve impact, color compatibility, Commander legality and price evidence, while clearly marking unavailable verification.
- AI suggestions now offer compact, directly actionable alternatives by budget, power and play pattern. Alternatives share the primary recommendation's deduplicated Scryfall verification pass.
- Players can now review the exact additions and removals in an AI-proposed change, deselect individual cards, clear the selection and apply the remaining batch without duplicate operations.
- The next product priority is answering "why is this card here?" and "what is the weakest card?" from the current deck context.

> **The coverage number fell from 94.89% to 50.52% without a single test being deleted.** The denominator changed: `src/app` and `src/components` were excluded from the measure, so "94.89%" described roughly a third of the repository. The exclusions were removed on 2026-08-23, and `vitest.config.ts` records the breakdown that made it visible — lib 96.6%, hooks 87.4%, components 25.2%, app 25.1%, all of src **48.5%**. This batch moved it to **50.52%**. Compare only against figures measured after that change; anything at 90-something in this file above 2026-08-23 is measuring the smaller denominator.

## Known open issues

- **Gaps left by the merges of #2303 and #2313 to #2326** (2026-12-24 and 2026-12-25), from their bodies' follow-ups, not confirmed again in the code unless it says so.
  - `docs/SECURITY.md` (#2303) said that no production deployment and no production database exist; corrected on 2026-12-25, since both have served the site. #2303's body lists older contradictions: `project-spec.md` still says "desktop-first", `design-system.md` says 390 px where I-117 set 360 px, and `owner-decisions.md` has a link to a heading that lives in `specs/README.md`.
  - SonarCloud's quality gate fails on 2026-12-25 on the reliability and security ratings of new code (read from its API). The two vulnerabilities point at the dummy hash of `password-hash.ts`, whose comment says that nobody kept its password; the five CSS findings are not triaged here.
  - Bundle budget (#2326, in CI): the builder is at 516.5 of 522.5 kB, the collection at 364.4 of 373.7, the shared deck at 309.7 of 323.4. framer-motion is the largest library left that could shrink. Loading time was not measured, only size.
  - Duel Commander (#2316, #2319): Lutri's ban is held by hand; a guest deck has no server verdict; one commander cast per game (slice 4), the meta labels, Moxfield's value and the source register are open; a commander banned as such may be seated if the ban list has not loaded yet, and the legality panel then names it.
  - Playtest (#2319): a recorded session does not store its number of players, which needs a migration.
  - Simulated hands (#2315, #2324): no run is stored, two saved versions cannot be compared without the current deck, and the sample size, progress and Stop of slice 6 are open. The time was not measured on a phone.
  - Table view (#2314): no column for tags, finish, set and number; the 25 rows at 1440 × 900 of I-37 requirement 1.4 are not measured.
  - Public decks (#2317): Considering cards stay under their category, so a category's count includes them while the deck's does not.
  - Editor (#2318): "Turn over" and the title of "Add to another deck…" use the English name; a bulk move or removal that goes through says nothing; "Successfully imported 1 cards." has no singular.
  - Collection (#2318, #2320): "Mark all owned" still says to try again when the session has ended; the first reading of the sets takes about 14 seconds for 2,000 different cards and over two minutes for 20,000, by the body; the sets read stay in the browser after signing out.
  - Quick add (#2321): it adds to the main deck, not to the zone on screen, and exists in the builder only; the list of commands (I-37 slice 22) is not built.
  - Rules pages (#2322, #2325): on a phone, the whole list of contents stands above the chapter; the number links of the search results and the `#` links are under 24 px; after a failed renewal, the Game Changers page can be served without its cards for up to ten minutes and loads them in the browser.
  - Shared dialogs (#2326): the focus change applies to every dialog that uses `useDialogFocusReturn`.
  - Not checked: no body reports a try on a real phone or with a real screen reader, and most name the light theme too.
  - Closed, and removed from the lists below: a filter by set (#2320); "Try again" after an ended session on "Own" and "Add to my collection", the silent bulk category, the English name on a card's controls, the return from `/stats` and the import that counted an unsaved line (#2318); "Legal in Commander" under a Brawl or Oathbreaker deck (#2316); the drill's free mulligan for two players and the guide's random `7 − N` hand (#2319); the letters lost after Ctrl/Cmd+K (#2326); the completion's owned share (#2313).
- **Gaps left by the merges of #2274 and #2277 to #2308** (2026-12-23), from their bodies' follow-ups, not confirmed again in the code.
  - Bundle budget: the builder measured 544.3 of 545.6 kB with #2308, after 545.5 (#2294, #2297). The collection is at 362.7 of 373.7 kB (#2290).
  - Import (#2279, #2297): the address tab offers no close name, nor does a list pasted on an empty builder; an Archidekt category of the player's own stays in the card's name; some fetched decks get English names. Importing the same list twice adds its basic lands twice, which the user guide states as the rule; whether the preview should warn is a product question.
  - Collection (#2288, #2290): a file's provenance and source rows are not stored, and a printing cannot be picked for an ambiguous row. Looking up 20,000 different cards takes over two minutes, computed and not run against Scryfall.
  - Playtest (#2280, #2292): a deleted deck or account leaves its saved game in the browser, a saved game cannot be deleted by hand, and creature types, emblems and the token list stay English.
  - Formats (#2281, #2282, #2294, #2304, #2308): the server does not check companions, so a direct API call can still save one; Lutri's own rule is not checked in a constructed deck.
  - Editor (#2287, #2289, #2291, #2296, #2298): the buttons of a grid tile are 32 px on touch; a double-faced card shows its front only in the stacks; the focus goes back to the page after a card leaves the stacks from its actions; a browser without `:has()` prints the app and not the text; the Text view reads a split card's two costs as one run.
  - Bulk Edit (#2301): one undo brings back the printings of an edit, not its other changes; `*F*` and `*E*` are read and dropped; "Change art" has no undo.
  - Accessibility (#2300, #2302): the arrow keys do not move a dragged card in the grid, the stacks and the search; a card removed from the command zone does not hand its focus on; the screen reader list flags a missing back face and does not fetch it, and the share and public pages do not offer it.
  - Dialogs (#2283, #2285): the builder's own delete dialog drops the focus when a deletion is refused; seven strings are no longer read; an empty folder of saved decks is not listed.
  - First deck and My Decks (#2305, #2306): the drawn hand is remembered in this browser only, for the last deck dealt; a folder move counts as an edit.
  - Not checked: no body of the day reports a try on a real phone or with a real screen reader; the Arena file was not imported into the client (#2304), and the Text view was not printed on paper, nor run in Firefox or Safari (#2298).
  - Closed, and removed from the lists below: an older undo that did nothing after an undone removal, Lutri refused as "in Commander" in every format, and the search view lost at a reload (#2282); the panels silent on a refused clipboard, the collection's Copy included (#2283); the browser's `prompt` and `confirm`, and the return address without `/fr` (#2285); the third French wording of board wipes (#2287); "1.5" in French (#2289); the ended session on the collection page (#2290); a playtest without redo (#2292); the image named "Add … to deck", the builder's headings, the drop animation, the focus lost after "Own" and "More actions" that stayed open (#2300); `#tag` and `^label^` (#2279); Bulk Edit going by name (#2301); the filter limited to the main deck (#2308).
- **Gaps left by the merges of #2256 to #2270** (2026-12-22 and 2026-12-23), from their bodies' follow-ups, not confirmed again in the code.
  - Bundle budget: the builder is at 552.1 of 554.5 kB with #2268, and a trial merge with #2270 measured 553.6 kB. The shared deck went from 322.7 to 299.2 kB (#2259), then to 306.7 of 323.4 kB (#2263).
  - Editor (#2265): the filter finds a row saved without rules text by its name and type only.
  - Playtest (#2256, #2266, #2269): a snapshot does not store its format or target bracket, so an old list is played under the deck's current ones; the exported action log does not name the version; a drill keeps no history.
  - Warnings and companions (#2267, #2270): the recommended ranges "8–12" and "33–38" have no recorded source; the rules `none`, `mono_color` and `nonland_maximum` belong to no card.
  - Shared deck (#2263): the categories list and count Sideboard and Considering cards that the Stats leave out, so a page can read "Removal 2" over the list and "Removal 1" in the Stats.
  - Copying a deck (#2259): a signed-out reader of a private shared deck learns only after signing in that it cannot be copied.
  - Collection (#2261): an add whose answer was lost can be saved twice, since `POST /api/collection` has no idempotency key.
  - Accessibility (#2260): the user guide calls the focus outline violet.
  - Leftovers (#2257): `CATEGORY_LABELS` in `src/lib/deck/categories.ts` has no user but its own test.
  - #2272 closes four gaps listed below: the private original still linked and the companion shown nowhere (#2244), "Sign in to follow" on one's own profile (#2226), and the quiet links under 44 px (#2236). Left: `GET /api/deck/[id]` still sends the stored names and the original's id, and the share page shows no credit.
  - #2273 closes the silent folder move (#2251) and the 32 px folder tabs (#2247) listed below.
  - #2276 brings the builder to 543.6 of 545.6 kB. The wait on a slow phone connection was not measured.
  - Not checked on a real phone or with a real screen reader: #2256, #2265, #2266, #2268 and #2269; #2257 names the real phone only, #2260 and #2261 the screen reader only. The skip link was not run in Safari or Firefox (#2260).
- **Gaps left by the merges of #2239 to #2254** (2026-12-22), from their bodies' follow-ups, not confirmed again in the code.
  - My Decks (#2251): a refused folder move shows no message, and nothing was measured beyond 55 decks. The folder tabs stay 32 px high on a phone (#2247).
  - Charts (#2254): the figures on the bars are 11 px (I-49 slice 11); at 320 px with doubled text, the shared deck's header runs past the screen edge.
  - Import (#2246): a CSV that names a set in full instead of by its code goes by the card's name without saying so, and a set code alone at the end of a line leaves it unmatched.
  - Public decks (#2244): the deck page still shows, and links, the stored names of an original that turned private; a companion is not shown there; a deck with an Arabic name gets the generic image.
  - Start panel (#2239): on a shared browser, a guest's dismissal moves to the next account that signs in there.
  - Not checked on a real phone or with a real screen reader: #2239, #2248, #2250 and #2252; #2247, #2251 and #2253 name the real phone only.
- **Gaps left by the merges of #2226 to #2237** (2026-12-22), from their bodies' follow-ups, not confirmed again in the code.
  - Completion (#2237): the two-card combo check just before the write is slice 9's, and the summary has no cost to acquire.
  - Ledger (#2226): `/u/<name>` tells its own signed-in owner "Sign in to follow"; em dashes remain outside the locale files, in some accessible names, printed sheets and API messages.
  - Public and shared decks: the table view shows a double-faced card's front only (#2231); a share link offers six export targets of 13 (#2235); the quiet links under the public deck's actions stay under 44 px (#2236).
  - Legality (#2233): the bracket panel's "Banned cards in deck" line and the card rows' badge still read the browser's own list.
  - The community limits are counted in each server instance's memory, and card packages have none (#2236).
- **Gaps left by the merges of #2213 and #2215 to #2220** (2026-12-21), from their bodies' follow-ups, not confirmed again in the code.
  - I-117: the gate has no German landing entry, and the builder, search and card page are not in it (search lives in the builder; there is no card route) (#2213, #2215). The Lighthouse mobile preset of I-40 slice 4 is not built (#2213).
  - A sighted phone player sees a check after a search add, not the zone's name, and the 44 px + also enlarges the grid tiles' corner badge on touch (#2217); the check now appears only after the add settles (#2218).
  - No dialog sheet and not the stacked printing selector was checked at 360 px on a real device; #2219 and #2220 assert classes in jsdom.
- **Gaps left by the merges of #2202 to #2212** (2026-12-21), from their bodies' follow-ups, not confirmed again in the code.
  - The Discord component embed has no legality line and no "Playtest" button, and was not checked in a live Discord (#2203). The public deck page still lists maybeboard and sideboard rows among its cards (#2208).
  - I-117: requirement 3.3's one-tap add is open (#2209); the close buttons of the shopping list and proxy export dialogs have no accessible name, and `OnboardingWizard`, `KeyboardShortcutsModal` and `PrintingSelectorModal` are not sheets yet (#2210); the collection row's Change art button stays 32 px on touch (#2211); `OnboardingWizard.tsx:110` and `ShoppingListModal.tsx:110` keep sub-24 px buttons (#2206). No phone layout was checked at 360 px in a browser: slice 1's `@phone` gate is not built.
  - `CollectionBadge`'s compact mode reads a bare count to a screen reader (#2202).
- **Gaps left by the merges of #2188 to #2199** (2026-12-21), from their bodies' follow-ups, not confirmed again in the code.
  - The Mana base check's skipped driver is not saved with the deck (I-58 requirement 1.4), and a double click on Skip skips the next driver too (#2188).
  - The completion summary lacks 7.4's cost to acquire, reads only the Game Changer limit and not Bracket 3 and 4's fast-mana limit, and a candidate's Game Changer limit counts rows where the Stats panel counts copies (#2190). A basic is added as a second row beside a row of the same name, which a text export and import collapses, and I-58's skip does not reach the basic split (#2191). A write that fails after the snapshot leaves that snapshot in History, and creating or restoring a snapshot has no client timeout (#2193).
  - The all-decks stats read has no upper bound on card rows (#2195). The chat preview of a deck has no legality and no bracket estimate (I-46 requirement 2.3), and its card count includes the maybeboard (#2199). The retired-size scan reads text only and covers `src/` only (#2192).
- **Gaps left by the merges of #2064 to #2173** (2026-12-06 to 2026-12-20), from their bodies' follow-ups. Each was confirmed in the code on `origin/dev` at `d5fe90dd` (#2173), unless it says a browser or a PR's QA found it; line numbers are from that tip. Follow-ups a later PR in the range fixed are left out, and so are the gaps of #2053 to #2062 that these PRs closed: the AI panel's Ignore and the list row's "Why this card" button (#2068, #2069), the badge's "Bracket Score" wording (#2065), XMage's shared `[?:?]` replacement and the missing `printingMissing` notice (#2078, #2083), Cockatrice's empty `comments` and dropped Considering cards (#2076), and the builder's on-demand parts (#2064).
  - **Owner decisions these bodies leave open.**
    - #2158: three calls in `src/lib/deck/colour-partial-sources.ts`: whether every opponent-dependent rock or dork should be flagged and not only the two-drops (`countColourPartialSources`'s `notChecked`), whether a two-mana dork toward a two-mana driver counts 0.5 (`statusOf`, `:193`), and the Signet definition (`spellKindOf`, `:151`); Treasure makers are left out with no on-screen note. #2171: how to count "mana of the chosen color" (Thriving Isle, Coldsteel Heart) is a product question, and `TAPS_FOR_ANY_ONE_COLOUR` (`src/lib/deck/mana-alignment.ts:99`) reads a plain tap ability only.
    - #2129: among equal ramp cards the completion picks by curve, then by name (`src/lib/deck/propose-completion.ts:329`), so a Bracket 2 blue deck gets Worn Powerstone and not Sol Ring. #2121: at most 750 different owned cards are read (`MAX_OWNED_CARDS_READ`, `src/lib/deck/completion-read.ts:38`) because the collection stores no colour nor type, and nothing links to the completion page from the builder. #2160: the land slots stay open, since it is unsettled whether basics count as owned.
    - #2137: the French bracket names are the PR's translations, not a Wizards source, and the mass land denial wording is an estimate; the 12-17 budget raises left the builder with little room (`perf-budgets.json:8`, 575,800). #2099: the budgets of `/decks`, `/deck/[id]` and `/commanders/[slug]/decks` sit 41 to 59 kB above their routes (`perf-budgets.json:5`, `:7`, `:9`), so a regression there goes unseen; lowering them depends on whether the script should count the layout's chunks.
    - #2143: the 50,000-row cap (`MAX_COLLECTION_ROWS`, `src/lib/validation/collection.ts:76`) is the PR's own figure and two concurrent adds of new printings can both pass it; #2133: a lost race on two first adds of one printing near the integer maximum still answers 500.
    - #2089: whether the Lighthouse job becomes a required check on promotion PRs (slice 0, open question 5). #2072: a card owned plain and foil shows two Remove buttons with one name; #2073: dnd-kit's live announcements read "Picked up draggable item deck-card-<id>" (the builder's `DndContext`, `src/app/[locale]/builder/[deckId]/page.tsx:915`, sets none); #2075: the life tracker's buttons do not say whose life they change; #2100: the acquisition plan's summary says "1 decks" (`src/messages/en/collection.json:37`); #2095, #2096: "USD 3.00" and "$3.00" for one price.
  - **Exports** (I-50).
    - No export has a recorded import: every entry of `VERIFIED_IMPORTS` is null (`src/lib/deck/exports/verified-imports.ts:36`), so the dialog says "Not yet tested" on each play-online row; the table text, Forge, Cockatrice and XMage formats were read from the clients' source or documentation, not imported. Forge's set codes (`|SET`) wait for a fixture (`src/lib/deck/exports/forge.ts:16`), Magic Online's commander zone for an account, and the Forge row has no line saying it writes names only (#2083). Forge's `Name=` line drops only `\r` and `\n` (#2082).
  - **Commander rules and bracket** (I-48, I-77).
    - The AI suggestions request still sends the heuristic reading, not the estimate shown (`src/hooks/useAISuggestions.ts:59`), and `useBracketScore` still reads a pending or failed combo lookup as no combo (`src/hooks/useBracketScore.ts:15`). The English bracket warnings are still written in English (`src/lib/deck/bracket.ts`), and the `"bracket mismatch"` marker nothing writes is still in `src/lib/deck/warning-groups.ts:23` (#2065).
    - A card moved a second time by a later announcement shows the wrong status until the announcement is added to `COMMANDER_ANNOUNCEMENTS`, and guest decks are not corrected (#2110); past bracket rules are not stored, so a dated announcement page shows card changes only (#2157); the deck-scoped search still hides an off-colour changeling or Mistform Ultimus under Seluma or Valko until `rulebreaker-search-v1` is recorded again (#2087, #2091, #2092).
  - **Cards and previews.**
    - A saved double-faced card keeps only its front face's text, and cards saved before #2173 keep an empty text until added again (#2173); `isFlexibleLand` is still set from the back face alone (`src/lib/deck/store-factories.ts:105`).
    - The site's `openGraph` sets no `url`, `siteName` or image alt (`src/app/[locale]/layout.tsx:88`), `share/[token]` sets no `og:site_name`, and oEmbed (I-46 2.7) is next (#2104, #2172).
- **Gaps left by the merges of #2053 to #2062** (2026-12-04 to 2026-12-06), from their bodies' follow-ups. Each was confirmed in the code on `origin/dev` at `e2a41829` (#2062), unless it says a browser or a PR's QA found it; line numbers are from that tip. Follow-ups a later PR in the range fixed are left out.
  - **Owner decisions these bodies leave open.**
    - #2061: the MTG Arena target ignores the deck's format, so a Standard or Pioneer deck loses its sideboard (`src/lib/deck/exports/arena.ts:177`, `droppedSideboard`): Brawl only, a `Sideboard` section for formats with no commander, or a "MTG Arena (Brawl)" label.
    - #2059: deck rows store no rarity, so a mythic modal double-faced card counts 0.38, not 0.74, and the land total is a minimum shown as exact; "at least", a range, or storing rarity and layout on deck rows (a column, or I-58 slice 5's catalogue).
    - #2060: the AI suggestions request sends the heuristic reading, not the estimate shown (`src/hooks/useAISuggestions.ts:59`); no count shows the Sourced badge, while requirement 3.1 lists Spellbook combos under it. #2058: whether "Med" (« Moy », `src/messages/en/deck.json:797`) is spelled out.
  - **Mana base check and land count** (I-58).
    - Other counts still decide what a land is by its category, so a land filed as ramp or a spell filed under Lands moves them; each needs its own characterization: `src/lib/deck/turn-one.ts:118`, `:124`; `src/lib/deck/mana-alignment.ts:179`, `:198`, `:227`; `src/lib/deck/average-mana-value.ts:39`, the formula's average; `src/lib/deck/curve-breakdown.ts:53`, `:187`; `src/lib/deck/format-stats.ts:110`; `src/lib/deck/stats.ts:78`, `:119`; `src/lib/deck/draw-odds-library.ts:56`; and the shared page's Lands figure, which counts rows (`src/components/deck/ShareDeckView.tsx:445`, B2-41).
    - `isFlexibleLand` has two rules: a saved row flags any card whose back face is a land, transforming cards included (`src/lib/deck/store-factories.ts:82`, `:105`), and a card fresh from search only a modal double-faced one (`src/lib/deck/store-card-faces.ts:98`). Deck Lab's `classifyModalLand` reads an unknown layout as modal (`src/lib/deck-lab/land-rules.ts:116`), so a reloaded Treasure Map is a modal land there and a spell to the check.
    - A card package's apply writes no rules text (`src/app/api/community/card-packages/[packageId]/apply/route.ts:96-110`), so on such a row, as on rows saved before 2026-03-26, Treasure Map reads as a spell that can be a land.
    - Land targets with no source: the bracket's "recommend 33–38" warning (`src/lib/deck/bracket.ts:98`), `BRACKET_TARGETS.lands` (`src/components/deck/DeckStats.tsx:43`) and `recommendedLands` (`src/lib/deck/formats.ts:99`). The cheap ramp and draw count ignores Deck Lab's overrides (spec 1.4). An empty or commander-only deck shows a 31.42 target from a 0.00 average (#2059's QA). To check: `producedColoursOf` reads a card's top-level `oracle_text` (`src/lib/ai/generated-deck-sources.ts:40`), which Scryfall leaves out on double-faced cards.
  - **Bracket audit** (I-77).
    - At exactly ten names the Combos panel says "Add at least 10 cards to detect combos" under "1 found": the page counts rows, sideboard included, where the lookup counts names (`src/app/[locale]/builder/[deckId]/page.tsx:1377`).
    - The page computes the bracket twice, `useBracketScore` for the warnings and term bars, which still reads a pending or failed combo lookup as no combo (`src/hooks/useBracketScore.ts:15`), and the assessment for the badge (`page.tsx:420`, `:422`), and the details panel a third time (`src/components/deck/DeckDetailsPanel.tsx:64`).
    - `decidedBy` compares the unrounded mean with the floor, so a floor of 3 and a heuristic of 3.2 print "The heuristic part decided" (`src/lib/deck/explain-bracket.ts:364`). Mutants survive in code that predates #2060: `explain-bracket.ts:305` and `:364`, `src/lib/deck/path-to-bracket.ts:188-193` and `:254`.
    - The public deck view never looks combos up and calls them unavailable, where "not looked up" may be truer (`src/lib/deck/player-stats-rows.ts:41`). The Spellbook date is the browser's answer time, not Spellbook's, behind a 6-hour server cache (`src/modules/combos/infrastructure/combo-cache.ts:25`). A bulk text import fires one combo lookup per intermediate list of ten names or more. The Game Changers list date is a constant, now 2026-12-14 (`src/lib/constants/brackets.ts:37`).
    - Wording: a value equal to a rising bound does not pass it and the audit does not say so; "Not checked. Two-card combos: not checked." repeats itself; "10 different cards" is looser than the rule; the user guide names a Sourced badge no count shows; and the shared dialog's close button is 16 px (`src/components/ui/Modal.tsx:133`; WCAG 2.2 SC 2.5.8).
  - **Exports** (I-50).
    - The new client fixtures `cockatrice/v1`, `cockatrice/layouts-v1`, `xmage/v1` and `xmage/layouts-v1` were checked against the clients' source code, not imported (`verifiedImport: null`); XMage's meld rule is unverified (`src/lib/deck/exports/name-rules.ts:187`). No Arena fixture carries real printings with codes for a person to import.
    - A constructed deck with more than 15 sideboard cards, or 15 and a companion, is written whole, and XMage's validator then reports it; no test exports a partner to XMage.
    - Arena: requirement 2.3's newest-printing substitution and the option to drop an off-Arena line wait for a context that carries other printings (`src/lib/deck/exports/arena.ts:96`); a set that was not read writes names alone with no notice of its own, and after a failed read only the coverage line says nothing was checked; a two-copy companion row in the sideboard loses its second copy with no notice; collector numbers with a letter or a symbol are written as Scryfall gives them (`src/lib/deck/exports/arena-printing.ts:80`), unverified in Arena.
    - The client schema requires `platformSetCodes` (`src/lib/scryfall/platform-client.ts:47`), so during a deploy with an old route a new client rejects the whole answer, for every export target, and exports the stored names. The user guide says "its set's Arena code could be read" where it means the set (`docs/product/user-guide.md:560`). `layoutOf` repeats the lookup `platformFactsOf` offers (`src/lib/deck/exports/name-rules.ts:252`). A divergence fixture still says `exportArena` repeats the companion in the sideboard (`src/lib/import/decklist-divergence.test.ts:164`).
    - Twelve Stryker mutants survive on slice 1's lines of `src/lib/scryfall/card-platform.ts` (`:16`, `:126`, `:132`, `:146`, `:151`). SonarCloud's new code smells: S5906 at `src/lib/scryfall/platform-client.test.ts:90` (#2061) and S6582 at `src/lib/deck/exports/name-rules.ts:302` (#2062).
  - **Accessibility** (I-04).
    - The Own button's owned state, a check and a count, is a `span` named only by its `title` (`src/components/collection/QuickAddCollectionButton.tsx:74`); it needs a message in all ten catalogues.
    - No e2e reaches the AI suggestions panel, so its button sizes and states are pinned by unit tests only (#2055, #2057, #2058).
- **Gaps left by the merges of #2047 to #2051** (2026-12-04), from their bodies' follow-ups. Each was confirmed in the code on `origin/dev` at `b3db7ff5` (#2051), unless it says a browser measured it; line numbers are from that tip.
  - **Owner decisions these bodies leave open.**
    - #2051: the builder's "View" link to the deck's own public page opens a new window (`target="_blank"`, `src/components/deck/DeckVisibilityToggle.tsx:92`, pinned by `DeckVisibilityToggle.test.tsx:50`), so in an installed app it leaves the app window, which requirement 2.3's "an internal link stays in the window" argues against. Whether the status bar moves to `black-translucent` now that the header pads by the top inset (`src/app/[locale]/layout.tsx:77`); the centred `max-h-[90vh]` dialogs would then need a top inset.
    - #2050: whether a card the export renames, such as Magic Online's `Fire/Ice`, deserves a `nameRewritten` notice (spec I-50 1.2; the notice union is at `src/lib/deck/exports/contract.ts:56`), in slice 6 or 8.
  - **Installed app and phone screens** (I-40).
    - Slice 4's `@phone` check must read the computed bottom padding of the builder's deck summary bar (`src/components/builder/DeckSummaryBar.tsx:64`), the bar that pads the bottom inset; `playwright.config.ts` still has no phone project.
    - In landscape, sign-in's last line ends inside the home-indicator band: its shell has no bottom inset (`src/components/auth/AuthPageShell.tsx:26`). The Import dialog has no height limit and no scroll (`src/components/deck/ImportDialog.tsx:335`), so on a landscape phone its Close button sits off-screen, as #2051's QA measured in a browser for the Shortcuts dialog and the card zoom.
    - Popovers placed by script clamp to the viewport, which in landscape includes the side bands, so near an edge they can land under the sensor housing (`src/components/card/ZoneChoiceMenu.tsx:101`, `src/components/card/CardTooltip.tsx:30`, `src/components/card/CardImage.tsx:97`, `src/components/collection/CollectionCardTooltip.tsx:26`, `src/components/profile/PrimerCardLink.tsx:46`).
    - The install help's title repeats the brand, "Install the app — MagicAIBuilder | MagicAIBuilder" (`src/messages/en/metadata.json:81` under the `%s | MagicAIBuilder` template, `src/app/[locale]/layout.tsx:60`), as `/precons` does. `/install` is not in the sitemap, which lists the home page and the public decks and profiles only (`src/lib/seo/sitemap.ts:98`). Safari's French button names and Edge's « Application disponible » (`src/messages/fr/install.json:36`) wait for slice 5's real-device check (#2047).
  - **Exports and import** (I-50, I-10).
    - Six targets' name rules stay unverified until a person imports their `layouts-v1` fixture into the real client: Moxfield, MTG Arena, TappedOut, Archidekt, MTGGoldfish and EDHREC keep the full name (`src/lib/deck/exports/name-rules.ts:151`, `:177-183`), and so does Magic Online's meld rule (`:137`).
    - The app's text import does not read the `*CMDR*` mark its own TappedOut export writes (`src/lib/deck/exports/tappedout.ts:27`), so the commander lands in the main deck; `src/lib/import/decklist-divergence.test.ts:289` pins it as open.
    - After a failed name check the export dialog offers no retry; reopening it reads again (`src/components/deck/ExportNameCheck.tsx:36`). The platform route allows six reads a minute per client, so reopening the dialog on decks of new printings can fall back to the stored names.
    - Two callers still send one lookup name, so an `A/B` name there is not resolved: `src/lib/ai/generated-deck-legality.ts:315` and `src/lib/collection/owned-oracle-names.ts:30`.
    - The export context's query key is not namespaced like the other catalogue hooks', and its read ignores TanStack's `signal`, so closing the dialog does not abort it (`src/hooks/useExportContext.ts:64`); no test pins its day-long `gcTime` or `retry: false` (`:68`, `:69`). Round 2's mutation score of `name-rules.ts`, `name-index.ts` and `platform-client.ts` was not measured; #2050's body holds the command.
  - **AI wizard and accessibility.**
    - The wizard's correction reader accepts a blank name, which would render "Removed : …" (`isDeckCorrection`, `src/hooks/useAIDeckBuild.ts:219-231`); the server never sends one. That file is at 299 of its 300 code lines, and its correction reader belongs in a wire module beside `rejection-rule-wire.ts` (#2049).
    - ~~The AI suggestions panel's add buttons still change their name to `ai.deselectCard` once picked, with no `aria-pressed` (`src/components/deck/AISuggestionsPanel.tsx:526`, `:645`) (#2048).~~ **Resolved by #2057**: the Add and Cut buttons, and an alternative's Add button, keep one name in the player's language and say through `aria-pressed` whether the card is picked; `deck.ai.deselectCard` is gone.
- **Gaps left by the merges of 2026-11-25 to 2026-12-04** (#1932 to #2044), from their bodies' follow-ups. Each was confirmed in the code on `origin/dev` at `5b0b31f2` (#2044); line numbers are from that tip. Follow-ups a later PR in the range fixed are left out.
  - **Owner decisions these bodies leave open.**
    - #2040: rows already stored with a printing that is not a Scryfall id may exist in `CollectionCard`, `AcquisitionIntent` and `CardPackageCard`; a read-only query that finds them is in #2040's body, and cleaning them is the owner's call. The deck's `commanderId`, `partnerId` and `companionId` still accept any non-blank string (`deckCardIdSchema`, `src/lib/validation/deck.ts:11`); tightening them means deciding what the builder does with a commander that has no stored printing.
    - #2032: the I-16 spec asks for a flag that stays off until the commitment index matches a hand-checked fixture (`docs/product/specs/i16-decks-buildable-from-a-collection.md:208-210`); slice 6 shipped without one.
    - #1992: closing the AI wizard does not end its save session. #1960: a foil is valued at its non-foil price, and an entry with no price adds 0 to the collection's total without a word (`src/components/collection/CollectionPageClient.tsx:88`). #1949: a visitor's comparison cannot leave zones out, because the public read sends none.
    - Copy and design calls: two wordings for a failed delete (#1941); "Deck view" names two switches (#1985); My Decks marked in the builder, and `aria-current="true"` for a section (#1980); « Prêt » assumes a male player (#1966); six 32 px row buttons on a phone for a signed-in player's legendary creature (#2028); the crowded bottom edge of a search tile, where "Own", the zone menu and the turn-over button meet (#2022); the collection grid's card overlay on touch screens (#2026); and how a keyboard user drags from search, through the nested `DraggableCard` button (#2008).
    - #2031: whether `/en/manifest.webmanifest`, which no page links, should answer 404, and whether to commit the icon generator. #2033: whether to delete or align `.sonarcloud.properties`, which CI's scanner does not read.
  - **Deck writes and the AI wizard.**
    - `isSyncing` still does not count `addDeckCard`, `addToMaybeboard` and `removeFromMaybeboard` (B2-36, #2009). A quiet add refused as stale still reloads the deck and raises the conflict warning (`reloadAfterConflict`, `src/lib/deck/store.ts:415`); a copy the copy limit stops (`not-sent`) is counted as added (`src/components/deck/built-deck-import.ts:104`, `:218`).
    - Two rows of the same printing added to different zones before the first save answers share a provisional id, so the swap gives both the first saved id (`src/lib/deck/store.ts:2142`, #2036).
    - A URL import counts the cards it asked for, not the ones the deck took, as the text import did before #1963 (`src/components/deck/ImportFromUrlTab.tsx:105-121`).
    - A refused card in "Mark all owned" is skipped without a word (`src/lib/collection/store.ts:176`, #2040).
    - The card-cache lookup has no time limit (`src/lib/scryfall/shared-cache-client.ts:37`), and it now runs inside a counted add, so a stalled request keeps "Saving…" up (#2032).
    - An absent reproduction field gets two answers: the wizard shows no line (`src/components/deck/DeckWizard.tsx:988`), the suggestions panel says the result does not name its model (`src/components/deck/AISuggestionsPanel.tsx:668`) (#2034).
    - A Rule 0 sheet closed while its load is in flight reopens when the answer lands (`src/components/deck/RuleZeroSheetSection.tsx:58-61`), and keyboard focus falls back to the page after "Try again" (#2039).
  - **Search and Scryfall.**
    - The query check ignores quotes, so `o:"see ft:ravnica"` counts as a flavour operator (`src/lib/search/scryfall-query-syntax.ts`, `readSearchKeywords`), and the French phrase without an apostrophe is not recognised (`src/lib/search/flavour-text-query.ts:31`) (#2011).
    - The card platform route answers a batch that failed for a reason other than a 429 with its ids in `missing` and a 200; after Scryfall's own 429 its first 503 says `Retry-After: 30` even when the queue's block is longer (`src/lib/scryfall/rate-limit-wait.ts:33-35`); and its record does not yet carry the face names and image fields spec I-50 2.1 lists (`src/lib/scryfall/card-platform.ts:41`) (#2012).
    - The queries the app writes itself (the Game Changers, the banlist, the localized deck index and the printings) keep the query client's default retry, so a refused one is sent again (#1961).
  - **Accessibility and language** (I-04).
    - ~~The Sideboard and Considering selection boxes are 20 px in the grid and 16 px in the list, hidden on touch screens, and named in fixed English, "Select <card>" and "Deselect <card>" (`src/components/deck/SecondaryZoneContent.tsx:202`, `:279`, `:285`; #2025, #2044).~~ **Resolved by #2048**: the boxes show on touch screens, measure 24 px, 32 px on a touch screen, and keep one name in the player's language, `aria-pressed` carrying the state.
    - ~~A search result's "Own" button is fixed English, and every tile's button has the same name (`src/components/collection/QuickAddCollectionButton.tsx:87`, #2022).~~ **Resolved by #2053**: it reads « J’ai » in French and is named after its card, "Own Sol Ring". **Still open:** the command zone's card image is named "Add <card> to deck" (#2018).
    - The commander, partner and companion pick toggles have no `aria-pressed` (`src/components/builder/BuilderNameSearchModeBar.tsx:36`, `:51`, `:67`, #1973), nor does the wizard's colour button (`ColorButton`, `src/components/deck/DeckWizard.tsx:127`, #1990). The rename field is named "Click to rename" (`src/messages/en/builder.json:118`, #1977).
    - The profile-load banner on My Decks is not announced (#2005); the provenance badge's name sits on a `<span>` with no role, which some screen readers ignore (#2007).
    - On the share page's header, the bracket chip, the Game Changer count and the fork's "imported" state read about 1.5 to 1.7:1 (design audit S17, #1965); controls drawn over card art are not guaranteed 3:1 (#1972).
  - **Playtest.** A non-integer, NaN or infinite life amount is applied (CR 107.1, CR 107.1a; `src/lib/playtest/engine/life.ts`), and the life tracker reads leading digits (`src/components/playtest/LifeTracker.tsx:40`) (#1976). The single-key switch's description lists the builder's keys only (`src/messages/en/common.json:93`, #1950).
  - **Install, offline and tooling.**
    - ~~Slice 2 of I-40 must turn the cover viewport and the translucent status bar back on together with the safe-area padding (`src/app/[locale]/layout.tsx:76`, `:98`, #2031).~~ **Resolved by #2051** for the cover viewport, which came with the padding. **Still open:** the status bar stays `default` (`src/app/[locale]/layout.tsx:77` on `b3db7ff5`); `black-translucent` is a design call, listed with the gaps of #2047 to #2051 above.
    - Before any slice registers the offline worker: a self-unregistering replacement ready at `public/offline-sw.js`, and `Cache-Control: no-cache` for that path in `next.config.ts`, which has none (#2016, #2037).
    - Three deck reads still take their cards in storage order: `deck-for-viewer.ts:50`, `PUBLIC_DECK_SELECT` and `SHARED_DECK_SELECT`, where `GET /api/decks/[id]` now orders them (#2042).
    - ESLint's test-support import ban matches `@/test` and `testing/` but not `fixtures/` (`eslint.config.mjs:150`), which #2033's reclassification assumes (#2033).
- **Gaps left by the fixes of 2026-11-24 and 2026-11-25** (#1886 to #1931). Each was confirmed in the code on `origin/dev` at `3b75beab` (#1931); line numbers are from that tip.
  - **Adds that still say nothing, or the wrong thing** (#1895).
    - A basic land the zone already holds adds nothing, yet the search result's zone menu flashes "Added Forest": `addCard` answers `basic-land-held` (`src/lib/deck/store.ts:1894`), and the menu sets its flash whatever the add did (`src/components/card/SearchZoneMenu.tsx:66`). The same flash shows at the copy limit, next to #1895's notice.
    - ~~A card dropped from another site is checked against its target zone only (`isAtCopyLimit`, `src/hooks/useExternalCardDrop.ts:154`), while `addCard` counts every zone since #1890. A card held in the Sideboard and dropped into Main at the limit is refused, and nothing says so.~~ **Resolved by #1948**: the drop counts the card across the deck and says it is at its copy limit.
    - The printing selector opened from a search result and AI suggestions ignore `addCard`'s answer (`src/app/[locale]/builder/[deckId]/page.tsx:609-614`, `:718`), so an add refused at the limit is silent there.
  - **Copy-limit writes on the server** (#1896).
    - The copy count is read before the write's transaction (`requireCopyRuleDeckOwner`, `src/lib/api/copy-rule-deck-owner.ts:33`). A write that sends `expectedVersion`, as the editor always does, is refused if another write lands in between; two simultaneous writes that send none can each store the last copy. Its body suggests weighing the rows inside the versioned write's transaction.
    - Picking a commander whose card is still in the 99 keeps both rows: `PATCH /api/decks/[id]/command-zone` never drops a command-zone row, and the main-deck row stays unless the change removes it.
  - **Card packages** (#1929, #1930). A retried apply adds its ready cards again: the apply is not idempotent, so a retry adds a 4-copy card or a basic land a second time while the total stays within the limit. The `singleton` reason, "already in the deck", also fires when the package itself holds two copies of a card (`src/lib/community/card-package-preview.ts:104`).
  - **English text a player still reads** (#1894, #1900, #1901, #1915, #1924, #1928).
    - ~~Deck-store toasts with English words: the commander, partner and companion saves (`src/lib/deck/store.ts:497`, `:1774`, `:1807`, `:1861`), the companion warnings (`:1817`, `:1824`, `:1831`), undo (`:1227`, `:1252`, `:1287`, `:1345`, `:1390`), a card's add, category, quantity and printing saves (`:1964`, `:2165`, `:2242`, `:2319`), "✓ Deck saved" (`:1404`) and the Game Changer warnings (`:139-149`, `:1066`), which need parameters the localized toast type does not carry yet.~~ **Resolved by #1989**: every deck-store toast is read from the catalogue, with its values.
    - ~~The AI deck wizard shows "Build request failed (<status>)" as is: `useAIDeckBuild` throws it (`src/hooks/useAIDeckBuild.ts:309`), the wizard keeps the message (`src/components/deck/DeckWizard.tsx:786-788`) and prints it (`:594`).~~ **Resolved by #1975**: the wizard says whether the server was unreachable, the builds were rate-limited, the session ended or the build failed.
    - ~~Bulk edit and import show the thrown message for any failure that is not a card lookup (`src/components/deck/BulkEditModal.tsx:117`, `src/components/deck/ImportDialog.tsx:306`, `:316`).~~ **Resolved by #1935.**
    - ~~A duplicated deck is named with an English suffix, "Goblins (Copy)" (`src/app/api/decks/[id]/duplicate/route.ts:25`),~~ **Resolved by #1969**: the copy is named in the player's language. **Still open:** the builder opens the copy without the locale prefix (`src/hooks/useDeckDuplication.ts:18`, `:80` on `5b0b31f2`, pinned in the builder page's tests).
    - A playtest token is named in English, "1/1 Soldier token", and that name is the card's name and its log line's parameter (`src/lib/playtest/engine/battlefield.ts:159-165`).
    - ~~The public page's "View" link in the visibility toggle is built as `${origin}/deck/{id}` (`src/components/deck/DeckVisibilityToggle.tsx:47`), so a French owner opens the English page.~~ **Resolved by #1946.**
    - ~~The French catalogues mix « tu » and « vous »: `search.json` says « Essaie une autre recherche » (`src/messages/fr/search.json:5`) beside #1924's « Réessayez », and `collection.json`'s `deferredHint` says « tu » (`src/messages/fr/collection.json:42`) where its section says « vous ». One register should be picked.~~ **Resolved by #1966**: the French catalogues say « vous », and `src/i18n/french-register.test.ts` keeps it so.
  - **Deck figures that still disagree** (#1888, #1893, #1898, #1902, #1908, #1931).
    - An unknown price still counts as 0 in the deck statistics' total (`src/lib/deck/stats.ts:89`), which feeds the analysis change diff, and in the deck comparison (`src/lib/deck/comparison.ts:188`), while the Deck Price panel says "Price unknown" since #1931.
    - ~~The deck comparison's average mana value, colours and roles (`src/lib/deck/comparison.ts:200-208`)~~ **Resolved by #1949**: they count the deck you play. **Still open:** its card lists read every zone, Sideboard and Considering included (`compareDeckCards`, `src/lib/deck/comparison.ts:270` on `5b0b31f2`). A visitor's comparison also prices every zone, because the public read sends no zone (`PUBLIC_DECK_CARD_SELECT`, `src/lib/deck/public-deck-select.ts:29`); whether it should is a decision about what the public read exposes.
    - ~~The mana curve's inline average counts the commander and the partner (`averageOf`, `src/components/deck/ManaCurve.tsx:57`, `:181`), while the Stats panel's leaves them out, so one page shows two averages, in the builder and on the share link.~~ **Resolved by #1933.** ~~The share link's other B2-41 divergences (card total, land count, colour bar, Game Changers and card draw counting Considering) stay pinned in `ShareDeckView.test.tsx`.~~ **Resolved by #2263.**
    - ~~The bracket badge's number still scores a pending or failed combo lookup as no combo (`src/hooks/useBracketScore.ts:15`);~~ #1898's note says so, ~~but the summary bar's bracket has no such note (open PR #1932 adds it),~~ and #1932 gave the summary bar the same note; ~~a list under ten names is never looked up.~~ Its body leaves these to I-77 slice 2. **Resolved by #2060** for the badge and the summary bar: they show the estimate, whose two-card-combo floor reads "not checked" with its reason while the lookup is pending, failed, paused offline or never run under ten names, and the audit calls itself incomplete. **Still open:** the badge's warnings and term bars still read `useBracketScore`, which scores those cases as no combo (`src/hooks/useBracketScore.ts:15` on `e2a41829`), listed with the gaps of #2053 to #2062 above.
    - The mass-land-denial and extra-turn rows read a card's `oracleText` only (`src/lib/deck/bracket-restriction-cards.ts:61`), so an effect printed only on a back face is missed.
    - A double-faced card freshly added from Scryfall stores only its front face's text (`src/lib/deck/store-card-faces.ts:73`), so its back-face tokens are listed only after a reload (`src/lib/deck/token-library.ts:53`); #1893 fixed this for emblems.
  - **Saves** (#1892, #1919).
    - Deck-detail saves are unversioned PATCHes outside the deck write queue (`updateDeck`, `src/lib/db/deck-api.ts:346`), so two overlapping saves of one detail can reach the server in either order, and when both succeed the screen keeps the one that answered last. The format and tag saves still roll back to their own snapshots (`src/lib/deck/store.ts:356`, `:730`).
    - "Create Deck" on the decks page and "New Deck" and "Import" in the header send no `Idempotency-Key` (`src/app/[locale]/decks/page.tsx:146`, `src/components/layout/HeaderDeckActions.tsx:95`, `:122`), so a retry after a lost answer can store a second deck. The wizard still creates its deck, sets its command zone and adds each card in separate requests (B2-33).
  - **Other gaps.**
    - Buttons a press can reach before their code runs, outside the lazy header actions #1925 fixed: the mobile menu toggle (`src/components/layout/Header.tsx:114`), the theme options (`src/components/layout/ThemeToggle.tsx:77`), the language switch (`src/components/layout/LocaleSwitcher.tsx:58`) and the user menu (`src/components/auth/UserMenu.tsx:69`).
    - ~~After a duplicate answered 404, the decks page keeps listing the deleted deck until its next load (`handleDuplicateDeck`, `src/app/[locale]/decks/page.tsx:126`).~~ **Resolved by #1940.**
    - Issue #1767 (I-04 slice 14) still lacks announcements for the import, bulk edit and onboarding dialogs; ~~open PRs #1912 and #1920 name three more fields~~ **the fields are resolved**: #1912 and #1920 merged, and #1995's scan found no input left without a name. #2005 announces My Decks' listing failures; the text import's status line still has no live region (`src/components/deck/ImportDialog.tsx`, #2005's follow-up).
    - The registration sheet has no signature spell to print, because a deck has no signature-spell slot yet (#1891).
- **Gaps left by the fixes of 2026-11-23** (#1668, #1881). Each was confirmed in the code on `origin/dev` at `7ef9a73c`.
  - #1668: a snapshot restore rewrites the deck's commander, commander name and partner, but not its companion or pairing type. `commandersOf` returns the three fields only (`src/lib/deck/snapshot-restore.ts:106-110`), the Prisma adapter writes exactly those (`src/lib/deck/prisma-snapshot-store.ts:91`), and `Deck` also stores `companionId` and `pairingType` (`prisma/schema.prisma:152-153`). A snapshot taken with another companion or pairing comes back with its rows while the deck keeps the current values. `pairingType` needs the pairing rules on the restored rows, so its body leaves it to a separate slice. **The companion is resolved by #1899**, and #1926 makes a restore move the deck to its next version; **the pairing type is still open**.
  - ~~#1881: a signed-in player whose AI request fails for another reason, such as a 500, still reads the raw `AI request failed (<status>)` with a Retry button: the hook throws that text for every refused response that is not a coded refusal (`src/hooks/useAISuggestions.ts:97`), and the panel shows it as is (`src/components/deck/AISuggestionsPanel.tsx:362-365`).~~ **Resolved by #1901**: the panel says "The suggestions could not be loaded." with its Retry.
  - #1881: on the guest builder, "Analyze Deck" stays enabled, so a guest learns that suggestions need an account only after pressing it. The builder disables the panel only when the deck has no commander (`src/app/[locale]/builder/[deckId]/page.tsx:1243`), and the panel's button is otherwise disabled only while a request runs (`src/components/deck/AISuggestionsPanel.tsx:298`). Its body left this out on purpose, because the panel would need the session.
- **Gaps left after the deck-editor fixes of 2026-11-22** (#1748, #1867 to #1876). Each was confirmed in the code on `origin/dev` at `24919413`; none changes what a player's saved data holds.
  - ~~**The copy limit is checked per row, not per card** (#1868, #1871). #1868 made "Add to another deck" count a card across the main deck, the sideboard and the command zone, and #1871 made a dropped card sum its zone's printings, but the editor's own paths still weigh one row:~~ **Resolved by #1890** for the editor's four paths below and **by #1896** for the server; the drop's own per-zone check is listed under 2026-11-25.
    - ~~the store's `addCard` compares the first row of the same name in the target zone with the limit (`src/lib/deck/store.ts:1757-1764`), and `addDeckCard` does the same (`:1848-1852`), so a Modern deck with 3 Lightning Bolt in Main and 1 in the Sideboard takes a fifth from search;~~
    - ~~several printings of one card each count on their own row: `addCard` finds only the first, and `updateCardQuantity` clamps each row on its own (`src/lib/deck/store.ts:2055-2056`);~~
    - ~~moving a card between zones checks no copy limit (`moveCardToZone`, `src/lib/deck/store.ts:2250`), so a Considering copy moved into Main can pass four;~~
    - ~~the server clamps each row it writes, not the deck's total across rows (`cardWithinCopyLimit`, `src/lib/deck/copy-limit-write.ts:58-66`), so a client can still store a fifth copy through a second row.~~
  - ~~#1871: an add from search at the copy limit adds nothing and says nothing. `dropSearchCard` and `handleAddToZone` (`src/app/[locale]/builder/[deckId]/page.tsx:725-736`) call `addCard`, which returns silently at the limit (`src/lib/deck/store.ts:1764`), and also when a basic land is already in the zone (`:1762`). The drop's new `builder.externalDrop.atCopyLimit` string could serve it.~~ **Resolved by #1895** at the copy limit, with that string; the basic-land case is listed under 2026-11-25.
  - #1748, #1868: no price total counts the companion, and neither does "Add to another deck"'s copy count. The deck you play is the commander, the partner and the main-deck rows (`src/lib/deck/played-deck-cards.ts:32-38`), and the store holds the companion apart from the rows. Whether a total should count it, since a player has to buy it to play it (CR 702.139a), is an owner question.
  - ~~#1748: the deck comparison's price may count every zone. `compareDeckProfiles` sums the price of every card it gets (`src/lib/deck/comparison.ts:150`), and `DeckComparisonPanel` passes it both decks' API rows unfiltered (`src/components/deck/DeckComparisonPanel.tsx:60`); those rows carry their zone (`src/lib/db/deck-api.ts:75`). Read from the code, not run.~~ **Resolved by #1902**, which confirmed it with a test; the comparison's other figures are listed under 2026-11-25.
  - #1867: Ctrl+K in the playtest is stopped but not `preventDefault`-ed, so the browser's own Ctrl+K (its address or search bar) still runs there: `usePlaytestHotkeys` stops every key at the document (`src/components/playtest/usePlaytestHotkeys.ts:65`) and cancels only the keys it reads (`:81-83`).
  - ~~#1867: `src/components/search/QuickAddPalette.tsx` sits near its size limits: 187 code lines against `max-lines` 200 today, and 232 once formatted with Prettier (measured on `origin/dev`, blank and comment lines skipped as the rule does). #1867 also measured `QuickAddPalette` at 90 lines against `max-lines-per-function` 80 once formatted. Split it before any change that formats it.~~ **Resolved by #1959**: 95 formatted code lines, the function 61.
  - ~~#1876: a URL import that succeeds closes the dialog without its reset (`src/components/deck/ImportDialog.tsx:431`), so the next opening still shows the URL tab and any text left in the text tab. The expected behaviour is not specified.~~ **Resolved by #1916**: the next opening shows the Plain Text tab with empty fields.
  - ~~#1875: the Stats panel's whole-number percentage ignores the reader's locale: `asPercent` builds "45%" by concatenation (`src/components/deck/DeckStats.tsx:158-160`), where French reads "45 %".~~ **Resolved by #1903.**
  - ~~#1869: a deck the server answers 404 for shows "Something went wrong" with a retry, not "Deck not found"; a characterization test pins it (`src/app/[locale]/builder/[deckId]/page.test.tsx:658`).~~ **Resolved by #1904**, and #1915 removed the "Could not open deck" toast it still raised.
  - #1870: ~~the share-link view still differs from the builder outside the curve (B2-41).~~ **Resolved by #2263.** ~~Its Stats panel's average mana value counts the companion and Considering (`src/components/deck/ShareDeckView.tsx:57`), and the view shows two "Mana curve" headings (`src/components/deck/ShareDeckView.tsx:429`, `src/components/deck/ManaCurve.tsx:164`).~~ **Resolved by #1908.** **Still open:** a half mana value (Un-sets) is drawn in no bar of either chart, though the median and the total count it (`src/lib/deck/stats.ts:18` keeps a 0.5 key; the chart draws whole buckets).
  - ~~#1874: grid cards show no Owned or Buy badge (`src/components/deck/MainZoneContent.tsx:355`, the grid branch), so the "Collection" switch is mounted in the List view only (`src/components/deck/SortGroupToolbar.tsx:122`); a player who builds in the Grid view gets no ownership hint.~~ **Resolved by #1952**: grid tiles show the badges, and the switch shows in both views.
- **Gaps left in the deck-editor features of 2026-11-21** (#1657 to #1665). Each was confirmed in the code on `origin/dev` at `0efe316f`; none changes what a player's saved data holds. All but #1657's touch-screen paste were fixed on 2026-11-22.
  - #1657: a card link can be pasted only with a keyboard outside a text field, so a phone or tablet has no way to add a card from a link; the paste handler skips text fields (`src/hooks/useExternalCardDrop.ts:289-290` on `24919413`) and the drop target has no paste field. **Still open.** ~~A dropped card already at its copy limit adds nothing and shows no message (`src/hooks/useExternalCardDrop.ts:154-159`).~~ **Resolved by #1871**: the drop and the paste say the card is at its copy limit for the format.
  - ~~#1658: the share-link deck view still draws the curve as single bars, with no permanents and spells and no card list (`src/components/deck/ShareDeckView.tsx:437`).~~ **Resolved by #1870.**
  - ~~#1659: the deck price total, and the new total without basic lands, count Sideboard and Considering rows (`src/hooks/useDeckPrice.ts:54`), while the hook's comment says the main deck and the command zone (`src/hooks/useDeckPrice.ts:37`). #1666 recorded the zones as an I-32 open question (`docs/product/specs/i32-seller-handoff-and-affiliate-carts.md:663`); no code changed.~~ **Resolved by #1748**, on the owner's answer recorded by #1670: the totals count the main deck and the command zone.
  - ~~#1660: a `<Cards …>` element inside an XML comment of a `.dek` file is read as a card (`src/lib/import/decklist-file-dek.ts:28`, `:57`). MTGO does not write comments.~~ **Resolved by #1877.**
  - ~~#1661: "Add to another deck" checks the copy limit on the chosen zone's row only (`src/lib/deck/add-to-other-deck.ts:44-55`), so a constructed deck can take a fifth copy across its main deck and sideboard (CR 100.2a). After the add, the deck list keeps the receiving deck's earlier card count until the list is read again (`src/lib/deck/reload-on-next-open.ts:47`).~~ **Resolved by #1868**, both halves.
  - ~~#1662: after a delete, the builder can show "Deck not found" for a moment before `/decks` opens: the store drops the deck (`src/lib/deck/store.ts:1357-1368`) before the button starts the navigation (`src/components/builder/DeleteDeckButton.tsx:75-81`), and the page shows its unavailable state when the deck is gone (`src/app/[locale]/builder/[deckId]/page.tsx:783-785`). Its length was not measured in a browser.~~ **Resolved by #1869.**
  - ~~#1663: the relative update date ("Updated 2 days ago") can differ between the server render and hydration around a unit boundary, because the locale provider gets no request-time `now` (`src/app/[locale]/layout.tsx:118`); the `<time>` element suppresses the hydration warning (`src/components/deck/DeckDatesLine.tsx:65`).~~ **Resolved by #1873.**
  - ~~#1664: the percentage format of the opening-hand section repeats the Draw odds panel's own constant instead of sharing it (`src/components/deck/OpeningHandLands.tsx:46-50`, `src/components/deck/DrawOddsPanel.tsx:67-71`).~~ **Resolved by #1875.**
  - ~~#1665: the "Collection" switch also shows in the Grid view, where no card shows an Owned or Buy badge: the toolbar mounts on the Main zone in both views (`src/components/deck/DeckEditor.tsx:266`), and only the List view's rows mount the badge (`src/components/card/CardListItem.tsx:186`).~~ **Resolved by #1874.**
- **Unit tests that flake under a loaded full run** (2026-11-20). ~~`PublicDeckActions.test.tsx` read the "Saved deck" button a tick early, and `Header.test.tsx` checked the activated deck before `createDeck` resolved~~ **Resolved by #1622**, the two follow-ups #1604 recorded: each test now answers late on purpose and waits for its outcome. ~~**Still open:** the same `Header.test.tsx` test failed once more in the full run on `3e94c321`, earlier, at `findByRole("button", { name: /import/i })`, whose default wait #1622 left alone (`src/components/layout/Header.test.tsx:94`). The coverage run on `e69dabb8` passed it.~~ **Resolved by #1626**: the file loads the lazy deck-actions chunk once in `beforeAll`, so the first wait for the Import button no longer pays for it (467–631 ms before, 92–121 ms after, at idle). ~~`src/test/test-hygiene-lint.test.ts` timed out at 5 seconds in the full runs of #1629 and #1636, its first test paying for the ESLint configuration load~~ **Resolved by #1640**: the configuration loads once in `beforeAll` (1.2 s before, 12–17 ms after, at idle). Neither fix has a deterministic Red, because the failures depend on load. ~~The builder's "renames the deck from the title bar on Enter" timed out at 5 seconds in loaded full runs, five times on 2026-11-24~~ **Resolved by #1897**: it pastes the name and clicks the heading (1,792 ms before, 960 ms after, averaged over three interleaved pairs). ~~`application-layer-lint.test.ts` and `sonar-parity-lint.test.ts` timed out on their first test, which paid for the ESLint configuration load~~ **Resolved by #1913**, as #1640 did. **Still open, from #1897's body:** four other tests of the builder page file timed out at a scaled 1.5-second limit (`src/app/[locale]/builder/[deckId]/page.test.tsx`, the search filter, search panel, resize and list-view row tests); none has been reported flaking at 5 seconds. ~~A `BulkEditModal` status reset fired after its test's teardown and raised "window is not defined", which turned #1993's SonarCloud job red although every test passed~~ **Resolved by #2038**: the dialog's timers end with it.
- ~~**Two hooks shipped in #528 and #529 have no tests.**~~ **Resolved 2026-08-22 (#534).** `useApiKeys` was at **0% of 88 statements** — the largest uncovered unit in the repository, and the one that mints and revokes credentials — and `useMetaShifts` at 25.6%. Coverage **93.69% → 94.89%**, back above the 94.5% that preceded the batch. The property worth naming: **a freshly minted token must survive a failed refetch**, because it exists exactly once, in the response that created it, and the row stores only a hash. `createKey` sets it before reloading the list for that reason, and a test now fails if the order is reversed.
  - **Four older hooks remain at 0%** (`useLocalizedCardText`, `useScrollReveal`, `useTypewriter`) along with the two `instrumentation` files. They were already uncovered before that batch and were left alone.
- **The e2e gate spent months measuring something other than what it claimed** (2026-08-22, #535). `playwright.config.ts` keyed `forbidOnly`, `retries` and `workers` on `process.env.CI`, which **nothing sets** — not the e2e container, and no workflow runs Playwright at all. So `forbidOnly` was never enforced: a stray `test.only` would have narrowed the blocking gate to one test and still reported green. This is the **fourth** silent-green shape catalogued in this repository, after `PLAYWRIGHT_SPEC`, the skipped Sonar scan, and the agent-verdict gate that exited 0 on 27 failures.
  - **The rule that keeps falling out of these**: a gate whose behaviour depends on an environment variable is a gate that can be disabled by not setting it, silently. State the value outright unless something genuinely varies.
  - `trace: "on-first-retry"` could never fire either, which is why every gate failure to date produced only an aria snapshot — no network log, no DOM timeline. Now `retain-on-failure`.
- **Prisma 7 needs Node ≥ 22.12 and this workstation is on 22.11.** The roadmap's "7.x upgrade pending" line was attempted on 2026-08-22 and abandoned without a commit. `prisma@7.9.1` declares `engines: { node: "^20.19 || ^22.12 || >=24.0" }` — the exact version where Node accepts `require()` of an ESM module. The symptom is misleading: `ERR_REQUIRE_ESM` pointing into `@prisma/dev/dist/state.cjs`, and **setting `"type": "module"` does not help**, because the offending file belongs to Prisma rather than to this project — a `.cjs` cannot `require()` an ESM package whatever the consumer declares. `prisma generate` therefore fails, so the client does not exist, so `tsc`, the tests, the build and the e2e gate all fail for reasons unrelated to the change. **Nothing verifiable, so nothing was pushed**; the tree was restored. CI is already fine — the workflows use `node-version: 22`, which resolves to the latest 22.x.
  - The migration itself is roughly half an hour: generator `prisma-client` with a required `output`, a `prisma.config.ts` carrying the connection URL (with the `DATABASE_URL_UNPOOLED` fallback that migrations have always needed on Neon), `"type": "module"`, and only **three** files importing `@prisma/client`.
  - **One documented contradiction to resolve at runtime rather than on paper.** The v7 upgrade guide says driver adapters are _"required for all databases"_; the `prisma.config.ts` reference says they _"work automatically without additional configuration"_ as of v7. The two pages do not agree, so the real behaviour must be observed, not inferred.
- **The public API lives in this repository, and the roadmap said it would "likely" live in a separate one.** Built under `/api/v1` in #529 — additive and extractable later, but the split is an unresolved architecture decision, not a settled one.

- **No gate ran on the PRs that carry the change.** ~~Resolved 2026-08-21 (#515).~~ `ci.yml` and `sonar.yml` were both scoped to `pull_request: branches: [main]` while the documented flow sends every feature and fix PR to `staging`. So nothing was linted, typechecked, tested or analysed until the `staging → dev → main` promotion — after review, once the code had already landed in the integration branch. Found because Lighthouse (#514) was the only repository check present on its own PR. All three workflows now trigger on `[main, dev, staging]`; `push` stays on `main` so the badge and SonarCloud's main-branch snapshot keep one source.
  - **CodeRabbit still reports "reviews are disabled for this base branch" on staging PRs.** There is no `.coderabbit.yaml` in the repository — that setting lives in their dashboard and needs an owner action.
- ~~**`--accent` is the last colour-contrast failure.**~~ **Resolved 2026-08-21 (#519).** Split into `--accent` (backgrounds) and `--accent-text`, 91 call sites swept; accessibility is 100 on every audited page. Two further defects came out of it: `--accent-hover` at **2.98:1** under white text in the dark theme — worse than the resting state, and invisible to any audit, since Lighthouse never measures a hover — and light `--text-secondary` at 4.28:1 on `--surface-hover`. The ratchets rose to 0.95.
- **Contrast rules that only hold at one extreme keep passing review.** Three instances now: `#7c5cfc` cleared 4.5:1 on `--black` and failed on `--surface` (#516); light `--text-secondary` cleared it on `#ffffff` and failed on `#f1f3f5` (#519, my own first solve); `--accent` cleared neither. **The binding surface is the one closest in luminance to the text, not the obvious extreme** — darkest for dark themes, lightest for light ones. Both `contrast.test.ts` files assert against every surface for this reason.
- **An audit measures the page as rendered and nothing else.** `--accent-hover` shipped at 2.98:1 and Lighthouse scored the page 96. Hover, focus and active states have no coverage at all; they are only reachable by computing the ratio from the tokens, which is what `src/styles/contrast.test.ts` now does.
- ~~**`sitemap.ts` lists only `/` and `/share/<token>`.**~~ **Resolved 2026-08-21 (#521)** — and the incompleteness was the lesser half. It was **publishing capability URLs**: every `shareEnabled` deck's token went to search engines, though the sharing dialog promises "anyone with this link can view your deck" and the route serving it checks `shareEnabled`, never `isPublic`. A privately-shared deck was therefore indexable. `robots.ts` had a matching `allow: "/share/"`. Both removed; public decks, profiles and commander pages added; the bare `catch {}` now reports through `logger.error`.
- ~~**Two environment variables name the same thing.**~~ **Correction (2026-08-21, #524): they do not, and merging them would have introduced a bug.** `resolveAppBaseUrl()` resolves _the instance that is running_ — a server component calling this app's own API — so it falls back to `VERCEL_URL`, the preview host on a preview. `siteUrl()` is the site's _public identity_, used for canonicals, hreflang and the sitemap; resolving it to a preview host would publish canonical URLs pointing at deployments that disappear, which is exactly the damage #517 and #521 repaired. **On a preview the two are supposed to disagree.** The claim survived several restatements in this file, including in the entry that proposed reconciling them, because the names look interchangeable — which is the whole hazard. Each function now points at the other and says why they stay apart. Found by going to merge them, not by review.
- **`deck-builder.spec.ts:9` is a permanent `test.skip`.** `PLAYWRIGHT_TEST=1` bypasses auth server-side only; the browser never receives a NextAuth client session, and `decks/page.tsx` early-returns unless `sessionStatus === "authenticated"`, so the deck list sits on "Loading…" forever. Its neighbour asserts on that same list, so that one is only shallowly green. Fixing it needs a real login or a `storageState` fixture.
- ~~**A client disconnect is logged as a 500.**~~ **Resolved 2026-08-21 (#522).** Nineteen routes shared the shape, not one — `readJsonBody` returns a result the caller cannot ignore. Three of them (`cache/cards`, `cache/search`, `decks/[id]/snapshots`) stopped compiling when the body became `unknown` instead of `any`: they destructured it directly. They _do_ validate the fields immediately afterwards, so it was a typing hole rather than a validation hole — but `any` is what kept it open. `ai/build`, `ai/suggest` and `import/url` already handled it and were left alone.
- **A visibility rule can be wrong in a state the schema permits and nothing will say so.** `findVisibleDeck` compared `deck.userId !== viewerId` with both sides nullable, so an ownerless private deck read as owned by an anonymous viewer. `Deck.userId` is optional, but the only creation path sets it and no such row exists — **latent, never live**. It was byte-identical in four routes and tested in none; fixed and given seven tests in #522. Found by a test written as a hypothesis, not by an audit.
- **Duplication that predates a change becomes the change's problem.** SonarCloud failed #522 at 3.8% new-code duplication. The added lines were three per route, under the detector's block size; the duplications API pointed instead at 21-to-34-line blocks of pre-existing community boilerplate that merely got pulled into the new-code measure. **Ask the API which block, rather than refactoring the lines you just wrote.**

- ~~**`SONAR_TOKEN` is not set in GitHub secrets.**~~ **Resolved 2026-08-16 (#442).** The secret is set and the scan step now fails rather than skipping. A `SonarCloud Code Analysis` check appears on each PR — it never did before. Note the two tokens are different things: the gitignored `.env.sonar` drives `pnpm sonar` locally and does nothing for CI.
- **Three `setRequestLocale` / `requestLocale` deprecations are marked accepted in SonarCloud**, not fixed. next-intl points to `next/root-params`, which in Next 15.5.22 exports `unstable_rootParams` and ships a stub `.d.ts`. Migrating would trade a MINOR warning for an unstable API in the same request-locale plumbing that carries the intermittent navigation failure. Reversible — reopen them if the trade looks different later.
- ~~**Intermittent e2e failure**~~ **Diagnosed and mitigated 2026-08-20 (#495).** The mechanism was in the harness, not the app: `openBuilder` returned as soon as `waitForURL` saw the address change, before the route was usable — deck store still syncing, React still hydrating. A click in that window is **swallowed**: the listener has attached and calls `preventDefault`, but the router cannot act yet, so the native navigation is cancelled and nothing replaces it. That is load-sensitive by construction, which explains every observation, including hypothesis 3 being falsified — compile timing was a _trigger_, never the mechanism. The helper now waits for the loaded branch and `networkidle`.
  - **The fix reduced it; it did not eliminate it.** On 2026-08-20, after #495, the gate still failed four times and passed on retry each time — three of those on the `search` specs (`waitForURL` timing out inside `openBuilder`) and, notably, **once on `back navigation returns to home` itself**, the very spec #495 was written against, with the address still on `/builder/`.
  - So `networkidle` is **not a reliable hydration proxy**, or the swallowed-click mechanism is not the whole story. The mechanism above still fits every observation and the fix still removed most of the failures — but it is not closed, and it should not be described as closed.
  - **Do not run other Docker builds or repo-wide greps during the gate.** Every recurrence so far has been on a loaded host.
  - **2026-08-21, a controlled data point for the load hypothesis.** The gate failed on `back navigation returns to home` while a `next start` production server, left running from a Lighthouse verification, was still holding port 3000. The stray process was killed and **the same commit re-run green** with nothing else changed. Not proof — the flake has never been reproducible on demand — but it is the first recurrence where the load was known, self-inflicted and removable, rather than inferred afterwards.
  - **2026-08-22 (#535): most of the load was self-inflicted, and the advice never said so.** Every recurrence was attributed to a busy host, and the standing guidance was to avoid other Docker builds during the gate. Measured across the same 58 tests, each took **8–13 s under parallel load against ~2.5 s serially** — a fourfold inflation the suite was inflicting on itself with no external help. The gate now runs on one worker. That is fixing the flake rather than padding it, which is why retries stay at 0.
  - **Cost: ~3.4 min serial against 1.7 min parallel.** Both figures are stopwatch readings on full runs. Two earlier estimates derived from per-test durations were wrong in opposite directions — 8–10 min (reading parallel timings at face value) and 2m24 (summing serial ones). **Measure the whole run.**
  - Whether this closes the intermittent failure is **not yet known**: it has never been reproducible on demand, so only a stretch of green gates can answer it. Do not mark it resolved on the strength of the mechanism alone.
  - The production-build question (un-tying the e2e auth bypass from `NODE_ENV`) is **no longer blocking** and can be judged on its own merits.
- **Dev database drift**: `DeckCard.isMaybeboard` exists in the local database but not in migration history, so `prisma migrate dev` wants to reset. Work around it with `db execute` + `migrate resolve`.
- ~~**Five transitive `high` npm advisories, unfixable without majors**~~ **Resolved 2026-08-23 (#552, #554).** The premise was wrong: none of the five needed Next 16 or Prisma 7. `pnpm.overrides` reaches a transitive dependency whatever pins it, and fifteen of them took the audit from **31 advisories to 1**, with the production tree clean at every level including `--audit-level=low`. The CI gate now **blocks at `high`** and reports `moderate`, which is the step the workflow comment had been describing since 2026-08-20.
  - **One advisory cannot be closed**: `extract-zip` (`@lhci/cli > lighthouse > puppeteer-core > @puppeteer/browsers`) has no patched version published. Dev-only; it stays until upstream ships one.
  - The lesson worth keeping: "unfixable without a major" was recorded three months running without anyone testing it. An override is a two-line experiment.
- **`SONAR_TOKEN` returns HTTP 403, so no SonarCloud analysis has run since 2026-08-23.** The scanner dies before it starts: `Failed to query JRE metadata: GET https://api.sonarcloud.io/analysis/jres … failed with HTTP 403`. Every branch is affected, `main` included. **This is a different failure from the 2026-08-16 one below** — the secret is present, so the `Require SONAR_TOKEN` guard passes and the scan fails afterwards; it is rejected rather than missing, which means the token was revoked or has expired.
  - **The trap: the pre-PR checklist reads "open issues = 0" and gets it.** The issues API answers `{"total":0}` because it is serving the last successful analysis, not the code under review — the same stale-snapshot shape `sonar.yml`'s own comment warns about for a skipped scan. Batch #552–#562 shipped six commits with that gate **unsatisfied and looking green**. Treat `total: 0` as "no data" until a run succeeds.
  - Fix: regenerate at https://sonarcloud.io/account/security and update Settings > Secrets and variables > Actions.
- **Production security follow-ups** (`docs/security/production-checklist.md`, audited 2026-08-20): rate limiting is still an in-process `Map` so it counts per Vercel lambda; **no email verification** (schema is ready, no mail provider); the **Neon PITR retention window has never been verified**; the CSP still carries `'unsafe-inline'` on `script-src` because Next hydrates through inline scripts — removing it needs per-request nonces through middleware and the root layout.
- **`gh pr merge --rebase` still drifts the promotion branches.** Rebasing avoids a merge commit _on the target_, but it rewrites the promoted commits, so after `staging → dev → main` the same commits exist three times under different SHAs — identical trees, divergent histories. The fix is to reset `staging` and `dev` onto `main` after each promotion (done 2026-08-20 for batch #480–#489, and again 2026-08-23 for #552–#562). CLAUDE.md's claim that rebasing "keeps all three branches on the same commit" is only true after that reset.
  - **2026-08-23: skipping the reset eventually blocks a promotion outright, and the symptom is silence.** Once `staging` carries merge commits the target does not, a promotion PR comes back `mergeable: CONFLICTING` — and **GitHub cannot build the merge ref for a conflicting PR, so it dispatches no workflow at all.** No CI, no Lighthouse, no Sonar, no error: `gh pr checks` listed only Vercel on #563. There is nothing to read, so the first instinct is to hunt for a broken trigger. **Check `gh pr view <n> --json mergeable,mergeStateStatus` first.**
  - **A clean rebase probe is not evidence the merge will work.** `git rebase origin/dev` from `staging` printed `skipped previously applied commit …` and succeeded, which reads as reassurance and is not: a PR is tested by a _merge_, and the same edits arriving down two ancestries conflict.
  - **Unblocking needs no force-push**: open the promotion from `staging` rebased onto `dev` on a fresh branch, which is a true descendant and merges cleanly. The force-push is only for the realignment afterwards, and only once `git diff` and `git log --cherry-pick --right-only` confirm the branches hold nothing but content-free merge commits.
  - **The root cause is upstream of the promotion**: #552–#554 were merged into `staging` with `--merge`. Use `--rebase` on feature PRs and the divergence never starts.
- ~~**The matchup breakdown has no data.**~~ **Resolved (#425).** The recording bar asks for opponent strength and the breakdown shows the split. The stale copy of this line survived here and in the roadmap until 2026-08-19 — when syncing docs, check the component, not the last review.
- **Three docs are still in French**: `docs/init-prompt.md`, `docs/product/competitive-landscape.md`, `docs/security/audit-securite-2026-07-20.md` (French filename too).
- **The silent-read failure is a recurring shape, not three coincidences** (2026-08-20). Three instances found: the MTGTop8 source (#487, unnoticed for months), `DeckRatingPanel` (#505, found by accident) and `DeckCommentPanel` (#506, found by grepping for the signature). All three share it: **a read whose failure is indistinguishable from a legitimate empty state, with no way to recover.** The UI renders something plausible, so nobody suspects the fetch, and no error is logged anywhere the user or the developer looks.
  - **How to hunt it**: `if (res.ok)` followed by a state setter, and bare `catch {}` around a read that populates the UI. Both currently return nothing in `src` — the remaining `catch {}` blocks are fire-and-forget writes (localStorage, clipboard, cache) with their own error paths.
  - **The rule**: a read that populates the UI needs a failure state distinct from its empty state. An empty result and a broken fetch must not look the same.
- **A silent scraper break went unnoticed for months.** The MTGTop8 tournament source matched nothing from #205 until #487: the panel rendered its empty state, which reads as "this commander has no tournament decks" rather than "the parser is broken". `@external` contract specs now cover Archidekt, Moxfield and MTGTop8 — **an external source with no live contract test is a source that can fail without telling anyone**.
- ~~**Playtest e2e flake (2026-08-19)**~~ **Resolved (#466)**: the spec opened the playtest before the builder's lazy card load finished; the `beforeEach` now waits for a seeded card to render.
- **Masked SSR error in `Header`**: the e2e web-server log repeatedly shows `Failed to call useTranslations because the context from NextIntlClientProvider was not found` thrown from `src/components/layout/Header.tsx` on community pages, recovered by client-side rendering so nothing user-visible fails. A latent flake source — and possibly related to the navigation flake, which also matches a `useTranslations` context error in the dev log.
- **The e2e auth-bypass duplicate-key noise is expected**: parallel Playwright workers all upsert `playwright@test.local`; losers hit `User_email_key` and recover via the P2002 path in `resolveAuthenticatedUser`. Postgres logs the losers loudly — do not mistake them for the failure.

---

## Phase 15: Internationalization (i18n) — 2026-04-12 🔄 In Progress

### Infrastructure (#320) ✅

- [x] Install `next-intl` v4, wire into `next.config.ts` plugin chain
- [x] Create i18n config: `routing.ts` (10 locales, as-needed prefix), `request.ts` (dynamic message loading), `navigation.ts` (locale-aware Link/redirect/usePathname)
- [x] Restructure all page routes under `src/app/[locale]/`
- [x] `[locale]/layout.tsx` wraps with `NextIntlClientProvider`, sets `lang` on `<html>`, pre-renders all locales via `generateStaticParams()`
- [x] Compose middleware: next-intl locale detection + NextAuth session (edge-compatible)
- [x] Update `edge-config.ts` to strip locale prefix from auth path checks
- [x] Create message stub files: 10 namespaces × 10 locales = 100 JSON files (empty, ready for content)
- [x] 6 unit tests (routing config) + 7 E2E tests (locale routing, fallback, API passthrough)

### Supported Locales

en (default), fr, de, it, es, ja, zh, ko, ru, pt

### Message Namespaces

`common`, `auth`, `builder`, `deck`, `landing`, `onboarding`, `search`, `rules`, `collection`, `profile`

### Remaining Work

- [ ] Extract hardcoded English strings from components → populate `en/*.json` message files
- [ ] Wire `useTranslations()` into client components / `getTranslations()` into server components
- [ ] Add language switcher UI (dropdown in navbar or footer)
- [ ] Translate message files for 9 non-default locales
- [ ] Test dynamic locale switching and message fallback

---

## Phase 14: Landing Page & Performance — 2026-04-06 → 2026-04-12 ✅

### 3D Landing & Marketing Overhaul (#305, #308)

- [x] 3D dark fantasy landing with Three.js (chiaroscuro lighting, parchment spellbook, ember particles)
- [x] Replace 3D scene with full 9-section marketing page: hero, pain points, AI chat mockup, stats, how it works, testimonials, CTA, navbar, footer
- [x] Cinzel + Inter fonts, Scryfall mana SVGs, `useScrollReveal` + `useTypewriter` hooks
- [x] WotC legal disclaimer in footer

### Route Architecture (#311, #312)

- [x] Split `/` (public marketing landing) from `/decks` (auth-protected deck listing)
- [x] CTAs adapt to session state; post-auth redirects → `/decks`

### Performance Optimization (#315–#318)

- [x] Slim down `/api/decks` listing response — lightweight query, commander/partner/companion only
- [x] Add page/limit pagination to deck listing API
- [x] Lazy-load full deck data on `setActiveDeck` via `GET /api/decks/[id]`
- [x] Reduce onboarding, collection, and profile loading latency

### Polish & Fixes (#302–#304, #309, #310, #313, #319)

- [x] Translate remaining French UI strings to English
- [x] Fix companion color identity visual
- [x] Header logo links to landing page
- [x] Git-prune script handles worktrees safely
- [x] Resolve 54+ SonarCloud issues from landing page
- [x] Allow unauthenticated access to `/` for landing page

---

## Phase 13: User Stories — US-A → US-J — 2026-03-30/31 ✅

_(Previously documented as "Phase 13 features" in changelog)_

---

## Phase 12: User Stories — US-I → US-X — 2026-03-29 ✅

### US-I: Advanced Card Sorting & Grouping (#221)

- [x] `sortCards()` with CMC, name, price, color, type + asc/desc direction
- [x] `groupCards()` by type, CMC, color, or none
- [x] `loadSortPreference` / `saveSortPreference` with localStorage persistence per deck
- [x] `SortGroupToolbar` wired into DeckEditor main zone toolbar
- [x] `GenericGroup` component for CMC/color non-DnD groupings
- [x] Compatible with both grid and list view modes

### US-H: Deck Price Tracking (#220 + #221)

- [x] `useDeckPrice` hook: total USD, missingPriceCount, hasCards (via Zustand)
- [x] `DeckPriceDisplay` component in Stats Panel with live total
- [x] Per-card `$X.XX` green badge in `CardListItem`

### US-K: Playtest Mode (#222 + #236)

- [x] **Engine** (`src/lib/playtest/engine.ts`): pure immutable game state machine
  - `createPlaytestState` (shuffle + draw 7), `applyDrawCard`, `applyNextPhase`, `applyNextTurn`
  - `applyDamage`, `applyHeal` with life history log
  - `applyTap`, `applyUntapAll`, `applyMoveToZone`, `applyAddCounter`
  - `applyUndo` (max 10 entries)
- [x] **Store** (`src/lib/playtest/store.ts`): Zustand store isolated from main deck store
- [x] **UI Components**: LifeTracker, PhaseTracker, HandZone, BattlefieldZone, GraveyardZone
- [x] 64 tests total (28 engine + 36 UI) ✅

### US-U: Deck Templates (#223)

- [x] `DeckTemplate` Prisma model added to schema
- [x] `createTemplate`, `applyTemplate`, `getTemplatesForCommander`, `searchTemplates`, `filterByArchetype`, `getPopularTemplates`
- [x] `TemplatesModal` UI: browse, filter, apply
- [x] API `GET /api/templates`, `POST /api/templates` with Zod validation
- [x] 26 tests passing ✅

### US-X: Analytics Dashboard (#225)

- [x] `aggregateDeckStats`: total decks, total value, avg cost, favorite archetype
- [x] `getFormatDistribution`, `getArchetypeDistribution`
- [x] `getBudgetDistribution` (Budget ≤$100 / Mid-range ≤$300 / Optimized ≤$600 / cEDH)
- [x] `getRecentlyModified` with pagination
- [x] 16 tests passing ✅

### US-W: Budget Optimization & Pricing UI (#224 + #237)

- [x] `calculateDeckPrice`, `getPriceBreakdown`, `suggestBudgetReductions`, `getCardsSortedByPrice`, `findCheaperAlternatives`, `generateShoppingListCSV`
- [x] **BudgetOptimizationModal**: current vs target budget, savings-sorted suggestions, Apply per suggestion
- [x] **PricingShoppingListModal**: cost table, subtotal, CSV download, copy to clipboard
- [x] 39 tests total (20 engine + 19 UI) ✅

### Supporting work — 2026-03-29

- [x] `fix`: reconcile authenticated users with Prisma records — race-safe upsert (#233)
- [x] `fix`: stabilize printings hover preview (#235)
- [x] `feat`: hover zoom in printings modal (#234)
- [x] `fix`: replace ReDoS-prone regex in url-import and mana parse (#230)
- [x] `fix`: Web Crypto instead of Math.random for IDs and deck shuffle (#231)
- [x] `fix(sonar)`: resolve open LOW/MEDIUM issues — A11y, Zod v4, nested ternaries (#227)
- [x] `fix(sonar)`: resolve 12 HIGH/MEDIUM impact issues — complexity, reduce, stable keys (#226)
- [x] `test`: raise coverage for meta, import, playtest, templates (#228)
- [x] `test`: expand coverage for onboarding, url-import, sort, rate-limit (#229)

---

## Phase 11: User Stories — US-A → US-F — 2026-03-28 ✅

### US-A: Bulk Select in Sideboard & Maybeboard (#199)

- [x] Checkbox multi-select per card in Sideboard and Maybeboard zones
- [x] Bulk move to Main / Maybeboard / Sideboard
- [x] Bulk remove with single confirmation dialog

### US-B: Hybrid Mana Support (#200)

- [x] Parse `{W/U}`, `{2/W}`, `{B/G}` hybrid symbols in mana costs
- [x] Both colors attributed to card's color identity for validation
- [x] Hybrid pips counted as 0.5 toward each color in mana proportion stats
- [x] Hybrid symbols rendered using official Scryfall SVGs

### US-C: Enhanced AI Deck Builder — Archetypes, Budget & Rationale (#201)

- [x] Archetype templates: stax, combo, voltron, control, aggro, midrange
- [x] Budget constraint parameter passed to AI prompt
- [x] Per-card rationale explaining why each suggestion fits the deck
- [x] Improved prompt with archetype context + budget filter

### US-D: Proxy Sheet Export — Print-Ready PDF (#202)

- [x] Configurable layout: 3×3 (A4/Letter), 2×2, 1×1
- [x] PDF export via browser print API (landscape/portrait)
- [x] Image-only export with card art cropped to proxy size
- [x] Card-by-card HTML rendering fixed (#203)

### US-E: URL Import Extended — 6 Sources + Rate Limiting (#204)

- [x] Added MTGTop8, MTGDecks.net, TappedOut, Goldfish (alongside existing Moxfield & Archidekt)
- [x] Rate limiting on import requests; respects `robots.txt` and source fair-use policies
- [x] "Tournament Deck" badge displayed on imported decks
- [x] Unified error handling for private/deleted/unsupported URLs

### US-F: Commander Meta Analysis Panel — EDHRec + Tournament (#205)

- [x] Fetch and display top cards from EDHRec for current commander
- [x] Aggregate top-played cards from MTGTop8/MTGDecks tournament results
- [x] Card frequency % and meta rank displayed alongside suggestions
- [x] Panel accessible from Stats sidebar in the builder

### Supporting work — 2026-03-28

- [x] `fix(profile)`: case-insensitive username lookup & normalize on save (#196)
- [x] `fix(proxy)`: card-by-card HTML rendering (#203)
- [x] `fix(quality)`: SonarCloud smells — unsafe casts, duplication, coverage (#206)
- [x] `fix(sonar)`: resolve 38 SonarCloud issues across 19 files (#207)
- [x] `fix(security)`: regex backtracking in TappedOut parser — ReDoS prevention (#208)
- [x] `fix(security)`: regex backtracking in decklist parser — ReDoS prevention (#209)
- [x] `fix(security)`: regex backtracking in card name strip pattern — ReDoS prevention (#210)
- [x] `fix(security)`: regex backtracking in deck import parser — ReDoS prevention (#212)
- [x] `docs(infra)`: production schema sync guide + checklist (#211)

---

## Phase 10: User Stories — US-01 → US-04 — 2026-03-27 ✅

### US-01: Paginated Game Changers & Banlist Page

- [x] Dedicated `/rules` route added to main navigation
- [x] Paginated Game Changers list — full dataset fetched (bypasses Scryfall 175-card limit)
- [x] Commander banlist with search/filter UI
- [x] Quality gate metrics updated post-merge (#193)

### US-02: User Accounts & Deck Sharing

- [x] Profile page — avatar, display name, username field
- [x] Case-insensitive username lookup and storage (slug normalised to lowercase)
- [x] Deck sharing — public/private toggle, shareable `/share/[deckId]` links
- [x] Profile API extended (`GET/PATCH` username, display name)

### US-03: URL Import — Moxfield & Archidekt

- [x] `importDeckFromUrl()` helper — detects Moxfield vs. Archidekt from URL structure
- [x] Moxfield URL parser and deck fetch
- [x] Archidekt URL parser and deck fetch
- [x] Error handling for unsupported URLs, private decks, and network failures

### US-04: First-Run Onboarding Wizard

- [x] Onboarding wizard component — step-by-step tour on first login
- [x] Contextual tooltip system — help icons with descriptive popovers
- [x] Replay option — "Show me again" in user settings
- [x] Wizard state persisted in user profile (won't re-trigger unless explicitly replayed)

### Supporting work — 2026-03-27

- [x] `fix(auth)`: force Google account picker on every sign-in (#186)
- [x] `fix(sonar)`: deprecated Zod/React types and a11y warning (#184)
- [x] `fix(sonar)`: 7 SonarCloud issues in auth and card components (#183)
- [x] `test`: coverage raised from 91% to 98% (#188)
- [x] `docs`: database reset instructions in infrastructure.md (#187)
- [x] `docs`: roadmap split into Technical and Functional sections (#185)

---

## Phase 9: Authentication & Multi-User (#181) — 2026-03-26 ✅

### NextAuth.js v5 Integration

- [x] Install `next-auth@beta`, `@auth/prisma-adapter`, `bcryptjs`
- [x] Prisma models: `User`, `Account`, `Session`, `VerificationToken`
- [x] Migration: `20260326000000_add_nextauth_users` (applied to Supabase)
- [x] `userId` FK on `Deck` and `CollectionCard` (nullable for backward compat)
- [x] Cleanup: drop legacy `isMaybeboard` column drift

### Auth Configuration

- [x] `src/lib/auth/config.ts` — NextAuth config with Prisma adapter, JWT strategy
- [x] Google OAuth provider + Credentials (email/password) provider
- [x] JWT callbacks propagate `user.id` to session
- [x] `src/lib/auth/types.ts` — Session type augmentation

### Route Protection

- [x] `src/middleware.ts` — redirects pages to `/auth/signin`, returns 401 JSON for API
- [x] Public endpoints exempted: `/api/auth/*`, `/api/health`, `/api/share/*`, `/share/*`
- [x] `requireAuth()` helper — returns session or 401
- [x] `requireDeckOwner(deckId)` helper — loads deck, verifies ownership or returns 403/404

### API Route Updates

- [x] `GET /api/decks` — filters by `userId`
- [x] `POST /api/decks` — sets `userId` on creation
- [x] All `/api/decks/[id]/*` routes — ownership verification via `requireDeckOwner()`
- [x] All `/api/collection/*` routes — scoped by `userId`
- [x] New: `POST /api/auth/signup` — registration with Zod validation, bcrypt, email normalization
- [x] New: `GET/PATCH/DELETE /api/user/profile` — profile CRUD

### UI Components

- [x] `SignInForm` — Google OAuth button + email/password form, error handling
- [x] `SignUpForm` — registration form, auto sign-in after success
- [x] `UserMenu` — avatar dropdown (initials fallback), profile link, sign out
- [x] `SessionProvider` wrapping app in `providers.tsx`
- [x] Auth pages: `/auth/signin`, `/auth/signup`

### Tests

- [x] `helpers.test.ts` — 7 tests (requireAuth, requireDeckOwner)
- [x] `signup/route.test.ts` — 11 tests (validation, creation, conflict, errors)
- [x] `profile/route.test.ts` — 15 tests (GET, PATCH, DELETE, auth checks)
- [x] All 880 tests passing (33 new)

---

## Bug Fixes — 2026-03-26

### MDFC/DFC flip in search results (#176)

- [x] Fix: `CardGrid` draggable branch now passes `cardFaces` and `isFlexibleLand` to `CardImage`
- [x] MDFC/DFC cards show 3D flip animation in search results grid view (was static single-face)

### MDFC/DFC flip in deck editor (#178)

- [x] Fix: `DeckEditor` now passes `cardFaces` and `isFlexibleLand` to `CardImage` in all 4 grid locations (commander, partner, main zone, sideboard/maybeboard)
- [x] Fix: `rebuildCardFaces()` in store reconstructs face data from DB fields (name `//` split + Scryfall image URLs) so flip persists after page reload
- [x] MDFC/DFC cards show 3D flip animation in deck editor grid view

### cardFaces reconstruction on deck load (#179)

- [x] Fix: `loadDeck` now calls `rebuildCardFaces()` on every loaded card — MDFC/DFC flip persists after page refresh

### SonarCloud cleanup — batch (#168, #169, #170, #171)

- [x] Reduced cognitive complexity in `CardFlip` and `useCardFlip` (#168)
- [x] Resolved LOW issues across 16 files (#169)
- [x] Cleared full SonarCloud backlog — 18 issues (1 HIGH, 4 MEDIUM, 13 LOW) (#170)
- [x] Final 3 issues (2 MEDIUM, 1 LOW) resolved (#171)

### SonarCloud issues (#180)

- [x] S6582 (MEDIUM): optional chain in `store.ts` — `cardFaces?.[1].typeLine` instead of `!== undefined &&`
- [x] S6847 (LOW): `CardNoteInline.tsx` — event listeners moved from `<dialog>` to `<form>` for a11y

### Bundle analyzer (#172)

- [x] `@next/bundle-analyzer` installed as dev dependency
- [x] `ANALYZE=true pnpm build` generates client/edge/nodejs bundle visualisations

---

## Search By Type (#174) — 2026-03-26 ✅

- [x] `CARD_TYPE_FILTERS` constant — 10 card type entries (Creature, Instant, Sorcery, Enchantment, Artifact, Planeswalker, Land, Battle, MDFC, DFC Transform)
- [x] `buildTypeSearchQuery()` — Scryfall query builder with OR-joined type filters + optional name
- [x] "By Type" tab in builder search panel — checkbox grid, optional name search bar
- [x] 11 new tests in `search.test.ts` — 857 total passing

---

## Phase 8: Feature Batch — Deck Tools (2026-03-26) ✅

### Deck Snapshots (#154)

- [x] `DeckSnapshot` Prisma model (cardList JSON, commander, cardCount, createdAt)
- [x] API: `GET/POST /api/decks/[id]/snapshots` + `DELETE` + transactional `/restore`
- [x] `snapshot-api.ts` typed client helper
- [x] `SnapshotsPanel` — save popover, version history list, diff badge (+/- cards), restore/delete with confirmation

### Playtest Mode (#152)

- [x] `usePlaytest` hook — Fisher-Yates shuffle, London mulligan, drawCard, nextTurn
- [x] `PlaytestModal` — fullscreen fan hand display, hover card preview, library pile, control buttons
- [x] Playtest button (Dices icon) in DeckEditor toolbar

### Maybeboard (#155)

- [x] `isMaybeboard Boolean` field on DeckCard (Prisma + migration)
- [x] Store: `addToMaybeboard`, `removeFromMaybeboard`, `moveToMaybeboard`, `moveToDeck`
- [x] API routes: POST/PATCH support `isMaybeboard`
- [x] `MaybeboardPanel` with Move to Deck / Remove per card
- [x] `CardListItem` Bookmark button + In Maybeboard badge
- [x] `CardGrid` Maybeboard overlay badge + bookmark hover button
- [x] Stats: maybeboard cards excluded from all totals
- [x] 20 new tests (stats exclusion + store actions)

### Deck Annotations — Description, Card Notes, Tags (#156)

- [x] `description String?` on `Deck` + `DeckDescriptionEditor` collapsible textarea
- [x] `notes String?` on `DeckCard` + `CardNoteInline` inline popover + export as `// comment`
- [x] `tags String[]` on `Deck` + `DeckTagsEditor` pill UI + home tag filter bar
- [x] 51 new tests (store-notes, export-notes, tags) — 111 total

### Enhanced Deck Statistics (#163)

- [x] `avgCmcWithLands` / `avgCmcWithoutLands` dual CMC rows
- [x] `turn1Playable` — CMC ≤ 1 card count
- [x] Mana Alignment — symbol ratio vs. production ratio, per-colour imbalance flags
- [x] `recommendedLandsByColor` per-colour land recommendations
- [x] Hybrid pip support (0.5 per colour in ratios)
- [x] Collapsible Mana Alignment panel in DeckStats UI

### Enhanced Search Filters (#161)

- [x] Color AND/OR/EXACT mode toggle
- [x] Colorless filter (C symbol, mutually exclusive with WUBRG)
- [x] Lands toggle, CMC mode tabs (Range/Exact/Min/Max)
- [x] Price range (min + max), subtype, keyword filters
- [x] Power/Toughness range (Creature only)
- [x] Interaction archetype presets (Removal, Counterspell, Board Wipe, Tutor, Draw, Ramp)
- [x] Filter presets saved to `localStorage`
- [x] 47 tests in `search.test.ts`

---

## MDFC / DFC Support (2026-03-26)

| Item                                                           | Status      |
| -------------------------------------------------------------- | ----------- |
| CardFace type + DeckCard fields                                | ✅ Complete |
| ScryfallCard.layout + DFC_LAYOUTS                              | ✅ Complete |
| getCardImageUri face param                                     | ✅ Complete |
| categories: isDfcLayout, isMdfcWithLandBack, categorizeDfcCard | ✅ Complete |
| store: buildCardFaces, makeDeckCard DFC fields                 | ✅ Complete |
| stats: flexibleLands count                                     | ✅ Complete |
| CardFlip: 3D Moxfield-style flip animation                     | ✅ Complete |
| CardImage: delegates to CardFlip                               | ✅ Complete |
| CardListItem: Turn Over button + △▽ badge                      | ✅ Complete |
| CardGrid: DFC support                                          | ✅ Complete |
| useCardFlip hook                                               | ✅ Complete |
| CSS: backface-hidden, preserve-3d utilities                    | ✅ Complete |
| Tests: 20 new DFC tests                                        | ✅ Complete |

---

## Phase 12: Import & Proxy Polish (2026-04-02 → 2026-04-03) ✅

### Scryfall Import & Combos

- [x] **Robust DFC/MDFC name resolution**: `name-index.ts` maps `A // B`, `A//B`, and front-face names to a single Scryfall card
- [x] **Collection API front-face handling**: `scryfallCollectionLookupName()` always sends the front face for `POST /cards/collection`
- [x] **Combo detection stability**: Commander Spellbook batching + Considering zone exclusion to avoid false positives

### Proxy Export (Images + Text-only)

- [x] **CORS-safe image proxy**: `/api/proxy-card-image?url=` loads Scryfall art server-side, exposes data URLs for the print popup
- [x] **Progress + graceful failure**: proxy modal shows loaded/failed counts and falls back to text layout when images fail
- [x] **Text-only mode**: Content toggle (Card art / Text only); text-only skips preload and enables Print / Save PDF immediately
- [x] **Readable fallback layout**: larger fonts for name, type, and oracle text; P/T badge bottom-right using Scryfall power/toughness

### Schema, API, and Quality

- [x] **DeckCard.power / DeckCard.toughness** stored in Prisma + DB with idempotent migrations
- [x] **Deck API pairingType** accepts `character_select` (TMNT Character Select partner mechanic)
- [x] **SonarCloud cleanup**: open issues S7735, S6644, S6582 resolved (ProxyExportModal negated conditions + name-index defaults)

## Phase Completion Summary

| Phase    | Name                                              | Status      |
| -------- | ------------------------------------------------- | ----------- |
| Phase 1  | Foundation Scaffold                               | ✅ Complete |
| Phase 1+ | Integration (DB, DnD, Import)                     | ✅ Complete |
| Phase 2  | Intelligence (Combos, Theme, Pairing)             | ✅ Complete |
| Phase 3  | Database & Prisma                                 | ✅ Complete |
| Phase 4  | AI Suggestions                                    | ✅ Complete |
| Phase 4+ | Polish, Bug Fixes & UI Enhancements               | ✅ Complete |
| Phase 5  | Collection Mode                                   | ✅ Complete |
| Phase 6  | UX Polish — Grid Density, Zone D&D, Bracket Rules | ✅ Complete |
| Phase 7  | Infrastructure & Observability                    | ✅ Complete |
| Phase 8  | Feature Batch — Deck Tools                        | ✅ Complete |
| Phase 9  | Authentication & Multi-User                       | ✅ Complete |
| Phase 10 | User Stories — US-01 → US-04                      | ✅ Complete |
| Phase 11 | User Stories — US-A → US-F                        | ✅ Complete |

---

## Phase 4+ AI Builder Improvements

### Status: ✅ Complete

- [x] Streaming NDJSON API response (analysis → suggestions → removals → done)
- [x] Improved prompt with all deck cards, bracket dimensions, themes, gaps
- [x] Cards to Remove (4 removal suggestions per analysis)
- [x] AISuggestionsPanel "Cards to Cut" section with Remove button
- [x] Deck state hash cache to avoid redundant API calls
- [x] BracketScore passed to hook instead of just number
- [x] Animated streaming card entries in panel
      | Phase | Name | Status |
      |---|---|---|
      | Phase 1 | Foundation Scaffold | ✅ Complete |
      | Phase 1+ | Integration (DB, DnD, Import) | ✅ Complete |
      | Phase 2 | Intelligence (Combos, Theme, Pairing) | ✅ Complete |
      | Phase 3 | Database & Prisma | ✅ Complete |
      | Phase 4 | AI Suggestions | ✅ Complete |
      | Phase 4+ | Polish, Bug Fixes & UI Enhancements | ✅ Complete |
      | Phase 5 | Deck Annotations (feat/deck-notes-description) | ✅ Complete |

---

## Phase 5 Checklist (Deck Annotations)

### Deck Description

- [x] `description` field on `Deck` (Prisma schema + migration)
- [x] `DeckDescriptionEditor` — collapsible textarea in DeckEditor sidebar
- [x] `updateDeckDescription` store action with optimistic update
- [x] API PATCH sanitisation (max 2000 chars)

### Card Notes

- [x] `notes` field on `DeckCard` (Prisma schema + migration)
- [x] `CardNoteInline` — 📝 icon + inline popover textarea in list view
- [x] Note preview shown below card name (amber text) when non-empty
- [x] `updateCardNotes` store action with optimistic update
- [x] API PATCH sanitisation (max 1000 chars)
- [x] `exportPlainText` emits notes as `// comment` after card line

### Deck Tags

- [x] `tags` field on `Deck` (Prisma schema + migration, PostgreSQL array)
- [x] `DeckTagsEditor` — pill UI with color coding and suggestions
- [x] Tag suggestions: casual / cEDH / WIP / budget / tuned / theme
- [x] `addTag` / `removeTag` store actions with deduplication guard
- [x] API PATCH sanitisation (trim + max 50 chars per tag)
- [x] Home page tag filter bar + tag pills on deck cards

### Tests

- [x] 51 new tests (store-notes, export-notes, tags)
- [x] Total: 111 tests, all passing

---

## Phase 4+ Checklist (Polish & Enhancements)

### Bug Fixes

- [x] Drag from search to empty deck — droppable zones were unmounting when deck empty (dnd-kit)
- [x] removeCard HTTP 404 — `toDeckCard` was using `scryfallId` instead of DB `id`
- [x] Hydration mismatch on `<html>` — `data-theme` set by inline script before React hydrates
- [x] Missing `zod` dependency in package.json
- [x] Card tooltip shown far right — now follows mouse cursor via `createPortal` with viewport clamping

### SEO (#153)

- [x] `robots.txt` — blocks private routes, allows public pages
- [x] Dynamic sitemap with shared decks
- [x] Enriched metadata (keywords, Twitter card, canonical)
- [x] JSON-LD structured data (`SoftwareApplication`)
- [x] Dynamic OG image via `/api/og` edge route

### Footer Fix (#166)

- [x] Shortcuts button aligned inline with copyright in footer (was on a separate row)

### UI Enhancements

- [x] Inline deck rename in builder title bar (click name → input → Enter/Escape)
- [x] Card printing selector modal with oracle text panel (mana cost, type line, card text, price)
- [x] Search mode tabs: By Name / By Set / By Color
- [x] Dynamic set search — all sets fetched from Scryfall API (replaces static list), 1h cache, sorted newest first
- [x] Mana symbols in color filter — official Scryfall SVGs (W/U/B/R/G/C) replacing emojis
- [x] Commander art crop as background on home deck cards
- [x] Favicon SVG + OG image (1200×630)
- [x] Page metadata: title template, keywords, openGraph
- [x] Light / dark theme toggle with persistence
- [x] Export deck (multiple formats: Moxfield, MTG Arena, MTGO, TappedOut, Archidekt, Manabox, Plain Text)
- [x] Export — companion card included in all formats (was silently dropped before)
- [x] Export — Manabox format added (popular iOS/Android app)
- [x] Export — MTGO companion placed in sideboard correctly
- [x] ExportModal — card count includes companion
- [x] Delete deck with confirmation
- [x] Deck card grid view with card images (alongside list view)
- [x] Commander hover tooltip with full card details
- [x] Card grid hover overlay (name + mana cost + add indicator)
- [x] Game Changer toast warning on addCard
- [x] Mana symbols as official Scryfall SVGs in color filter
- [x] Oracle text panel in printing selector modal

### Security

- [x] Next.js upgraded to patch RCE CVE
- [x] Scryfall image domains restricted in `next.config.ts`
- [x] Security headers (X-Content-Type-Options, X-Frame-Options)
- [x] Input validation with Zod on all API routes

### Features

- [x] Companion card support (sideboard slot, outside the 99)
- [x] Commander pairing types (partner, friends-forever, etc.)
- [x] AI-assisted deck suggestions (Phase 4)
- [x] Combo detection via Commander Spellbook API
- [x] Deck description (collapsible editor, markdown-friendly)
- [x] Card notes (inline popover, note preview, export as comments)
- [x] Deck tags (pills, color-coded, home-page tag filter)

### Infrastructure

- [x] Prisma upgraded to v6
- [x] Next.js upgraded to 15.5.14
- [x] `.gitattributes` for LF line ending normalization
- [x] `LEGAL.md` — WotC fan site policy + Scryfall disclaimer
- [x] Footer component with legal notices on home page
- [x] README: banner, legal section, comprehensive docs

---

## Phase 1–3 Checklist (Foundation → Database)

### Infrastructure

- [x] Next.js 15 App Router
- [x] TypeScript 5 strict mode
- [x] Tailwind CSS 4
- [x] pnpm package manager
- [x] ESLint 9 + Prettier 3
- [x] Zustand 5 store
- [x] TanStack Query 5
- [x] dnd-kit 6
- [x] Framer Motion
- [x] Vitest 3 + Testing Library
- [x] Playwright E2E
- [x] Docker Compose + PostgreSQL 16
- [x] Prisma ORM (schema, migrations, client)

### Core Types

- [x] `DeckCard`, `Deck`, `DeckStats`, `BracketScore`
- [x] `CardCategory` (15 categories)
- [x] `SearchFilters`, `ViewMode`
- [x] `CommanderPairingType`
- [x] Scryfall API response types

### Scryfall Integration

- [x] Rate-limited API client (100ms between requests)
- [x] Card search, named lookup, batch collection, autocomplete
- [x] Game Changers list endpoint
- [x] Commander banlist endpoint
- [x] Image URL helpers (all sizes)
- [x] Search query builders (name, commander, set, color)
- [x] 24h DB cache via `CardCache` Prisma model

### Deck Logic

- [x] Auto-categorization engine (15 categories)
- [x] `computeDeckStats()` — mana curve, color distribution, avg CMC
- [x] `scoreBracket()` — 6-dimension scoring
- [x] `validateCardForDeck()` — singleton, color identity, banlist
- [x] Text decklist import/export
- [x] Store enrichment: GC + banlist cross-reference on addCard/setCommander

### API Routes

- [x] `GET/POST /api/decks`
- [x] `GET/PATCH/DELETE /api/decks/[id]`
- [x] `POST/DELETE /api/decks/[id]/cards`
- [x] `DELETE/PATCH /api/decks/[id]/cards/[cardId]`
- [x] `GET/POST /api/cache/cards`
- [x] `POST /api/ai/suggest`

### Hooks

- [x] `useCardSearch` — TanStack Query, 5 min cache
- [x] `useCardLookup` / `useCardLookupByName`
- [x] `useDeck` — Zustand + computed stats
- [x] `useBracketScore` — memoized
- [x] `useGameChangers` — GC list + `isGameChanger()` helper
- [x] `useBanlist` — banlist + `isBanned()` helper
- [x] `useCombos` — Commander Spellbook API
- [x] `useTheme` — dark/light preference store
- [x] `useAISuggestions` — AI analysis with provider fallback

### Components

- [x] `CardImage`, `CardGrid`, `CardListItem`, `CardTooltip`
- [x] `DraggableCard`, `PrintingSelectorModal`
- [x] `SearchBar`, `SearchFilters`, `SearchResults`, `SetAutocomplete`
- [x] `DeckEditor` — droppable categories, list/grid toggle
- [x] `DeckStats`, `ManaCurve`, `ColorDistribution`
- [x] `BracketIndicator`, `GameChangersBadge`, `BanlistAlert`
- [x] `CombosPanel`, `AISuggestionsPanel`
- [x] `ImportDialog`, `ExportModal`
- [x] `Header`, `Footer`
- [x] `EnrichmentProvider`, `ThemeSync`

### Pages

- [x] Root layout with theme + fonts + `suppressHydrationWarning`
- [x] Providers (TanStack Query + EnrichmentProvider)
- [x] Home / deck list page with commander art backgrounds
- [x] Builder page: 3-panel layout (Search | DeckEditor | Stats)
- [x] Search mode tabs (By Name / By Set / By Color)
- [x] Commander mode toggle

---

## P0 User Stories

| #    | User Story                           | Status  |
| ---- | ------------------------------------ | ------- |
| US-1 | Search cards using Scryfall syntax   | ✅ Done |
| US-2 | Pick a commander                     | ✅ Done |
| US-3 | Add cards to deck (click/drag)       | ✅ Done |
| US-4 | See live deck stats                  | ✅ Done |
| US-5 | See bracket score update live        | ✅ Done |
| US-6 | Warn about banned cards              | ✅ Done |
| US-7 | Warn about Game Changers             | ✅ Done |
| US-8 | Warn about color identity violations | ✅ Done |

## P1 User Stories

| #     | User Story                                            | Status  |
| ----- | ----------------------------------------------------- | ------- |
| US-9  | Set a budget with per-card flagging                   | ✅ Done |
| US-10 | Manually recategorize cards (drag between categories) | ✅ Done |
| US-11 | Import decklist from plain text                       | ✅ Done |
| US-12 | Export deck                                           | ✅ Done |
| US-13 | Toggle grid/list view                                 | ✅ Done |
| US-14 | Inline deck rename                                    | ✅ Done |
| US-15 | Choose card printing/art                              | ✅ Done |
| US-16 | Search by set or color                                | ✅ Done |
| US-17 | Companion card support                                | ✅ Done |

## P2 User Stories

| #     | User Story                     | Status               |
| ----- | ------------------------------ | -------------------- |
| US-18 | Hover card to see full-size    | ✅ Done              |
| US-19 | Filter by color/type/CMC/price | ✅ Done              |
| US-20 | Persist multiple decks         | ✅ Done (PostgreSQL) |
| US-21 | Combo detection                | ✅ Done              |
| US-22 | AI deck suggestions            | ✅ Done              |
| US-23 | Light/dark theme               | ✅ Done              |

## P3 User Stories

| #     | User Story                                      | Status  |
| ----- | ----------------------------------------------- | ------- |
| US-24 | Save named snapshots (deck versions)            | ✅ Done |
| US-25 | Playtest — draw hand, mulligan, simulate turns  | ✅ Done |
| US-26 | Maybeboard — track considered cards             | ✅ Done |
| US-27 | Annotate deck with description, notes, and tags | ✅ Done |
| US-28 | Enhanced stats — CMC split, Turn 1, alignment   | ✅ Done |
| US-29 | Advanced search filters with presets            | ✅ Done |

---

## Known Issues / Next Steps

1. **E2E tests** — Playwright tests need updates for new UI (search tabs, printing selector, companion)
2. **Paginated GC/banlist** — only first page fetched (Scryfall 175 cards/page limit)
3. ~~**Mobile responsiveness** — 3-panel layout not optimized for small screens~~ ✅ Fixed in #189
4. **AI provider config** — requires `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` env var; falls back to mock

---

## Metrics

| Metric                | Value      |
| --------------------- | ---------- |
| Source files          | ~85        |
| API routes            | 12         |
| Prisma models         | 5          |
| Hooks                 | 11         |
| Components            | ~45        |
| Test files            | ~14        |
| Tests passing         | 880+       |
| Test coverage         | 98%        |
| Phase 1 P0 completion | 100%       |
| Phase 1–11 completion | 100%       |
| Build                 | ✅ Passing |

---

## Phase 5: Collection Mode ✅

### Implemented

- [x] **Prisma model** — CollectionCard with scryfallId, name, quantity, foil, condition, price, acquiredAt, imageUri
- [x] **Migration** — 20260321140000_add_collection_card (unique index on scryfallId+foil)
- [x] **API routes** — GET/POST /api/collection + PATCH/DELETE /api/collection/[id]
- [x] **Zustand store** — collectionStore with collectionCards, collectionCardsFoil maps
- [x] **CollectionProvider** — pre-loads collection at app startup
- [x] **/collection page** — grid/list, search, stats (unique cards, total, value), qty controls
- [x] **AddToCollectionDialog** — search + add with quantity/foil/condition form
- [x] **CollectionBadge** — "In Collection (xN)" on search results (grid + list)
- [x] **DeckCardOwnershipBadge** — "Owned" / "Buy" on deck editor list items
- [x] **Search filter** — "Show only collection cards" toggle
- [x] **Header nav** — Collection link

---

## Phase 6: UX Polish — Grid Density, Zone D&D, Bracket Rules 🔄

### Implemented

- [x] **Grid density selector** — 2/3/4/6/8 columns, default 6, persisted in store
- [x] **Grid view for Sideboard & Maybeboard** — same grid/density as Main zone
- [x] **Active zone–aware card add** — click/D&D adds to current tab (Main/Sideboard/Considering)
- [x] **Drag & drop cross-panel** — `MeasuringStrategy.Always` + `DroppableZone` wrappers
- [x] **Keyboard-accessible zone moves** — explicit Main → Sideboard/Considering and secondary-zone controls (#970)
- [x] **Commander/Partner clickable in grid** — opens printing selector like regular cards
- [x] **Bracket 4 for 2-card infinite combos** — RC rule enforced via Spellbook data
- [x] **∞ badge in BracketIndicator** — red badge when 2-card infinite combo detected

### In Progress / Next

- [x] **Mobile responsiveness** — header hamburger menu, builder tab navigation, collection grid (#189)
- [ ] Persist deck zone (sideboard/maybeboard) state to DB
- [ ] E2E tests (Playwright) for new drag & drop flows
- [ ] Add keyboard reordering and complete mobile alternatives for remaining drag-only actions

---

## Phase 7: Infrastructure & Observability 🔄

### Completed

- [x] **Vercel deployment** — app live, auto-deploy on push to `main`
- [x] **Supabase** — PostgreSQL hosted, Transaction Pooler configured for Vercel (IPv4 compatible)
- [x] **GitHub Actions CI** — lint + typecheck + test coverage + build on every PR
- [x] **Branch protection** — `main` requires CI green before merge
- [x] **Husky pre-commit hooks** — lint-staged runs `next lint --fix` + `prettier --write`
- [x] **Health check endpoint** — `GET /api/health` returns DB status
- [x] **Sentry** — error tracking on frontend + backend (EU data center)

### In Progress / Next

- [ ] UptimeRobot — configure monitor on `/api/health`
- [ ] Sentry source maps — add `SENTRY_AUTH_TOKEN` to Vercel
- [ ] Fix CI typecheck errors in test files

---

## MDFC/DFC Card Flip Support

### Implemented (2026-03-26)

- `CardFace` interface; `cardFaces?`; `isFlexibleLand?`; `flexibleLands` stat
- `isDfcLayout()`, `isMdfcWithLandBack()`, `categorizeDfcCard()`, `MDFC_LAYOUTS`
- `buildCardFaces()` + `computeCmc()` in store; `getCardImageUri` face param
- `CardFlip` 3D component; `useCardFlip` hook; `CardListItem` Turn Over; `CardGrid` cardFaces
- Tests: `useCardFlip.test.ts` (6+), MDFC section in `categories.test.ts`
- `docs/product/roadmap.md`: MDFC and DFC items marked done
  | Metric                | Value      |
  | --------------------- | ---------- |
  | Source files          | ~75        |
  | API routes            | 7          |
  | Prisma models         | 3          |
  | Hooks                 | 9          |
  | Components            | ~38        |
  | Test files            | 9          |
  | Tests passing         | 111        |
  | Phase 1 P0 completion | 100%       |
  | Phase 1–5 completion  | 100%       |
  | Build                 | ✅ Passing |

---

## Batch #409–#421 — deck analytics and localised cards (2026-08-16)

> The 2026-03-26 snapshot above is kept for comparison only. Live figures live in **Current metrics** at the top of this file — one place, so they cannot disagree with each other.

Four roadmap lines were closed and one correction stood down:

- **Mana alignment** and **per-colour land recommendations** (#410) and **turn-1 playability** (#412) — the three entries reopened on 2026-08-16 for claiming features with no implementing code. All three are now real.
- **Playtest session analytics** (#418, #421) — `analytics.ts` had been written and tested since US-AG Phase 1 with no model to feed it. Model, route, recording and history panel now exist.
- **Localised card data** (#415) — moved from open to in progress: the resolution layer is done and wired into the printing selector; the remaining card surfaces are not.

The #418 migration was hand-written around the `DeckCard.isMaybeboard` drift rather than letting `migrate dev` reset the database. That drift, and the rest of the debt this batch leaves behind, are listed once under **Known open issues** at the top of this file.
