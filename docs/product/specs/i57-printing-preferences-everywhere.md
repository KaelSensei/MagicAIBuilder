# I-57: Printing Preferences Applied Everywhere

> **Initiative:** I-57, proposed for the [roadmap](../roadmap.md) · **Status:** Proposed · **Priority:** Next · **Written 2026-11-10**
> **Research:** dated notes of 2026-11-10 on how competitors choose a printing, Scryfall's search keywords, and a sample of 150 Commander staples resolved through Scryfall's API. The notes are not committed, so every external fact cites a numbered entry in [Sources](#sources).
> **Owns:** the player's printing rule, its per-deck override, per-card pins, the order in which a printing is chosen when a card enters a deck by any path, the reason recorded with each choice, and the reviewed diff that applies the rule to an existing deck. **Does not own:** printing-level ownership and the acquisition plan ([I-06](i06-collection-and-purchase-planning.md)); free copies and the commitment index ([I-16](i16-decks-buildable-from-a-collection.md)); the market choice and dated prices ([I-32](i32-seller-handoff-and-affiliate-carts.md)); finish, language, the printing selector's controls, the line syntax and change history ([I-37](i37-editor-depth.md)); export formats ([I-50](i50-play-this-deck-online.md), [I-10](i10-interoperability-and-integrations.md)); colour signals ([I-49](i49-colour-vision-and-low-vision-display.md)); what the copilot generates ([I-02](i02-checkable-ai-copilot.md)).

## Overview

A card enters a deck here by at least ten paths: search, drag from search, the printing selector, text import, URL import, bulk edit, the AI wizard, an AI suggestion, a card package and a fork. Each picks a printing its own way. Most ask Scryfall for a card by name and receive Scryfall's newest edition. On 2026-11-10 that edition was a Universes Beyond printing for 87 of the 150 most-played Commander cards, 67 of them from two Star Trek sets released on 2026-11-13, three days later [11]. A player who wants the original art, the cheapest copy in euros or no crossover printings changes each card by hand.

I-57 gives each player one printing rule. The rule runs wherever a card enters a deck, can be applied to a whole deck as a reviewed diff, can be overridden per deck, and decides the printing that prices, exports, proxies and the acquisition plan then use. The copilot never chooses a printing; the rule does.

Gap-mining rated this partly covered (I-06's outcome "which printing to use", I-37's finish) and effort S–M. Archidekt, TappedOut and Moxfield offer printing defaults free, so nothing here is a paid-tier candidate. It is Next because the entry points disagree today and two defects found while writing this spec make choices and prices wrong now.

## What the market does

Read on 2026-11-10 unless dated otherwise.

| Product                | Default and rule                                                                                                                                                                                                                                              | Whole deck, exclusions, owned                                                                                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Archidekt**          | Since 2019, "the most recent nonfoil, non-gold-bordered version" when none is given [2]. "Preferred Printing": Cheapest, Most expensive, Fanciest, Newest, Oldest; "Fanciest" follows a hierarchy and "your mileage may vary" [1]                             | "Optimize printings" on selected cards shows a preview; each line can be unchecked before "Overwrite # Cards". Exclusions exist, none checked by default. Foil-only and UB or Secret Lair exclusions were requested; owned-first "not on the immediate horizon" [1] |
| **TappedOut**          | Newest by default; a deck-editor dropdown "Default Printings" offers Newest, Oldest, Lowest Price, Highest Price (2025-09-14) [4]. A cheapest default was first asked for in 2016 [5]                                                                         | Set codes per line for anything finer. A user asked on 2025-12-09 for a saved default art per card across decks, which the site does not appear to offer [4]                                                                                                        |
| **Moxfield** (weak)    | An account "Default Scryfall Query" accepts `prefer:oldest`, `prefer:default` or `not:ub`; users report it does not apply to imported lists [6]. Its 2020 wiki: any printing can be chosen, with its price [7]                                                | An "Update to Oldest" action was requested and reported merged into the More menu; a UB toggle request was completed, then reopened [6]. Search summaries only: the board and help pages refused automated requests                                                 |
| **Cockatrice**         | One printing per card can be pinned; it is used "whenever the printing isn't explicitly specified" (3.2.0-beta.2, 2026-11-08) [8]                                                                                                                             | Per card, not per deck                                                                                                                                                                                                                                              |
| **Deckstats**          | Not verified. A 2021 forum request, read as a search summary, says it sometimes picks the cheapest printing and sometimes not; the forum refused automated access [15]                                                                                        | —                                                                                                                                                                                                                                                                   |
| **Scryfall** (the API) | `prefer:oldest`, `newest`, `usd-low`, `usd-high`, `eur-low`, `eur-high`, `promo`, `default`, `atypical`, `ub`, `notub`; filters `not:universesbeyond`, `is:default`, `is:atypical`, `border:`, `frame:`, `is:full`, `is:foil`, `is:digital`, `game:paper` [9] | `/cards/collection` by name "Finds the newest edition of a card"; search and collection are limited to 2 requests per second and a query to 1,000 characters [10]                                                                                                   |

**What the newest edition is, computed 2026-11-10** [11]. The 150 most-played Commander-legal non-basic cards (Scryfall, `order:edhrec`) were resolved by name. 87 resolved to a Universes Beyond printing; search returned the same printing for 149. Lotus Petal resolved to Tempest Remastered, a Magic Online-only printing with no price. Three of the 150 had no USD price. One copy of each priced card cost 1,885.19 USD at the newest edition and 1,748.41 USD at the cheapest (145 cards, −7.3%); in euros, 1,634.60 against 1,455.74 (133 cards, −10.9%). Dark Ritual costs 8.54 USD in its newest printing and 0.25 USD in its cheapest. The cheapest USD printing was itself Universes Beyond for 50 cards, so "cheapest" and "no Universes Beyond" conflict. The One Ring and Delighted Halfling have only Universes Beyond printings: a hard filter removes them, as Moxfield users report of `not:ub` [6]. Secret Lair spans five set codes of three set types, and The List (`plst`) is typed `masters` in Scryfall's set list, so exclusions need code lists, not set types [11].

**Demand.** Four web searches aimed at Reddit, standard and extended, found no thread. Demand appears instead on Moxfield's board [6], TappedOut's forum [4][5] and Archidekt's [1][3], in another product's issue (opened 2026-10-14) where imports lost their printing and defaulted to Secret Lair or promo art, fixed by ranking set types [12], and in EDHMat's import guide: "crossover reprints take over the table"; its Command Tower appeared in its Marvel printing [13].

**The gap.** No product found applies one rule at every entry point, import and AI included, records why each printing was chosen, or puts an owned copy first. Archidekt's preview-and-uncheck is the model for the whole-deck diff.

## Current state in this codebase

Verified on `dev` at `72fbfc1` on 2026-11-10 by reading the code; nothing was run.

- **Name lookups return Scryfall's newest edition.** `src/lib/scryfall/client.ts` exposes `getCardByName` and `getCardByNameFuzzy` (`/cards/named`), `getCardCollection` (`/cards/collection`) and `searchCards` (default `unique`, `order=edhrec`). They serve text and URL import (`ImportDialog.tsx`, `ImportFromUrlTab.tsx`, through `fetchInBatches` in `src/lib/deck/batch-fetch.ts`), the AI wizard (`importCardsInBatches` and the commander lookup in `DeckWizard.tsx`), AI suggestions (`addNamedCardToZone` in `src/lib/deck/ai-add-card.ts`), suggestion evidence (`src/app/api/ai/suggest/route.ts`) and the server check of generated decks (`src/lib/ai/generated-deck-legality.ts`). The AI returns names only (`src/app/api/ai/build/types.ts`).
- **Imports drop the printing their source gives.** `SET_CODE_PATTERN` in `src/lib/deck/import.ts` strips `(SET) 123`. `src/lib/import/url-import.ts` reads Moxfield's `card.name` and Archidekt's `oracleCard.name` only, although Archidekt's public payload carries the Scryfall `uid`, `collectorNumber`, `edition.editioncode` and a `modifier` such as `Normal` [14].
- **Owned-first is implicit and partial.** `getOwnedPrinting` in `src/lib/deck/store.ts` takes the first collection row with the same name, a positive quantity and a different Scryfall ID, from the collection the browser loaded (`InitProvider.tsx`, signed-in only). `addCard`, `addDeckCard` and `applyBulkEdit` call it; `setCommander`, `setPartner`, `setCompanion` and `addToMaybeboard` do not. No notice tells the player. The roadmap's I-06 line says import matching remains open; main-deck import rows already pass through `addCard`.
- **Defect 1: an explicit pick can be replaced.** `handlePrintingSelect` in `src/app/[locale]/builder/[deckId]/page.tsx` passes the printing chosen in the selector to `addCard`. When the player owns any other printing of that name, `addCard` adds that one instead. Because the lookup skips the chosen ID, this happens even when the player owns the chosen printing too.
- **Defect 2: a printing swap keeps the old price.** `swapCardPrinting` sends `scryfallId`, `imageUri` and `artCropUri` to `PATCH /api/decks/[id]/cards/[cardId]`, never `price`. Deck totals (`PricingShoppingListModal.tsx`, `ShoppingListModal.tsx`) and the acquisition plan (`src/lib/collection/acquisition-plan.ts`) read `DeckCard.price`.
- **Name lookups do not filter paper.** `searchCardPrintings` adds `game:paper`; the name lookups do not, hence the digital-only Lotus Petal above.
- **Packages, forks and duplicates copy printings.** `src/app/api/community/card-packages/[packageId]/apply/route.ts` writes the package author's `scryfallId`; `src/app/api/decks/[id]/fork/route.ts` and `duplicate/route.ts` copy rows.
- **The printing selector** (`PrintingSelectorModal.tsx`, `useCardPrintings.ts`) lists paper printings newest first, owned first, with an owned-only filter (#978). It shows the set code, not the collector number or a price per printing.
- **No preference storage.** `User` in `prisma/schema.prisma` has no preference fields; `NotificationPreference` is the one-to-one precedent. `src/app/[locale]/settings/` holds `api-keys` and `notifications` only. `Deck` has no printing override. `DeckCard` stores `scryfallId` and a USD `price`, with no reason, finish or collector number. `ScryfallCard` (`src/lib/scryfall/types.ts`) lacks `released_at`, `set_type`, `collector_number`, `frame`, `frame_effects`, `border_color`, `full_art`, `promo`, `finishes` and `digital`. Prices are USD only (`makeDeckCard` in `src/lib/deck/store-card-faces.ts`).

## Functional requirements

### 1. The rule

1.1 A signed-in player has one rule with an **order** (newest; original, meaning oldest; cheapest in the player's market; a preferred frame: default, classic 1993 or 1997, borderless, full art; or bling: atypical treatments first), **exclusions** (Universes Beyond, Secret Lair, The List, promos) and **owned first** on or off.
1.2 Digital-only printings are never chosen for a paper deck, whatever the rule.
1.3 Cheapest uses the market chosen under [I-32 requirement 2](i32-seller-handoff-and-affiliate-carts.md#2-market-and-prices) and Scryfall's daily price, never a converted one. Until I-32 slice 3 ships, cheapest means USD and says so. A printing with no price in the market is never the cheapest.
1.4 Bling prefers atypical treatments, such as borderless, showcase and extended art, over the default frame, through Scryfall's `prefer:atypical` [9]. Once [I-37 slice 12](i37-editor-depth.md#13-finish-language-and-date-added-on-deck-cards) records finish, bling also prefers foil, then etched, where the printing exists in that finish.
1.5 Secret Lair and The List are code lists reviewed in a pull request and dated: on 2026-11-10, `sld`, `slu`, `slc`, `slp`, `pssc` and `plst`, `ulst` [11]. Universes Beyond uses Scryfall's `not:universesbeyond`. A weekly check reports any Scryfall set named "Secret Lair" or "The List" missing from the lists.
1.6 Until a player saves a rule, their cards keep the printings they get today (Decided 2026-12-27, D-46). Changing the default never changes an existing row.
1.7 The settings page states the rule as a sentence ("Newest printing, no Universes Beyond, Secret Lair or The List, my copies first") and links the Scryfall query that resolves it, so the player can check it on scryfall.com.
1.8 The rule lives at `/[locale]/settings/printings`. Guests keep the printings they get today (D-46).

### 2. Precedence and fallback

2.1 One pure function decides, first match wins: (1) a printing the player chose in this action; (2) a printing the source names; (3) the player's pin for the card; (4) an owned printing, when owned first is on; (5) the rule's result; (6) the fallback.
2.2 Among owned printings, copies not committed to another deck come first once [I-16 slice 4](i16-decks-buildable-from-a-collection.md) ships, then the rule's order. Ownership matches by Oracle identity once I-37 slice 12 stores it, by name before.
2.3 When exclusions remove every printing, the fallback keeps the order and ignores the exclusions, with a notice naming the card ("The One Ring: no printing outside your exclusions; LTR used"). A card is ranked down, never dropped.
2.4 Every deck row records its `printingSource`: explicit, source, pin, owned, rule, fallback or legacy. Existing rows are legacy.
2.5 The same rule, Scryfall data and price date give the same printing. Ties go to release date, newest first, then set code, then collector number.
2.6 A printing in a deck never changes on its own. Price moves, new sets and rule changes affect new entries and the reviewed diff only.

### 3. Every entry point

3.1 The rule runs for search, drag from search, quick add and clipboard entries without a printing (I-37), text and URL import, bulk-edit additions, the AI wizard's cards and commander, AI suggestions and their alternatives, recommendations, card packages, commander, partner and companion slots, and the maybeboard. A test enumerates the store actions that create deck rows and fails when one bypasses the resolver.
3.2 Import keeps a printing its source names: a text line's `(SET) collector-number` through Scryfall's set-and-number identifier, an Archidekt row through its `uid`. A printing that does not resolve falls back to the rule with a notice. The dialog offers "Use my printing rule for every card".
3.3 A fork keeps the source's printings by default; a package applies the player's rule by default, because its printings are another player's choice. Both dialogs offer the other option. Duplicating one's own deck keeps printings.
3.4 The AI never picks a printing. Prompts carry names only, and a set code in a model reply is ignored. Budget checks in the wizard and the copilot price the printing the rule will pick, in the player's market ([I-02 requirement 5](i02-checkable-ai-copilot.md#5-card-data-checks-before-a-generated-deck-is-saved)).
3.5 After an import, a build or a package, a summary counts the cards per source in 2.1 and lists fallbacks and unresolved printings, announced in a polite live region. A single add shows its reason in the card panel, not in a toast.
3.6 A 100-card import resolves in at most 8 Scryfall search requests, fallbacks included, batching names with `or` under the 1,000-character limit, at 2 requests per second [10], through the existing server cache.

### 4. Applying the rule to an existing deck

4.1 "Apply my printing rule" computes a diff: for each line, the current and proposed printing with set, collector number, treatment and price in the market, and the deck total before and after.
4.2 Lines whose source is explicit, pin or owned are listed unchecked; the others are checked. The player may uncheck any line.
4.3 Apply writes only the checked lines, in one transaction, against the deck version previewed; a deck changed since then gets 409 and a reload prompt. It changes printing, image URIs, price and `printingSource`, and nothing else.
4.4 Apply is one undo entry, and one history batch with an automatic snapshot once [I-37 slice 10](i37-editor-depth.md) ships.
4.5 The diff runs on the whole deck or on an I-37 multi-select.

### 5. Per-deck override and pins

5.1 A deck may override the rule, for example bling for a showcase deck and cheapest for a budget build. The deck header names the rule in force.
5.2 A player may pin a printing for a card from the printing selector. The pin wins over the rule in every deck, as in Cockatrice [8] and as a TappedOut user asked [4]. Pins are listed and removable in settings.
5.3 Removing an override or a pin changes no existing row.

### 6. Where the chosen printing travels

6.1 **Price.** A printing change updates the row's price in the same write (defect 2). Once I-32's dated snapshot ships, totals read it by Scryfall ID and finish instead of a copied value.
6.2 **Exports.** The stored Scryfall ID is the source of set code and collector number for every export ([I-50 requirement 2](i50-play-this-deck-online.md#2-card-identity-across-platforms)). Text export writes `(SET) collector-number`, so a printing round-trips ([I-37 requirement 7](i37-editor-depth.md#7-text-bulk-edit-in-place)).
6.3 **Proxies** print the stored printing, as `src/lib/deck/proxy.ts` does today.
6.4 **Acquisition plan.** Each line shows its `printingSource`. I-32's exact-or-any choice defaults to "any" for rows chosen by a cheapest rule and to "exact" for explicit and pinned rows.

### 7. Display and accessibility

7.1 Treatments and finishes are named in text: Foil, Etched, Borderless, Showcase, Extended art, Universes Beyond, Secret Lair, The List. No shimmer, colour or icon carries one alone ([I-49 requirement 2](i49-colour-vision-and-low-vision-display.md#2-a-second-channel-for-every-colour-signal-141)).
7.2 The settings page previews three cards under the current rule; each image's alt text names the set and treatment.
7.3 The printing selector adds each printing's collector number and price in the market and marks the printing the rule would pick.

### 8. Free and paid

8.1 Everything here is free. Archidekt, TappedOut and Moxfield offer printing defaults at no charge [1][4][6], and printing data is card data, which the strategic boundaries keep free. There is no paid-tier candidate for [I-30](i30-business-model-and-paid-tier.md).

## Data model / API

```
PrintingPreference  userId (unique, cascade), order (newest|oldest|cheapest|frame|bling), frame?, excludeUniversesBeyond,
                    excludeSecretLair, excludeTheList, excludePromo, ownedFirst, updatedAt
DeckPrintingRule    deckId (key, cascade), same fields as PrintingPreference   -- no row: the player's rule
PrintingPin         userId, oracleId, cardName, scryfallId, setCode, collectorNumber, createdAt   @@unique([userId, oracleId])
DeckCard          + printingSource (explicit|source|pin|owned|rule|fallback|legacy, default legacy)
ScryfallCard      + released_at, set_type, collector_number, frame, frame_effects, border_color, full_art, promo, finishes, digital
```

- `src/lib/printing/choose-printing.ts` holds the pure precedence function; `rule-query.ts` compiles a rule into its Scryfall query.
- `GET` and `PUT /api/user/printing-preference`; `GET /api/user/printing-pins`; `PUT` and `DELETE /api/user/printing-pins/[scryfallId]`.
- `GET`, `PUT` and `DELETE /api/decks/[id]/printing-rule`: the deck's own rule and its player's (slice 10).
- `POST /api/printings/preview` takes a rule and answers three fixed cards under it, for the settings page (slice 4).
- `POST /api/printings/resolve` takes names or parsed lines and an optional deck ID, and returns per line `{ scryfallId, source, notice? }` with the query used. It is read-only and runs on the server.
- `POST /api/decks/[id]/printings/preview` returns the diff; `POST /api/decks/[id]/printings/apply` takes `{ baseUpdatedAt, lines[] }` and answers 409 when the deck has moved.

## Non-goals

- A cross-seller cheapest split or listing-level prices ([I-32 requirement 6.2](i32-seller-handoff-and-affiliate-carts.md#6-splitting-and-the-price-watch)).
- Condition preferences, which belong to I-32's `AcquisitionLinePref`.
- Re-choosing printings automatically when prices move or a set is released.
- Letting a language model choose or suggest a printing.
- Platform printings for Arena or Magic Online exports, which I-50 requirement 2.3 chooses at export time.
- A rule for guests; they get the product default.

## Testing strategy

- **Solitary:** the precedence table in 2.1, tie-breaks, the all-excluded fallback, digital-only rejection, unpriced printings under cheapest, and uncommitted owned copies first.
- **Query compiler:** one snapshot per rule shape; every keyword it emits appears in a stored copy of Scryfall's syntax page.
- **Contract fixtures:** recorded Scryfall responses from 2026-11-10 for Sol Ring, Command Tower, Dark Ritual, The One Ring and Lotus Petal, with the expected printing under each rule.
- **Sociable store:** the entry-point enumeration (3.1); an explicit pick survives owning another printing (defect 1); a swap updates the price (defect 2).
- **API:** apply changes only checked lines and only printing fields, in one transaction; a stale base gets 409.
- **Import:** `(SET) 123` and Archidekt `uid` are kept; an unresolvable printing falls back with a notice.
- **E2E:** with "no Universes Beyond", importing Sol Ring does not yield `trc`; applying the rule to a deck changes its total as previewed.

## Delivery slices

| #   | Slice                                                                                                                                                                                                                                                                                                                                                                                                             | Depends on                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | Defects 1 and 2: an explicit pick is never replaced; a printing swap updates the row's price Done (#1504, #1505).                                                                                                                                                                                                                                                                                                 | —                                 |
| 2   | `choosePrinting` with precedence and fallback; `printingSource` column; added `ScryfallCard` fields _(2026-12-27: done, not wired to an entry point yet, which is slice 5's work)_                                                                                                                                                                                                                                | —                                 |
| 3   | Rule-to-query compiler, batched server resolver with cache, exclusion code lists and the weekly set check _(2026-11-10: I-67 slices 9 and 10 later switch the source to local tables; no new dependency)_ _(2026-12-27: done; `pnpm printing:set-codes` is the set check, and no schedule runs it yet)_                                                                                                           | 2                                 |
| 4   | `PrintingPreference`, its API, the settings page with sentence, query link and preview; the product default _(2026-12-27: done; the form starts from open questions 1 and 4, `DEFAULT_PRINTING_RULE`; no deck follows it without a save, D-46)_                                                                                                                                                                   | 3                                 |
| 5   | Every entry point in 3.1 through the resolver, with the enumeration test and the add summary _(2026-12-27: done; who saved no rule keeps today's printings, D-46. Packages followed in slice 8; a single add's reason in the card panel, 3.5, and its fallback notice, 2.3, are left)_                                                                                                                            | 3 (product default until 4 ships) |
| 6   | Import keeps source printings: Archidekt `uid` first, text `(SET) number` next; "use my rule" option _(done 2026-12-22: text lines, through Scryfall's set-and-number identifier, with a notice when a printing falls back to the name, #2232; the Archidekt `uid`, Moxfield's `scryfall_id` and CSV rows, #2246; the "use my rule" option on 2026-12-27, see [As built, slice 6](#as-built-slice-6-2026-12-27))_ | 5; I-37 slice 16 for text lines   |
| 7   | AI wizard and copilot: the rule picks printings and budget checks price them _(2026-12-28: done; see [As built, slice 7](#as-built-slice-7-2026-12-28))_                                                                                                                                                                                                                                                          | 5                                 |
| 8   | Fork and package dialogs: keep source printings or use my rule _(2026-12-27: done; see [As built, slice 8](#as-built-slice-8-2026-12-27))_                                                                                                                                                                                                                                                                        | 5                                 |
| 9   | Apply the rule to a deck: preview, uncheck, one transaction, 409, one undo _(2026-12-27: done for the whole deck, from the Deck Price panel; the multi-select of 4.5 is left)_                                                                                                                                                                                                                                    | 3                                 |
| 10  | Per-deck override _(2026-12-27: done; see [As built, slice 10](#as-built-slice-10-2026-12-27))_                                                                                                                                                                                                                                                                                                                   | 4, 9                              |
| 11  | Per-card pins _(2026-12-27: done; see [As built, slice 11](#as-built-slice-11-2026-12-27))_                                                                                                                                                                                                                                                                                                                       | 2, 4                              |
| 12  | Selector shows collector number, price in market and the rule's pick _(2026-12-27: done; see [As built, slice 12](#as-built-slice-12-2026-12-27))_                                                                                                                                                                                                                                                                | 3                                 |
| 13  | Cheapest in the EUR market                                                                                                                                                                                                                                                                                                                                                                                        | 4; I-32 slice 3                   |
| 14  | Bling with finish                                                                                                                                                                                                                                                                                                                                                                                                 | 4; I-37 slice 12                  |
| 15  | Owned first by uncommitted copies                                                                                                                                                                                                                                                                                                                                                                                 | 5; I-16 slice 4                   |

### As built, slice 6 (2026-12-27)

- **The option.** "Use my printing rule for every card" is a box in the preview of a pasted list and of a deck read from its address, off at first. It shows only when a printing the list names was found, and only to a player who saved a rule (D-46); a list that names none follows the rule without it.
- **What it does.** The whole list is asked of the rule in the one request of slice 5. A card the rule has no answer for keeps the printing the list names, and the summary of 3.5 counts it as such, also when our server gives no answer at all.

### As built, slice 7 (2026-12-28)

- **The wizard's printings** already followed the rule since slice 5, commander included. What was missing was the budget: the limit per card went to the model and nothing read it again.
- **The wizard's limit.** Once the deck is saved, the wizard reads the rows it holds, so it checks the printing each card really got: a pin, an owned copy, the rule's pick, the fallback or the usual printing. It names the cards over the limit, the dearest first, and the cards without a known price, which are never counted as free. It reports only: no card leaves the deck. It costs no request, and a printing lookup that fails loses no card. A player without a rule sees it too; their printings do not change (D-46).
- **A suggestion's price** in the copilot was that of the card's usual printing, while adding the card gave another. The panel now asks what adding each card would give, in one request to `POST /api/printings/resolve` for the whole answer, alternatives included, and reads the owned printings the rule left undecided in one request to Scryfall. It shows that price, says why the printing is chosen, and says when it is over the limit or has no price. The change's preview adds the same price. A saved deck rule or a new pin asks again, without another AI call. When nothing answers, the usual price stays.
- **What the model writes.** A set code, a collector number or a tag after a name is not read, so "Sol Ring (C21) 263" is Sol Ring in the printing of the rule. Before, that card was lost as unknown, and a commander written so rejected the whole deck. A name no card has is still refused by the existing check, and no printing is asked for it.
- **Unchanged:** prompts, models, quotas and routes. The suggest stream gains `evidence.card`, the id and name of the card found.
- **Left:** prices are in US dollars, since the app records no market for a player yet (I-32 slice 3).

### As built, slice 8 (2026-12-27)

- **Who is asked.** Only a player who saved a rule. Without one, a fork is still one press and a package shows no choice (D-46). A fork had no dialog: the press now asks the server whether a rule exists, and opens one only then.
- **Requests.** `POST /api/decks/[id]/fork` and `POST /api/community/card-packages/[packageId]/apply` take `printings: "source" | "rule"`, `source` by default for a fork and `rule` for a package. They take no printing: the server reads the saved rule. Under a rule the answer holds `printings`, the summary of 3.5. The package preview says `hasPrintingRule`.
- **Lookup.** The resolver of slice 3, at most 300 names, within the `deck-printings` rate limit. When Scryfall leaves one card without an answer the route answers 424 and writes nothing; the dialog says so, and the source's printings stay one press away.
- **What changes.** The printing, its images, price and `printingSource`, and for a fork the deck's `commanderId`, `partnerId` and `companionId`. Zones, copies, categories and the credit do not.
- **Cards that keep the source's printing under a rule,** each named with the reason: no paper printing, past the 300 names, or another line of the same zone already in the rule's printing (as in slice 9). So a second line of Island in a fork, or a package's Island in a deck that has the rule's Island, keeps its printing.
- **Summary.** A fork shows it before the copy opens; a package shows it under the packages.

### As built, slice 10 (2026-12-27)

- **Whose rule.** A deck follows its own rule when it has one, and its player's saved rule otherwise. With neither, cards keep the printings of today (D-46). A deck with its own rule follows it even when its player saved none. There is no "no rule for this deck" choice: 5.1 names an override, not an exemption. Pins still go first, in every deck.
- **Where it is set.** In the Deck Price panel: one line says whose rule the deck follows, and "This deck's printing rule" opens the choice. The deck header 5.1 names has no room left at 360 px or in French. The dialog says the player's rule in words, links to it, and shows the settings page's own form for a rule of the deck. A first rule starts from the player's. A guest sees none of it.
- **The deck that counts is the one the card goes to.** The server reads the rule of the deck the request names and checks that the player owns it; another player's deck is answered 404, as a missing one. This covers a card added by its name, by search, drag, quick add, import and the AI, a card sent to another deck, a card package, a deck build, the lands of a completion, the mark in the printing selector, and "Apply my printing rule", whose review says when the rule is the deck's own. A deck about to be created has no rule of its own yet and follows the player's.
- **Another deck without a rule.** A card sent there keeps the row's printing, as before. An owned copy goes as that copy (slice 5), whatever the target's rule.
- **Copies.** Duplicating one's own deck copies its rule, as its budget and theme are copied. A fork never does: the new deck follows its new owner's rule, and nothing tells them that the source has one. Restoring a snapshot leaves the rule alone.
- **Changing it (5.3).** Saving or removing a deck's rule writes that one row. No card, no `Deck.version` and no `updatedAt` moves, so no other tab meets a conflict, and the dialog says so.
- **Data.** A table of its own, `DeckPrintingRule`, keyed by the deck, in place of the `Deck.printingRule` JSON column planned above. Prisma reads every column of `Deck` in most queries, so a column missing before the migration would stop decks from opening, and any public read of a deck could have carried the rule to other people. The row goes with its deck.
- **Before the migration.** A missing table reads as "no rule of its own": adding, opening, saving, duplicating and exporting work as today. Only saving a deck's rule fails, and the dialog says it was not saved.
- **Account.** The download gives each deck's `printingRule`, null for none. Public decks, share links, deck exports and the API never carry it.
- **Requests.** One to our server when the panel shows, one more when the dialog opens. The browser remembers "no rule" per deck, and forgets it when any rule or pin is saved.

### As built, slice 11 (2026-12-27)

- **In the selector.** Under each printing, "Pin" or "Unpin". The picture still chooses the printing for this row; the pin does not touch the row, and a line says what each does. The pinned printing carries a "Pinned" mark in words and a sentence above the list names it. A card has one pin: another press moves it.
- **Who.** A signed-in player, with or without a saved rule. Without one, only the pinned cards change: every other card gets the printing it got before (D-46). A guest and the collection's selector have no "Pin".
- **Identity.** A pin is one row per account and Scryfall Oracle id, not per name as planned: the id is the same for every printing, language and face, and survives a rename. The whole English name is kept too, because decks and lists name cards: a list's "Fire", "Fire // Ice" and a pin made on a French printing meet. The name of a back face alone finds no pin. The set and number are kept so that a pin whose printing is gone can still be named. The routes take the printing's Scryfall id, because a card name can hold " // ".
- **Precedence (2.1).** A pin goes after a printing chosen in this action or named by the source, before an owned copy and the rule, and the row says `pin`. A row whose source is `owned`, added to another deck, now gives way to a pin. A copy the player adds because they own it (deck completion, swap for a card I own) stays that copy.
- **Copies.** A fork that keeps the source's printings keeps them all: the source names them. Under "use my rule" pins go first. A package follows pins by default, also without a rule. The import option "Use my printing rule for every card" still shows only to a player with a rule. "Apply my printing rule" proposes the pinned printing first and still needs a saved rule.
- **Summary (3.5).** "a printing you pinned" is a line of its own. A player with pins and no rule sees that line alone.
- **A pin that cannot be used.** When Scryfall no longer has the printing, or has it only for a video game, the card goes on to its owned copy, the rule or today's printing; the selector and the settings page say so. When Scryfall gives no answer, the card is treated as any card the rule could not decide: the pin is not passed over for another choice. A pinned printing that cannot be played, such as a gold-bordered one, is allowed as an explicit pick is. A single add gives no message at that moment, as in slice 5.
- **Settings → Printings.** The list of pins, each with its picture, set and number, and "Unpin". It says that adding or removing a pin changes no card already in a deck (5.3).
- **Limits.** 300 pins an account, and 60 requests a minute for the three verbs together. The count is read before the write, so requests sent at the same instant can pass 300 by a few.
- **Requests.** All the pins a request needs are read from Scryfall together, 75 at a time, through the card cache; adding a card adds none once they are cached.
- **Data.** Pins are in the account download and go with the account. Before the migration is applied, a missing table reads as no pins.

### As built, slice 12 (2026-12-27)

- **Each printing.** Its set code and collector number, then its price. The button that chooses it is named by the card, the set and the number, so two printings of one set have two names.
- **Price.** In US dollars, as deck prices are: the app records no market for a player yet (I-32 slice 3). A printing sold only in foil or etched foil shows that price with its finish. Without a dollar price it says "No known price"; a euro price never stands in. The panel beside the list shows Scryfall's dollar and euro prices of the printing under the pointer or the focus.
- **The rule's pick.** The selector asks `POST /api/printings/resolve` for the card, the question an added card asks, so the owned printing goes first when the rule says so and the mark is what adding the card would give. A sentence above the list names the pick and leads to it; when the rule leaves out every printing, it says so (2.3). The mark moves no printing and selects none.
- **A pick outside the list.** The list is Scryfall's first page of 175 printings, and in the player's language when the card exists in it, while the rule picks an English printing. That one printing is then read through the card cache and joins the end of the list.
- **No mark** for a guest, for a player who saved no rule (D-46), and when our server or Scryfall gives no answer: nothing is said. In the collection and on the Game Changers page numbers and prices show, but no mark: the printing does not enter a deck there.
- **Requests.** One to our server per opening, none to Scryfall from the browser. The list never waits for it.

Slice 1 fixes what players hit today and needs no product decision. Slices 2 to 5 are the core; the Archidekt part of slice 6 can ship without I-37.

## Open questions

1. **The product default.** Keep Scryfall's newest edition, or default to the newest regular printing, excluding Universes Beyond, Secret Lair, The List and promos with the fallback in 2.3? 87 of 150 staples resolve to Universes Beyond today [11]; EDHMat and another product rank such printings down [12][13], while Archidekt checks no exclusion by default [1]. This spec recommends the regular printing. **Decided 2026-12-27 ([D-46](../owner-decisions.md#decided-on-2026-12-27)):** a player who saved no rule keeps today's behaviour exactly. The values the settings form starts from were not part of the answer.
2. **Language.** Should the rule also prefer French printings for French players? I-37 records the language played and Scryfall filters by `lang:`, but `prefer:` has no language option [9], so the resolver would need a second query per batch. Decide with I-11 before slice 4.
3. **Moxfield printings.** Does Moxfield's import payload carry a Scryfall ID or set and number? Moxfield refused automated requests, so this was not checked (I-10). Pasted text with `(SET) number` covers it once slice 6 ships.
4. **Owned first by default.** It is on, silently, for signed-in players today. Keep it on and make it visible, or off until the player opts in? This spec recommends on. **Decided 2026-12-27 (D-46):** nothing changes for a player who saved no rule; a saved rule says it either way.
5. **The bling order.** Scryfall's `prefer:atypical` does not rank borderless against showcase or extended art, and Archidekt calls its own order subjective [1]. Accept Scryfall's choice in v1, or rank treatments locally from `frame_effects` and `border_color`?

## Fourteenth pass (2026-11-14)

Moxfield feedback 2748, read 2026-11-14, asks to put "switch printing" and "make foil / nonfoil" back on the card's first menu. The poster says those actions now take two clicks, behind an Edit menu, and names them as the most used actions after moving a card to the sideboard or to Considering. The page printed no vote total ([2748](https://moxfield.nolt.io/2748)). This spec owns the printing that gets chosen. I-37 owns the editor chrome. The acceptance lives here so a menu change does not invent a second printing rule.

#### US-57-14-01

As a player changing one card's printing or foil, I want both actions on the card's first menu, so that I do not open an Edit submenu for each card.

**Passing.** The card's first menu contains "Switch printing" and "Foil" or "Nonfoil", in English and French, each one action. Switch printing opens the existing printing chooser. Foil toggles the finish the printing actually has. A printing with no foil does not gain a foil mark. The preference rule in this spec still decides the printing when the player has not pinned one.

**Non-passing.** Either action sits only behind a second menu. A foil toggle that marks a printing Scryfall does not list as foil. A menu that changes the account's printing preference when the player only wanted this card. That preference is a different control, and the card stays pinned to what the player just chose.

**Acceptance.** One menu, two actions, the existing chooser, no new printing rule. The keyboard reaches both actions by name.

**Open question.** The poster also wants the actions back "since the new version". Moxfield's editor redesign is already the open question on I-37 about what shipped on 2026-09-28. This item does not wait on that answer, because the two actions exist in our editor once I-37 records finish. It waits on that finish field, which is I-37 slice 12, and not on Moxfield.

## Sources

1. Archidekt, [Development Update – Printing Optimization](https://archidekt.com/news/3289648), read 2026-11-10; the only absolute date on the page is a moderator reply edited 2022-09-22.
2. Archidekt, [Changelog 0.7.0](https://archidekt.com/news/11650), edited 2019-04-04.
3. Archidekt forum, [Cheapest card version available](https://archidekt.com/forum/thread/19355/1), posts five to seven years old, read 2026-11-10.
4. TappedOut forum, [How do I avoid alternate art when deckbuilding?](https://tappedout.net/mtg-forum/tappedout/how-do-i-avoid-alternate-art-when-deckbuilding/), 2025-09-14 to 2025-12-09.
5. TappedOut forum, [Default card version](https://tappedout.net/mtg-forum/tappedout/default-card-version/), 2016-06-08.
6. Moxfield feedback board, [#48](https://moxfield.nolt.io/48), [#910](https://moxfield.nolt.io/910), [#1066](https://moxfield.nolt.io/1066), [#2417](https://moxfield.nolt.io/2417), read as search summaries on 2026-11-10; the board answered automated requests with HTTP 403.
7. Moxfield, [Features wiki](https://github.com/moxfield/moxfield-public/wiki/Features), last edited 2020-10-14.
8. Cockatrice, [Editing decks: printings](https://cockatrice.github.io/docs/d7/d64/editing_decks_printings.html), version 3.2.0-beta.2 of 2026-11-08.
9. Scryfall, [Search syntax reference](https://scryfall.com/docs/syntax), read 2026-11-10.
10. Scryfall API documentation, [`/cards/collection`](https://scryfall.com/docs/api/cards/collection), [`/cards/search`](https://scryfall.com/docs/api/cards/search) and [`/cards/named`](https://scryfall.com/docs/api/cards/named), read 2026-11-10.
11. Computed for this spec on 2026-11-10 from the [Scryfall API](https://scryfall.com/docs/api): the first 150 results of `f:commander -t:basic game:paper` ordered by `edhrec`; each resolved through `/cards/collection` by name and `/cards/named`; compared with `prefer:usd-low` and `prefer:eur-low` searches and with `is:ub unique:prints`; set codes from [`/sets`](https://api.scryfall.com/sets). Prices are Scryfall's daily figures of that date.
12. GitHub, krakenhavoc/cmd_and_ctrl, [issue #3605](https://github.com/krakenhavoc/cmd_and_ctrl/issues/3605), opened 2026-10-14, closed as completed.
13. EDHMat, [How to import a decklist from Moxfield or Archidekt](https://edhmat.com/guides/import-deck-moxfield-archidekt), updated 2026-09-24.
14. Archidekt public deck API, [deck 28130431](https://archidekt.com/api/decks/28130431/), one request on 2026-11-10, read for field names only.
15. Deckstats forum, [topic 5353](https://deckstats.net/forum/index.php/topic,5353.0/prev_next,next.html), 2021, read as a search summary on 2026-11-10; the page answered an automated request with HTTP 402.

## Feature contract (Full, 2026-11-11)

The roadmap entry is a link. This section is the player contract. The engineering slices above, if this file already had them, stay the build plan.

### Summary and problem

a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

### Goals

- With "no Universes Beyond", importing Sol Ring never yields a Universes Beyond printing, and each deck row says why its printing was chosen; a printing the player picks stays picked; a swap updates the price; and applying the rule to a deck changes its total exactly as the preview showed.

### Non-goals

- Do not reverse a non-goal already named in the moved record or in the roadmap's strategic boundaries.
- Do not invent a usage count, a win rate, or a score the moved record does not already cite from a named source.

### Personas

See the roadmap persona table. This initiative serves the rows that list its id.

### User stories

#### US-57-01

As a player who picked a printing, I want that printing to stay, so that a later import does not swap it for a different edition and a stale price.

#### US-57-02

As a signed-out player, I want the guest rule in the rollout to be true, so that I am not shown a control that fails when I have no account.

#### US-57-03

As a player using a keyboard or a screen reader, I want the primary action to have a name and a visible focus, so that colour is not the only signal.

### Acceptance criteria

#### AC-57-01 Happy path

Given a signed-in player and the English locale
When choosing a printing keeps it, including when the player owns another printing of the same card.
Then that outcome holds, and the French locale shows the French catalogue string for every new control

#### AC-57-02 Happy path

Given a signed-in player and the English locale
When a printing change updates the stored price.
Then that outcome holds, and the French locale shows the French catalogue string for every new control

#### AC-57-03 Happy path

Given a signed-in player and the English locale
When the rule that chooses a printing is the same at search, import, the wizard and a suggestion.
Then that outcome holds, and the French locale shows the French catalogue string for every new control

#### AC-57-04 Error and failure

Given the action cannot finish
When the player retries or leaves the screen
Then the last confirmed state is unchanged, and the message is a catalogue string rather than a stack trace or a raw status code

#### AC-57-05 Edge cases

Given an empty deck, a missing price, or a field the record says may be absent
When the screen renders
Then the empty state says what is missing, and it does not show a zero in place of an unknown value

#### AC-57-06 Guest and signed-in

Given the rollout in this contract
When a guest and a signed-in player open the same surface
Then the rollout holds: Signed-in. A guest and a signed-in player who saved no rule both keep today's printings (D-46, 2026-12-27). No flag.

#### AC-57-07 Locales

Given the ten catalogs
When this feature adds a user-facing string
Then The ten catalogs on disk are `en`, `fr`, `de`, `it`, `es`, `ja`, `zh`, `ko`, `ru` and `pt` (`src/i18n/routing.ts`). Only `en` and `fr` are routed. The other eight stay at key parity with `en` and may reuse the English text until a person who speaks the language reviews them. A new string is not shipped in a routed locale as hard-coded English.

#### AC-57-08 Accessibility

Given a keyboard, a visible focus, and a screen reader
When the player completes US-57-01 without a pointer
Then every new control has an accessible name, focus returns on close, and a status uses a word or an icon as well as colour

### UX flow and states

The current rule is visible: owned first, then the product default, with the exclusions the player set. Applying it to a whole deck is a diff.

- Empty: the screen says what is missing and what to do next.
- Loading: a busy state that does not shift the layout when it ends.
- Error: the catalogue message and a way to retry, without losing the last confirmed edit.

### Data model and API

The deck card stores the Scryfall id it already has, and gains language and finish in I-37's slice. The chooser is a pure function.

### Analytics and telemetry

`printing_rule_applied {changed: count}`. Reserved for I-39. Not emitted before that store exists.

The event is reserved for I-39's store. It is not emitted before that store exists. The row holds counts and enums only: no email, name, username, deck name, card name, list, search text or URL.

### Rollout and feature flags

Signed-in. A guest and a signed-in player who saved no rule both keep today's printings (D-46, 2026-12-27). No flag.

### Dependencies

Hard waits are in the roadmap dependency table. Slice edges, where this file has a delivery-slice table, stay in that table and in `dependency-graph.md`.

### Risks and mitigations

- Shipping the surface before its wait is met: the roadmap sequence forbids the pick.
- A string or a status that only some players can read: the locale and accessibility scenarios above fail the change.

### Kill criteria

None. This initiative is not in the Now band. Stop it if it would reverse a non-goal in the moved record.

### Open questions

The product default, newest edition or newest non-Universes-Beyond printing, is an owner decision. French printings for French players are decided with I-11.

### Sources

- https://scryfall.com/docs/api
- https://archidekt.com/news/3289648
- https://tappedout.net/mtg-forum/tappedout/how-do-i-avoid-alternate-art-when-deckbuilding/
- https://cockatrice.github.io/docs/d7/d64/editing_decks_printings.html
- https://edhmat.com/guides/import-deck-moxfield-archidekt
- https://github.com/dekkerglen/CubeCobra/pull/3118
- https://archidekt.com/features

## Expanded scenarios

These scenarios are added. They do not replace the contract above or the moved record below. Each one is a scope line from that record, written out as a story and as Given/When/Then, including the failure and the edge case.

#### US-57-101

As a player, I want the product to never replace a printing the player picked (slice 1)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-100 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Never replace a printing the player picked (slice 1). Today handlePrintingSelect (src/app/[locale]/builder/[deckId]/page.tsx) passes the picked printing to addCard, and getOwnedPrinting (src/lib/deck/store.ts) swaps in the first owned row with the same name and a different Scryfall ID. A player who owns any other printing of the card gets that one, even when they own the picked printing too.

#### AC-57-101 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-102 Edge

Given the French locale
When the new controls render
Then they come from the French catalogue and are not hard-coded English

#### US-57-102

As a player, I want the product to update the price when a printing is swapped (slice 1)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-103 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Update the price when a printing is swapped (slice 1). Today swapCardPrinting (src/lib/deck/store.ts) sends the new scryfallId, imageUri and artCropUri to PATCH /api/decks/[id]/cards/[cardId] and never the price, so deck totals and the acquisition plan (src/lib/collection/acquisition-plan.ts), which read DeckCard.price, keep the old printing's price.

#### AC-57-104 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-105 Edge

Given a card with no stored price
When the total is shown
Then the missing price is labelled unknown and is not shown as zero

#### US-57-103

As a player, I want the product to choosePrinting with its precedence (explicit pick, source printing, pin, owned copy, rule, fallback), a printingSource on each deck row, and the missing ScryfallCard fields (slice 2)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-106 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then choosePrinting with its precedence (explicit pick, source printing, pin, owned copy, rule, fallback), a printingSource on each deck row, and the missing ScryfallCard fields (slice 2). A card is ranked down, never dropped: when every printing is excluded, the fallback keeps the order and names the card.

#### AC-57-107 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-108 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-57-104

As a player, I want the product to a rule-to-query compiler, a batched server resolver with a cache, so that a 100-card import needs at most 8 search requests, dated Secret Lair and The List code lists, and a weekly set check (slice 3)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-109 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: A rule-to-query compiler, a batched server resolver with a cache, so that a 100-card import needs at most 8 search requests, dated Secret Lair and The List code lists, and a weekly set check (slice 3). Today the name lookups in src/lib/scryfall/client.ts do not filter to paper, so a digital-only printing can be chosen.

#### AC-57-110 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-111 Edge

Given a list where one name does not resolve
When the player confirms
Then the unresolved name is shown first and nothing is written until they accept that list

#### US-57-105

As a player, I want the product to printingPreference, its API, and a settings page that states the rule as a sentence, links its Scryfall query and previews three cards, with the product default (slice 4)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-112 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: PrintingPreference, its API, and a settings page that states the rule as a sentence, links its Scryfall query and previews three cards, with the product default (slice 4).

#### AC-57-113 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-114 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-57-106

As a player, I want the product to every entry point through the resolver, with a test that fails when a store action that creates deck rows bypasses it, and an add summary by source (slice 5)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-115 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Every entry point through the resolver, with a test that fails when a store action that creates deck rows bypasses it, and an add summary by source (slice 5). Today addCard, addDeckCard and applyBulkEdit take an owned printing silently, while setCommander, setPartner, setCompanion and addToMaybeboard do not.

#### AC-57-116 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-117 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-57-107

As a player, I want the product to imports keep the printing their source names, an Archidekt row's Scryfall uid first and a text line's (SET) number next, with a "Use my printing rule for every card" option (slice 6)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-118 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Imports keep the printing their source names, an Archidekt row's Scryfall uid first and a text line's (SET) number next, with a "Use my printing rule for every card" option (slice 6). Today SET_CODE_PATTERN (src/lib/deck/import.ts) strips the set and number, and src/lib/import/url-import.ts reads names only.

#### AC-57-119 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-120 Edge

Given a list where one name does not resolve
When the player confirms
Then the unresolved name is shown first and nothing is written until they accept that list

#### US-57-108

As a player, I want the product to the AI wizard and the copilot get printings from the rule, and their budget checks price that printing (slice 7); fork and package dialogs offer to keep the source's printings or use the rule (slice 8)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-121 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: The AI wizard and the copilot get printings from the rule, and their budget checks price that printing (slice 7); fork and package dialogs offer to keep the source's printings or use the rule (slice 8).

#### AC-57-122 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-123 Edge

Given a card with no stored price
When the total is shown
Then the missing price is labelled unknown and is not shown as zero

#### US-57-109

As a player, I want "Apply my printing rule" to a deck: a diff with explicit, pinned and owned lines unchecked, one transaction, a 409 on a stale deck and one undo entry (slice 9)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-124 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then "Apply my printing rule" to a deck: a diff with explicit, pinned and owned lines unchecked, one transaction, a 409 on a stale deck and one undo entry (slice 9).

#### AC-57-125 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-126 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-57-110

As a player, I want the product to a per-deck override, per-card pins, and a printing selector that shows each printing's collector number and price and marks the rule's pick (slices 10–12)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-127 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: A per-deck override, per-card pins, and a printing selector that shows each printing's collector number and price and marks the rule's pick (slices 10–12).

#### AC-57-128 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-129 Edge

Given a card with no stored price
When the total is shown
Then the missing price is labelled unknown and is not shown as zero

#### US-57-111

As a player, I want the product to later: cheapest in euros after I-32 slice 3, bling with finish after I-37 slice 12, and owned copies not committed to another deck first after I-16 slice 4 (slices 13–15)., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-130 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Later: cheapest in euros after I-32 slice 3, bling with finish after I-37 slice 12, and owned copies not committed to another deck first after I-16 slice 4 (slices 13–15).

#### AC-57-131 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-132 Edge

Given a card with no stored price
When the total is shown
Then the missing price is labelled unknown and is not shown as zero

#### US-57-112

As a player, I want the product to leave out cards printed only in Universes Beyond, not only their printings: the same card-level flag that resolves not:universesbeyond hides such cards from card search, copilot suggestions (I-02), I-18's radar and I-54's commander finder, off by default and with no value judgement shown., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-133 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Leave out cards printed only in Universes Beyond, not only their printings: the same card-level flag that resolves not:universesbeyond hides such cards from card search, copilot suggestions (I-02), I-18's radar and I-54's commander finder, off by default and with no value judgement shown. An explicit Universes Beyond search still finds them, and I-15's sheet can state the choice as a house rule checked against each deck. Cube Cobra merged such a preference on 2026-11-02 (PR #3118); cards that also have a regular printing stay. Demand is mixed: a Draftsim article of August 2025 (search summary) puts Universes Beyond commanders at 20% of EDHREC's top commanders.

#### AC-57-134 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-135 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-57-113

As a player, I want the product to recommend answering D-74 "yes": a language rule option, "prefer French printings when owned or when they exist", resolved through Scryfall's lang: search and cached by I-67., so that a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

#### AC-57-136 Happy path

Given a downloaded deck and no network
When the player uses this behaviour
Then the behaviour holds: Recommend answering D-74 "yes": a language rule option, "prefer French printings when owned or when they exist", resolved through Scryfall's lang: search and cached by I-67. Archidekt "Non-English card version support", 140 points, open (features, seen 2026-11-10). Added 2026-11-11.

#### AC-57-137 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-57-138 Edge

Given the French locale
When the new controls render
Then they come from the French catalogue and are not hard-coded English

### UX states for this feature

The player-visible outcome is: a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

| State            | What the player sees                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty            | A sentence that names what is missing and the next action. No invented row, author, price or score.                                                   |
| Loading          | A busy state that keeps the layout still. The previous confirmed content stays until the new content is ready.                                        |
| Error            | The catalogue message, what was not saved, and a retry. The last confirmed edit is still there.                                                       |
| Partial          | Known rows are shown. Unknown rows are labelled unknown. A short list is not padded to look finished.                                                 |
| Stale            | If this feature shows a date, the date is the one that was stored. A missing date is absent, not guessed.                                             |
| Guest            | A signed-out player sees only what the rollout allows. A control that needs an account explains that, and does not fail with a raw 401.               |
| Signed-in        | Writes go to that account only. Another player's notes, budget and collection are not in the response.                                                |
| English          | New controls use the `en` catalogue.                                                                                                                  |
| French           | New controls use the `fr` catalogue. A French URL does not show a hard-coded English control.                                                         |
| Dormant catalogs | `de`, `it`, `es`, `ja`, `zh`, `ko`, `ru` and `pt` keep every new key and may reuse the English text until a person reviews them. They are not routed. |
| Keyboard         | The primary action and every new control can be reached without a pointer. Focus is visible and returns when a dialog closes.                         |
| Screen reader    | Each new control has an accessible name. A status change is announced in words, not only by colour.                                                   |
| Colour           | A warning and an error differ by text or icon as well as hue, in both themes.                                                                         |
| Success          | The completed action is confirmed in words. A second identical action does not duplicate the write.                                                   |

### Alternate paths

- The player cancels before confirming. Nothing is written.
- The player confirms, the request fails, and they retry. The retry uses the last confirmed state, not a mixture of the failed attempt and the old one.
- The player switches locale in the middle of the flow. The draft they already typed is kept. Chrome strings switch. Card names and oracle text stay the printing's language.
- Two writes overlap. Each field rolls back to its own last confirmed value. One failure does not undo the other field's success.

### Record moved from the roadmap (2026-11-11)

Nothing in the roadmap entry was dropped. The section below is the initiative text as it stood, including scope lists, status notes and the earlier enrichment.

## I-57: Printing Preferences Applied Everywhere

**Spec:** [`specs/i57-printing-preferences-everywhere.md`](i57-printing-preferences-everywhere.md)

**Outcome:** a player sets one printing rule, such as the original printing, the cheapest in their market, no crossover printings and owned copies first, and every card that enters a deck by any path follows it, with the reason recorded. The rule can be applied to a whole deck as a reviewed diff, overridden per deck and pinned per card, and the chosen printing then drives prices, exports, proxies and the acquisition plan.

**Status:** Next
**Priority:** Next. Nothing in it is paid
**Impact / effort:** Medium / small to medium
**Depends on:** nothing for slices 1 to 5 and 9; the owner's choice of product default before slice 4; I-37 slice 16 for printings in text lines; I-32 slice 3 for cheapest in euros; I-37 slice 12 for finish; I-16 slice 4 for uncommitted owned copies first.

A card enters a deck by at least ten paths, and each picks a printing its own way; most ask Scryfall by name and get its newest edition. On 2026-11-10 that edition was a Universes Beyond printing for 87 of the 150 most-played Commander cards, 67 of them from two Star Trek sets released three days later, and Lotus Petal resolved to a Magic Online-only printing with no price (computed from the [Scryfall API](https://scryfall.com/docs/api)). Archidekt offers a preferred printing and an "Optimize printings" preview in which each line can be unchecked ([news](https://archidekt.com/news/3289648)), TappedOut a default-printing dropdown ([forum, 2025-09-14](https://tappedout.net/mtg-forum/tappedout/how-do-i-avoid-alternate-art-when-deckbuilding/)), and Cockatrice a pinned printing per card ([docs](https://cockatrice.github.io/docs/d7/d64/editing_decks_printings.html)). Moxfield, read through search summaries only, has a default query that users report does not apply to imports. EDHMat's import guide says "crossover reprints take over the table" ([2026-09-24](https://edhmat.com/guides/import-deck-moxfield-archidekt)). No product found applies one rule at every entry point, import and AI included, records why each printing was chosen, or puts an owned copy first. The copilot never chooses a printing; the rule does.

### Scope

- [ ] Never replace a printing the player picked (slice 1). Today `handlePrintingSelect` (`src/app/[locale]/builder/[deckId]/page.tsx`) passes the picked printing to `addCard`, and `getOwnedPrinting` (`src/lib/deck/store.ts`) swaps in the first owned row with the same name and a different Scryfall ID. A player who owns any other printing of the card gets that one, even when they own the picked printing too.
- [ ] Update the price when a printing is swapped (slice 1). Today `swapCardPrinting` (`src/lib/deck/store.ts`) sends the new `scryfallId`, `imageUri` and `artCropUri` to `PATCH /api/decks/[id]/cards/[cardId]` and never the price, so deck totals and the acquisition plan (`src/lib/collection/acquisition-plan.ts`), which read `DeckCard.price`, keep the old printing's price.
  - `patchCardSchema` (`src/lib/validation/card.ts`) has no price field, so this slice adds one. The I-59 spec found the wider defect, prices sent by the browser, stored unchecked and never refreshed, recorded under [I-59](i59-prices-over-time-and-alerts.md).
- [ ] `choosePrinting` with its precedence (explicit pick, source printing, pin, owned copy, rule, fallback), a `printingSource` on each deck row, and the missing `ScryfallCard` fields (slice 2). A card is ranked down, never dropped: when every printing is excluded, the fallback keeps the order and names the card.
- [ ] A rule-to-query compiler, a batched server resolver with a cache, so that a 100-card import needs at most 8 search requests, dated Secret Lair and The List code lists, and a weekly set check (slice 3). Today the name lookups in `src/lib/scryfall/client.ts` do not filter to paper, so a digital-only printing can be chosen.
- [ ] `PrintingPreference`, its API, and a settings page that states the rule as a sentence, links its Scryfall query and previews three cards, with the product default (slice 4).
- [ ] Every entry point through the resolver, with a test that fails when a store action that creates deck rows bypasses it, and an add summary by source (slice 5). Today `addCard`, `addDeckCard` and `applyBulkEdit` take an owned printing silently, while `setCommander`, `setPartner`, `setCompanion` and `addToMaybeboard` do not.
  - [I-58](i58-mana-base-builder.md)'s mana base builder joins the entry points: the lands its proposal adds take their printing from the resolver (I-58 slice 9), and the builder never picks a printing.
- [ ] Imports keep the printing their source names, an Archidekt row's Scryfall `uid` first and a text line's `(SET) number` next, with a "Use my printing rule for every card" option (slice 6; the printings are kept since #2232 and #2246, the option exists since 2026-12-27; the rest of this item records why it was open). Today `SET_CODE_PATTERN` (`src/lib/deck/import.ts`) strips the set and number, and `src/lib/import/url-import.ts` reads names only.
- [ ] The AI wizard and the copilot get printings from the rule, and their budget checks price that printing (slice 7); fork and package dialogs offer to keep the source's printings or use the rule (slice 8).
- [ ] "Apply my printing rule" to a deck: a diff with explicit, pinned and owned lines unchecked, one transaction, a 409 on a stale deck and one undo entry (slice 9).
- [ ] A per-deck override, per-card pins, and a printing selector that shows each printing's collector number and price and marks the rule's pick (slices 10–12).
- [ ] Later: cheapest in euros after I-32 slice 3, bling with finish after I-37 slice 12, and owned copies not committed to another deck first after I-16 slice 4 (slices 13–15).
- [ ] Leave out cards printed only in Universes Beyond, not only their printings: the same card-level flag that resolves `not:universesbeyond` hides such cards from card search, copilot suggestions ([I-02](i02-checkable-ai-copilot.md)), I-18's radar and I-54's commander finder, off by default and with no value judgement shown. An explicit Universes Beyond search still finds them, and [I-15](i15-rule-zero-sheets-and-pod-profiles.md)'s sheet can state the choice as a house rule checked against each deck. Cube Cobra merged such a preference on 2026-11-02 ([PR #3118](https://github.com/dekkerglen/CubeCobra/pull/3118)); cards that also have a regular printing stay. Demand is mixed: a Draftsim article of August 2025 (search summary) puts Universes Beyond commanders at 20% of EDHREC's top commanders.
- [ ] Recommend answering [D-74](../owner-decisions.md#french-language) "yes": a language rule option, "prefer French printings when owned or when they exist", resolved through Scryfall's `lang:` search and cached by I-67. Archidekt "Non-English card version support", 140 points, open ([features](https://archidekt.com/features), seen 2026-11-10). Added 2026-11-11.
- [ ] Added 2026-11-20 (nineteenth pass), for D-74: the language rule states its reach per language. A printing exists in French for 96% of the 32,642 Commander-legal paper cards, in Portuguese for 77% and in Korean for 39% (computed from Scryfall's API, 2026-11-20; the full table is on [I-25](i25-a-third-locale.md)). The resolver names the cards with none, the way I-25 slice 3 discloses a fallback; a Portuguese or Korean rule would fall back far more often, which matters if I-25 picks one of them. Cardmarket's sellers' inventory filters now let buyers choose "expansions, rarities, and languages" ([What's new](https://www.cardmarket.com/en/Insight/Articles/whats-new-at-cardmarket-9-2026), read 2026-11-20).
- [ ] Added 2026-11-21 (twentieth pass), for requirement 1.4, an open question rather than work: a "bling" figure on the deck, the share of its copies, command zone included, whose stored printing is an atypical treatment (borderless, showcase, extended art or full art, read from Scryfall's `border_color`, `frame_effects` and `full_art`). Whether basic lands count, and whether foil and etched count once [I-37](i37-editor-depth.md) slice 12 records finish, stay open. It would sit beside the bling order, read no price and never grade the deck. Evidence: an "N% blinged out" figure on the deck, shown in Moxfield's announcement video of 2026-11-20 ([Bluesky](https://bsky.app/profile/moxfield.com), [YouTube](https://www.youtube.com/watch?v=7c1O84R6n3o), read 2026-11-21).
- [ ] Added 2026-11-21 (twentieth pass), evidence for slice 9: the same video shows every printing of a deck updated at once to the newest, the oldest or the cheapest. Slice 9's preview, unchecking, one transaction and one undo are unchanged.

### Engineering enablers

- The precedence table, the tie-breaks, the all-excluded fallback and the rejection of digital-only printings are solitary tests, and the same rule, data and price date give the same printing.
- Recorded Scryfall responses of 2026-11-10 for Sol Ring, Command Tower, Dark Ritual, The One Ring and Lotus Petal fix the expected printing under each rule.
- Applying the rule changes only the checked lines and only their printing fields, in one transaction.
- Every keyword the query compiler emits appears in a stored copy of Scryfall's syntax page.

**Paid-tier angle:** none. Archidekt, TappedOut and Moxfield offer printing defaults free, and printing data is card data, which the strategic boundaries keep free.

### Enrichment (2026-11-11)

**User story.** As a player who picked a printing, I want that printing to stay, so that a later import does not swap it for a different edition and a stale price.

**Acceptance.**

- Choosing a printing keeps it, including when the player owns another printing of the same card.
- A printing change updates the stored price.
- The rule that chooses a printing is the same at search, import, the wizard and a suggestion.

**UX.** The current rule is visible: owned first, then the product default, with the exclusions the player set. Applying it to a whole deck is a diff.

**Data and API.** The deck card stores the Scryfall id it already has, and gains language and finish in I-37's slice. The chooser is a pure function.

**i18n and access.** English and French chrome through the message catalogues. Card text stays the printing's language. New controls have an accessible name and a keyboard path, and a status is not colour alone.

**Telemetry.** `printing_rule_applied {changed: count}`. Reserved for I-39. Not emitted before that store exists.

**Rollout.** Signed-in. A guest and a signed-in player who saved no rule both keep today's printings (D-46, 2026-12-27). No flag.

**Open questions.** The product default, newest edition or newest non-Universes-Beyond printing, is an owner decision. French printings for French players are decided with I-11.

### Definition of done

With "no Universes Beyond", importing Sol Ring never yields a Universes Beyond printing, and each deck row says why its printing was chosen; a printing the player picks stays picked; a swap updates the price; and applying the rule to a deck changes its total exactly as the preview showed.

---
