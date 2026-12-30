# I-56: Wishlists Friends Can Buy From

> **Initiative:** I-56, proposed for the [roadmap](../roadmap.md) · **Status:** Proposed · **Priority:** Next for slices 0 to 4 (one wanted list, filled from the acquisition plan, shared by link, with reservations hidden from the owner); Later for the rest · **Written 2026-11-10**
> **Research:** one dated note on MTG collection tools, gift registries and player threads. It is not committed, so every external fact links its own source in [Sources](#sources). Legal points are research, not legal advice; each goes to the lawyer list in [I-30 requirement 7.2](i30-business-model-and-paid-tier.md#7-the-legal-gate).
> **Owns:** the player's one wanted list and its items, filling it from the plan, by hand, from precons and from sealed products, the gift audiences and gift page, reservations and the surprise rule, received gifts, the owner's gift-window notice, and the giver's store view. **Does not own:** ownership, printings and the acquisition plan ([I-06](i06-collection-and-purchase-planning.md)); prices, markets, seller adapters, affiliate rules and the price watch ([I-32](i32-seller-handoff-and-affiliate-carts.md)); have lists, trade audiences, matching and proposals ([I-44](i44-trade-lists-within-the-pod.md)); spare copies and keep marks ([I-45](i45-selling-spare-cards.md)); loans and households ([I-51](i51-cards-lent-and-borrowed.md)); the player's printing rule ([I-57](i57-printing-preferences-everywhere.md)); the precon catalogue ([I-17](i17-precon-path-and-tiered-upgrades.md)); reporting, blocking, export, deletion and the defaults for minors ([I-38](i38-trust-safety-and-user-rights.md)); plans and billing ([I-30](i30-business-model-and-paid-tier.md)).
> **Changes one neighbour:** I-44's want lists become the wanted list defined here (requirement 1.4). I-44 keeps everything else.

## Overview

Players already keep a list of cards they want: the cards their decks still miss, plus a few they would love to own. Around a birthday or the holidays, a partner, a parent or a friend asks what to buy. The person asking often does not play. They do not know which version of a card the player wants, or what the player already owns. Two relatives can also buy the same card.

This initiative gives each player **one wanted list**. It fills from I-06's acquisition plan, net of owned copies, and by hand. Each item says how much it matters, which printing or "any printing", the finish, the language and the minimum condition. Precons and other sealed products can be on it too.

The player can share the list for gifts. A friend opens a link, picks an item and marks "I'm buying this". Other givers see it as taken, so two people do not buy the same card. The owner never sees what was reserved. The giver can take a printable list to a local store, or send the reserved cards to a seller's cart through I-32, with I-32's affiliate labels.

The same list feeds I-44's trade matching, so a player never keeps two want lists that drift apart.

Four boundaries hold throughout:

- **No money and no addresses.** The product never takes payment, pools money, stores a shipping address or ships anything. It stays below the marketplace line that [I-33](i33-marketplace-ladder.md) records.
- **No typed text between people.** Items come from card data, so I-38's "no private messages" default and I-44's rule [2.5](i44-trade-lists-within-the-pod.md#2-lists) hold.
- **No identity on the page by default.** A gift page shows no name, avatar, age, birthday or location. A minor's list exposes nothing about them.
- **No engagement loops.** No view counts, top givers or spending totals. Givers' spending is never recorded.

## What the market does

Read on 2026-11-10 unless dated otherwise. Evidence strength: **strong** means the vendor's own help page or documentation, read directly; **medium** means a store listing, marketing page or public issue tracker; **weak** means player threads, or a search engine's summary of a page that refused automated reads.

**MTG tools**

| Product                                  | Where wishes come from                                                                                                             | Sharing                                                                                           | Printing, condition, language                                                           | Buying                                                         | Evidence |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------- |
| **TappedOut** [1]                        | Trade binder and "aquireboard"; "need" syntax in a deck ("1x Demonic Tutor _Need: 2_")                                             | Not described                                                                                     | Not described                                                                           | "Click the checkout button then pick TCGPlayer or CardKingdom" | Strong   |
| **Deckbox** [2]                          | A Wishlist created at sign-up; paste import; missing deck cards "quickly add them to your wishlist"                                | Trade list "just a link away"; automatic trade matches                                            | Not described on the pages read                                                         | Not described                                                  | Medium   |
| **Moxfield** [3]                         | "Add to Wish List" for a whole deck; it skips cards that match the collection exactly, which a user reported as a bug (2025-05-08) | A shared wish list shows an image in embeds; "The Wish List is a modified deck list" (2025-05-21) | Not found                                                                               | Not found                                                      | Medium   |
| **Dragon Shield** 8.2.1 (2026-11-05) [4] | Wish and trade lists                                                                                                               | "View your friends' collection, decks, wish and trade list"; "Share your own lists"               | Not described                                                                           | Not described                                                  | Medium   |
| **Grimoria** v2.3.49 [5]                 | Want lists                                                                                                                         | On the public profile and in shared trade deals                                                   | "Priority and condition preferences per card"                                           | Not described                                                  | Strong   |
| **Cardmarket** [6]                       | Wants lists: up to 100 per game, 150 entries each                                                                                  | No native sharing found                                                                           | Expansion, languages, min. condition, foil, signed, altered, buy price; one email alarm | Shopping Wizard on its own marketplace                         | Strong   |
| **TCGplayer** app 5.5.0 [7]              | Lists of scanned cards                                                                                                             | Shared with friends; saving needs sign-in                                                         | Not described                                                                           | Its marketplace                                                | Weak     |
| **ManaBox** 4.3.0 [8]                    | "Binders and lists"                                                                                                                | Deck links "opened in any browser"; a single card with "a link to the marketplace of your choice" | Not described                                                                           | Marketplace link per card                                      | Medium   |
| **Archidekt** [9]                        | No wishlist found on its FAQ                                                                                                       | —                                                                                                 | —                                                                                       | —                                                              | Weak     |

**Gift registries**

| Product                              | Hidden from the owner                                                                                                                                                            | Who can reserve, and undo                                                                                                      | Children                                                                     | Evidence                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ---------------------------- |
| **Amazon** Wish Lists [10]           | "You won't see which items have been bought unless you try to buy one someone already purchased"; its help page warns a signed-out view "may reveal a surprise" (search summary) | Buying is the reservation; purchased items leave the list; the owner may add a shipping address                                | Not read                                                                     | Strong; help page weak (503) |
| **Giftster** 6.2.7 (2026-11-06) [11] | "The person who made the list never sees what's been claimed"                                                                                                                    | Group members; lists shared by link or QR code                                                                                 | "Create and manage lists for children"; the app is rated 17+                 | Medium (help pages refused)  |
| **Elfster** [12]                     | "The Wishlist owner won't be notified or see that the wish has been marked as purchased"                                                                                         | Signed-in givers; a count for multiple quantities; "Undo Mark as Purchased"                                                    | A parent managing a child's account "cannot mark items as purchased" from it | Strong                       |
| **Wishpicks** [13]                   | Hidden by default; the list "looks the same whether or not anything's reserved"                                                                                                  | By default anyone with the link, without an account; "Only signed-in people" is an option; lasts until cancelled; one per wish | Not read                                                                     | Strong                       |

Six findings:

1. **Every MTG collection tool read keeps a wishlist, and none read lets a friend mark an item as being bought.** TappedOut, Deckbox, Moxfield, Dragon Shield, Grimoria and Cardmarket have one; Dragon Shield, Grimoria and Moxfield show it to others [1]–[6]. Strong for existence, medium for sharing.
2. **Wishes come from decks one deck at a time.** TappedOut's need syntax, Deckbox's missing cards and Moxfield's whole-deck add all start from one deck [1][2][3]. None read nets several decks against owned printings, which I-06's plan already does. Players disagree on owned copies: one Moxfield issue asks to add only cards not in the collection, to export to Cardmarket (2024-04-22); another reports the exact-match skip as a bug (2025-05-08) [3]. Medium.
3. **Gift registries agree on the surprise rule.** All four hide reservations from the owner [10]–[13]. Elfster and Wishpicks let a giver undo [12][13]. Wishpicks lets guests reserve without an account by default [13]. Amazon's own warning, known here only from a search summary, shows the rule is a courtesy, not a lock [10]. Strong for Elfster and Wishpicks; medium for Giftster; weak for Amazon's warning.
4. **Children's lists are run by a parent.** Giftster and Elfster both have them, and Elfster stops a parent from marking purchases from the child's account [11][12]. Medium.
5. **Givers who do not play do not know what to buy.** A wife asks what to get a husband who "plays commander" (r/EDH, 27 points); one reply (15 points) asks whether she knows his playgroup, who "could recommend single card upgrades" [14]. A mother of a 16-year-old (r/magicTCG, 96 points) is told "Ask him what format he plays" (49 points) [15]. A father's partner looks for a gift under 50 USD for his son, who turns 14 (24 points) [16]. Under another thread: "If you can figure out a single they want, that is the best gift you can get a magic player" [17]. Two of the threads concern teenagers. Weak: anecdotes, scores as archived.
6. **Wrong printings and duplicates are an inference, not an observed complaint.** The search found no thread where a relative bought the wrong printing or a duplicate; the archive's comment search timed out. A player who buys himself "this beautiful foil" printing each birthday shows that the exact printing can matter [18]. The registries' reservation design exists to stop duplicates [10]–[13]. Weak.

**Prices.** Scryfall forbids paywalling its data, asks that card data stay reachable "anonymously or with free accounts", and calls its prices "daily estimates" with "Absolutely no guarantee" [19].

## Current state in this codebase

Verified on `dev` at `72fbfc1` on 2026-11-10.

- **A wishlist exists in name only.** `prisma/schema.prisma` declares `CardFavorite`, `FavoriteList` and `CardInFavoriteList` under the comment "Card favorites & wishlists"; migration `20260402140815_add_deckcard_power_toughness` creates them. `GET /api/favorites` returns `[]`. `POST /api/favorites` checks no session and answers 201 for data it discards ("Persistence is intentionally deferred for the MVP favorites route"); `DELETE /api/favorites/[scryfallId]` does the same. `src/lib/favorites/favorites.ts` is imported only by its test, and `src/components/card/FavoriteButton.tsx` is rendered nowhere outside its own test. [`api-route-inventory.md`](../../engineering/api-route-inventory.md) lists both routes as stubs. This is I-44's open question 6.
- **No want, gift, reservation, precon or sealed-product concept** appears in `src/` or the schema.
- **The plan is printing-level and private.** `src/app/api/collection/acquisition-plan/route.ts` requires a session, reads all the caller's decks or one `deckId`, and sums owned `CollectionCard` quantities per Scryfall ID. `buildAcquisitionPlan` (`src/lib/collection/acquisition-plan.ts`) counts commander, partner and main-zone printings and skips basic lands. The route does not read `AcquisitionIntent` (`proxy_now`, `buy_later`).
- **Collection rows** hold `scryfallId`, `foil`, `condition` (NM to DMG), `quantity` and `price`, unique per printing, finish and user. They have no language and no Oracle identity.
- **Share links exist for decks.** `POST /api/decks/[id]/share` draws 9 random bytes as base64url. `src/app/[locale]/share/[token]/page.tsx` sets `index: false`. `src/app/robots.ts` disallows `/share/`, but English is served without a prefix and French under `/fr/` (`localePrefix: "as-needed"` in `src/i18n/routing.ts`), so `/fr/share/` relies on its `noindex` tag alone.
- **Public profiles show real names.** `GET /api/users/[username]` selects `name`, `username` and `image`, and `/u/[username]` titles the page with `name` before `username`. Google is a configured sign-in provider, so a display name stored at sign-in can be public today.
- **No age field.** `User` has no age declaration or birth date. No pod or friend model exists; `UserFollow` is a directed edge. `Permissions-Policy` disables geolocation (`src/lib/security-headers.ts`).
- **No QR code library** and no notification delivery exist.

## Functional requirements

### 1. One wanted list

1.1 Each player has exactly one wanted list. It is private until the player grants an audience. It has no item cap ([I-30 1.2](i30-business-model-and-paid-tier.md#1-the-free-and-paid-line)).
1.2 A **card item** holds a card, a quantity, a strictness (any printing, this set, or exact printing, as in I-44 2.2), a finish (any, nonfoil, foil, etched), a language (any, or one), a minimum condition (any, NM, LP, MP, HP), a priority (most wanted, would like, nice to have) and the owner's order. A **sealed item** holds a precon or a sealed product, a quantity and a priority.
1.3 Each item has two independent switches: **open to gifts** (default on) and **open to trades** (default off). The gift page reads the first. I-44's matching reads the second.
1.4 **One list, two uses.** I-44's want lists become this list. I-44 keeps have lists, audiences, matching, proposals and the balance view; its want side reads the items open to trades. The integrator amends I-44 requirements 2.1 to 2.3, its data model, slice 1 (have lists only) and slice 2 (its want half becomes slice 2 here). Two want lists would drift: a card received as a gift would stay wanted for trade. TappedOut, Deckbox and Moxfield each keep one wishlist [1][2][3].
1.5 No field another person can read accepts typed text. Items come from card data, the I-17 catalogue or the sealed reference file (2.6). The source deck of an item stays visible to its owner only.
1.6 The list pastes in and exports in the existing deck text format.
1.7 **"Any printing" honours the owner's exclusions.** Once [I-57](i57-printing-preferences-everywhere.md) slice 4 stores a printing rule, an any-printing item excludes what the rule excludes (Universes Beyond, Secret Lair, The List, promos), and the gift page says so in words: "any version except Universes Beyond crossovers". Its image is the printing the rule would pick. This closes the likeliest wrong-printing gift: a crossover version of a card bought for a player who avoids them.

### 2. Filling the list

2.1 **From the acquisition plan**, for all decks or chosen decks, net of owned copies as I-06 computes them. A preview lists each line with its quantity, contributing decks, owned copies and the deck's intent (`proxy_now`, `buy_later`) where one exists. Every line can be unticked; nothing is added until the player confirms.
2.2 A plan line keeps the deck's printing and starts as "exact printing"; the player may loosen it. Refresh happens only on request, with a preview of changes, and never overwrites an item the player edited.
2.3 Copies borrowed under I-51 do not count as owned ([I-51 3.4](i51-cards-lent-and-borrowed.md#3-borrowed-copies)); the preview marks such lines "borrowed until …".
2.4 **By hand**, from card search and card views, with the printing selector that lists owned editions first (#978).
2.5 **Precons** from the I-17 catalogue: name, set, release date and commander.
2.6 **Other sealed products** from a dated reference file built from MTGJSON's sealed-product data (MIT licence): name, category, set and release date [20]. The file is refreshed by a reviewed pull request. Its purchase links are not used.

### 3. Sharing for gifts

3.1 The owner grants one gift audience at a time. Revoking takes effect on the next read.

| Audience | Who sees the gift page                             | Needs                                            |
| -------- | -------------------------------------------------- | ------------------------------------------------ |
| Private  | The owner only (default)                           | —                                                |
| Link     | Anyone holding the URL                             | —                                                |
| Friends  | Signed-in mutual follows, from the owner's profile | I-44's mutual-follow helper                      |
| Profile  | Anyone, from `/u/[username]`                       | The owner's "18 or older" declaration (I-44 7.2) |

3.2 The page lists items open to gifts, by the owner's priority, then the owner's order. A viewer may filter by type and by a price band in their market. The page is never ordered by price, popularity or commission.
3.3 Each card item reads in plain words, in English and French: the exact printing's image with set name, collector number and finish, or "any version of this card"; "English only" or "any language"; the minimum condition in words; the copies still open.
3.4 **No identity by default.** The page shows no name, avatar, email, deck, collection, city, age or occasion. Its heading reads "A Commander player's wishlist". The owner may show the username only if the owner has the adult declaration.
3.5 **Link.** An unguessable token, as for decks; the owner can rotate or disable it, and reservations survive a rotation. The page is `noindex`, and `src/app/robots.ts` disallows its path under both `/` and `/fr/`. A QR code encodes the same URL.
3.6 **Prices** follow I-32 [group 2](i32-seller-handoff-and-affiliate-carts.md#2-market-and-prices): estimate label, source, date, stale label and the viewer's market, never converted. USD only until I-32 slice 3. Sealed items show no price, because the price source in use prices cards only. The owner may hide prices from the gift page.

### 4. Reservations and the surprise

4.1 A viewer of the gift page may reserve open copies of an item: "I'm buying this". If two viewers take the last copy at once, one succeeds and the other sees "Someone just took this", as on Wishpicks [13].
4.2 On the Link audience, reserving needs no account unless the owner requires sign-in, a choice Wishpicks offers [13]. Friends and Profile audiences need sign-in.
4.3 A signed-out reserver receives a private manage link once, also kept in the browser. The server stores only its hash. A reservation stores no name, email or IP address.
4.4 The reserver can mark it **bought**, **release** it or **renew** it. Other viewers see "Reserved", with no name; the reserver sees "Reserved by you".
4.5 Expiry is computed on read, with no scheduled job. An active reservation lapses 30 days after it was made, or 7 days after the owner's gift date if one is set (proposed). A bought reservation does not lapse; it ends when the owner marks the item received or removes it. Elfster and Wishpicks let a giver undo; Wishpicks keeps a reservation until someone cancels it [12][13].
4.6 **The owner never sees reservation state** while signed in: not on the wishlist, the gift page, the plan, a cart, the export or any API. The owner's responses are identical whether or not anything is reserved. On the gift page, reservation marks appear only after a viewer confirms "I'm shopping for this person".
4.7 The share screen tells the owner that the surprise is a courtesy, not a lock: opening the link signed out may spoil it. Amazon warns its owners of the same [10].
4.8 When the owner removes an item or marks it received, its reservations become **void** or **fulfilled**. The reserver's manage link then says "No longer on the list" or "They have this now". The owner is told nothing.
4.9 **Blind reset.** For a leaked link, the owner can clear every reservation without seeing any. Givers then see "Reservations were reset on …".
4.10 No notification tells the owner about reservations. No notification to givers is on by default ([I-38 9.1](i38-trust-safety-and-user-rights.md#9-minors)).
4.11 A signed-out browser holds at most 10 active reservations per list, and reservation requests are rate limited (proposed).

### 5. Received gifts and the owner's own buying

5.1 **Received.** The owner marks an item received and may add the copies to the collection with printing, finish and condition. Language is not stored until collection rows carry one. The item's quantity drops, or the item leaves.
5.2 A received card gets I-45's keep mark ([I-45 1.3](i45-selling-spare-cards.md#1-spare-copies)) by default, so I-45 never proposes it for sale. The owner can remove the mark. One player wrote: "My most cherished cards are ones bought for me by friends" [17].
5.3 Adding a matching card to the collection anywhere else offers "Remove from wishlist" in the same dialog. The owner's wishlist flags items the collection already covers: "You may already have this". It counts the exact printing first, and other printings once I-32 slice 5 adds Oracle identity.
5.4 **Gift window.** The owner may set a gift date. Givers never see it. Until that date, the plan, the shopping list and I-32's handoff show one notice for **all** items open to gifts: "On your shared wishlist until …: friends may be buying these", with a switch to leave them out of the cart. The notice and the switch are the same whether or not anything is reserved.
5.5 The plan marks each line that is on the wishlist and whether it is open to gifts, never its reservations.

### 6. Buying: store view and seller handoff

6.1 **Take this to a store.** A giver can open a printable, phone-sized list of their own reservations: name, set name and code, collector number, finish, language, minimum condition and image. It carries no affiliate link. The top reply to a wife's gift question pointed her to the local game store [14].
6.2 **Seller handoff.** A giver can send their reservations, or one item, to a seller through I-32's adapters, with I-32's "kept / pick again / unmapped" summary ([I-32 3.5](i32-seller-handoff-and-affiliate-carts.md#3-the-cart-handoff)). Cardmarket's paste format keeps no condition or language, so those are picked again on Cardmarket.
6.3 I-32's [disclosure rules](i32-seller-handoff-and-affiliate-carts.md#1-disclosure-and-ordering) apply unchanged: a visible label, the disclosure page, no ordering by commission, an opt-out, and placement labels only (`surface:wishlist`), never a list, owner or giver ID. A signed-out giver's opt-out is a page switch kept in the browser.
6.4 A list whose owner has no adult declaration carries no MagicAIBuilder affiliate code (proposed; lawyer question 1).
6.5 Precons and sealed products hand off as "copy the product name, open the seller", because I-32's adapters map cards only.
6.6 Handoffs are counted under [I-32 7.1](i32-seller-handoff-and-affiliate-carts.md#7-measurement-for-the-i-33-gates) with surface `wishlist`.

### 7. Privacy, minors and safety

7.1 The list, its filling, the Link and Friends audiences and reservations are open to every account. The Profile audience and the username need the adult declaration. I-38's defaults for minors apply ([9.1](i38-trust-safety-and-user-rights.md#9-minors)).
7.2 No field stores a birth date, an age, an occasion type, an address or a location. The product never asks for a shipping address; Amazon offers one [10], and here the giver hands over or ships the gift themselves.
7.3 Search engines never index a gift page, and `/api/v1` never returns wishlists or reservations.
7.4 The gift page has a report action (I-38's generic report, target `wishlist`). A blocked account cannot open the owner's page through Friends or Profile, and cannot reserve. A link is not tied to an account, so rotation is the remedy.
7.5 The owner's items and settings are in the [I-38 export](i38-trust-safety-and-user-rights.md#7-full-data-export). A giver's export lists their reservations by card and date, without the owner's identity. Deleting the owner deletes items and reservations. Deleting a giver removes the link to their account; the reservation runs to its expiry.
7.6 No view counts, "people looked at your list", streaks, badges, top givers or totals. "Bought" stores no price.

### 8. Free and paid

8.1 **Free on every plan:** the list, every way of filling it, all audiences, reservations, prices, the store view and the handoff. The TappedOut and Deckbox pages read name no charge for the wishlist, and Giftster calls itself "free" [1][2][11]. Scryfall forbids paywalling prices [19], and I-30 never charges for the player's own data.
8.2 **One candidate for I-30:** wanted items in I-32's [price watch](i32-seller-handoff-and-affiliate-carts.md#6-splitting-and-the-price-watch), a daily or weekly digest when a wanted printing drops. It moved to [I-59](i59-prices-over-time-and-alerts.md) slice 11 with the price watch (formerly I-32 slice 12); I-30 and I-32's question Q3 decide it. Demand evidence is weak: one r/EDH thread asked for "Wishlist price alerts?" (2023-02-21, 2 points) [21].
8.3 **Why free competitors lack gift reservations** (inference): their wishlist is a deck-like list with one state; Moxfield's issue tracker calls it "a modified deck list" [3]. A reservation hidden from the owner needs a second person and a second state. That gap is a reason to choose the product, not to charge for it.
8.4 **Affiliate income is small.** A relative buying for a player may be a new buyer, and Mana Pool pays "5% of the first sale when you refer someone" [22]. Computed example, not a forecast: a 40 USD gift order earns 2 USD. No volume estimate exists, so I-30 plans no revenue on this initiative.

## Data model / API

```
WantedItem        id, userId, kind (card | precon | sealed), cardName?, scryfallId?, strictness (anyPrinting | set | exact), setCode?,
                  finish (any | nonfoil | foil | etched), language?, minCondition (any | NM | LP | MP | HP), quantity,
                  priority (high | normal | low), position, preconId?, sealedUuid?, source (manual | plan | precon | sealed),
                  sourceDeckId? (owner only), forGifts, forTrade, createdAt, updatedAt
WishlistSettings  userId @id, giftAudience (private | link | friends | profile), shareToken? @unique, showUsername, showPrices,
                  reserveNeedsSignIn, giftDate?, updatedAt
GiftReservation   id, wantedItemId (Cascade), quantity, reserverUserId? (SetNull), manageKeyHash?, state (active | bought | released |
                  void | fulfilled), createdAt, renewedAt?, closedAt?          -- "expired" is computed on read (4.5)
```

`WantedItem` replaces I-44's want-side `TradeListEntry` rows (1.4); an Oracle identity column follows [I-37](i37-editor-depth.md) slice 12. A schema test fails when one of these models gains a free-text column that another person can read. A response-shape test fails when an owner response contains a reservation field.

Routes: `GET|POST /api/wishlist/items`; `PATCH|DELETE /api/wishlist/items/[id]`; `POST /api/wishlist/fill` (`preview` or `apply`); `PUT /api/wishlist/settings` (audience, rotate, disable, reset reservations); `GET /api/wishlist-share/[token]` (public, allowlisted fields); `POST /api/wishlist-share/[token]/reservations`; `PATCH /api/wishlist-reservations/[id]` (bought, release, renew; session or manage key); `POST /api/wishlist/items/[id]/received`. Pages: `/wishlist` (owner) and `/wishlist/[token]` with its `/fr/` twin.

## Non-goals

- Payment, money pooling, group gifts, gift cards, a shipping address, delivery tracking or any sale through the product (I-33).
- Messages or notes between owner and givers, including a "message with your reservation" as Wishpicks suggests [13].
- Telling the owner who reserved what, or how many items are reserved.
- A birthday, an age or an occasion shown on any page.
- Gift suggestions written by the language model, or "people like you wished for" recommendations.
- Lists of what is most wished across players. Aggregate data belongs to [I-34](i34-commander-data-reports.md), with its own method.
- Several named wishlists. One wanted list with filters and two switches covers trades and gifts (1.3).
- Accessories, sleeves and other non-Magic products, which givers often buy [14] but which no card data describes.
- Store stock or availability. I-32 hands off; it does not list stock.
- Added 2026-11-20 (nineteenth pass): building a whole deck for someone and handing it to their account is [I-108](i108-decks-built-for-someone-else-the-brief-and-the-handover.md)'s. This initiative keeps gifts of cards, precons and sealed products from a wanted list.

## Testing strategy

- **Surprise (property and sociable):** for random lists and reservation sets, every owner response (wishlist, gift page with the owner's session, plan, shopping list, handoff, export) is byte-identical with and without reservations. The gift-window notice (5.4) is identical too.
- **Reservations (solitary):** state transitions; quantity never above open copies; concurrent last copy (two transactions, one wins); expiry at day 30 and at gift date plus 7 at their boundaries; a bought reservation never lapses; void and fulfilled on removal and receipt; blind reset.
- **Anonymous keys (sociable):** the plain manage key never reaches the database or logs; a wrong key returns 404; the per-browser limit holds at 10.
- **Fill (sociable, PostgreSQL):** filling from the plan equals the plan's quantities to acquire; unticked lines are absent; a refresh never overwrites a hand-edited item; borrowed lines carry the flag.
- **Public payload (sociable):** an allowlist test on the gift page payload (no name, image, email, deck, collection or settings); `noindex` present; robots rules for `/wishlist/` and `/fr/wishlist/`; a rotated token returns 404; the username appears only with the switch and the adult declaration.
- **Audiences (sociable):** Friends needs a mutual follow; a blocked account gets 403; Profile needs the declaration; `/api/v1` returns no wishlist data.
- **Affiliate (sociable):** with I-32 slice 6 live, gift-page links carry the label and `surface:wishlist` only; a list without the adult declaration carries no code; the opt-out switch removes codes.
- **Plain language (snapshot):** each strictness, finish, language and condition renders a fixed sentence in English and French.
- **I-44 contract:** I-44's matching reads only items open to trades; turning the switch off removes an item from matches on the next read.

## Delivery slices

| #   | Slice                                                                                                                                                                                                                                              | Depends on                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 0   | Retire the favorites stubs: both routes, `src/lib/favorites`, `FavoriteButton`, and the three models, with a migration that refuses to drop a non-empty table Done (#1433), except the refusal: its migration drops the tables whatever they hold. | —                                                          |
| 1   | One wanted list: `WantedItem`, owner page, add by hand with the printing selector, all item fields, the two switches, paste and export. Done but for sealed items, which are slices 11 and 12 (see As built)                                       | —                                                          |
| 2   | Fill from the acquisition plan: preview with owned copies and intents; refresh on request. Done but for borrowed flags, which wait for I-51 (see As built)                                                                                         | 1                                                          |
| 3   | Gift link: settings, token, allowlisted page, plain-language items, `noindex` and robots rules for both locales, rotate and disable, dated USD prices. Done but for the filter by type and price band (see As built)                               | 1                                                          |
| 4   | Reservations: anonymous and signed in, manage key, quantities, states, expiry on read, spoiler gate, owner-blind responses, blind reset, limits. Done but for "fulfilled", which waits for slice 5 (see As built)                                  | 3                                                          |
| 5   | Received gifts and collection matches: receive into the collection, "you may already have this", the prompt in the collection add dialog                                                                                                           | 4                                                          |
| 6   | Gift-window notice in the plan and shopping list; in I-32's handoff once it exists                                                                                                                                                                 | 3                                                          |
| 7   | "Take this to a store" view and QR code                                                                                                                                                                                                            | 4                                                          |
| 8   | Seller handoff of a giver's reservations; affiliate codes only after I-32 slice 6, never on lists without the adult declaration                                                                                                                    | 4; I-32 slice 1                                            |
| 9   | I-44's want side reads items open to trades                                                                                                                                                                                                        | 1; I-44 slice 1 (have lists only, after the 1.4 amendment) |
| 10  | Friends audience                                                                                                                                                                                                                                   | 4; I-44 slice 6 (one mutual-follow helper, built once)     |
| 11  | Precons on the wishlist                                                                                                                                                                                                                            | 1; I-17 slice 1                                            |
| 12  | Sealed reference file and sealed items                                                                                                                                                                                                             | 1                                                          |
| 13  | Profile audience and username display                                                                                                                                                                                                              | 4; the adult declaration (I-44 slice 12)                   |
| 14  | Report target, blocking on gift audiences, export entries                                                                                                                                                                                          | 4; I-38 slices 4, 8 and 12                                 |
| 15  | Keep mark on received gifts                                                                                                                                                                                                                        | 5; I-45 slice 1                                            |
| 16  | Market prices on the gift page                                                                                                                                                                                                                     | 3; I-32 slice 3                                            |
| 17  | Any-printing items follow the owner's printing-rule exclusions, in words and image (1.7)                                                                                                                                                           | 3; I-57 slice 4                                            |
| 18  | Wanted items in the price watch                                                                                                                                                                                                                    | Moved to I-59 slice 11                                     |

Slices 0 to 4 need no I-38 work and no lawyer answer: they show card data to the owner and to link holders, store no personal data about givers and no typed text, and depend on nothing outside this spec. Slice 0 also closes I-44's open question 6. The I-44 amendment in 1.4 must be merged before either I-44 slice 1 or slice 9 here starts, or the two initiatives will build two want tables.

### As built (slice 1, first part, 2026-12-28)

A signed-in player has one private wanted list of cards, at `/collection/wanted` (`/fr/collection/wanted` in French), opened from the collection page. `/wishlist` in the data model above became `/collection/wanted`, where a player looks for it; `/wishlist/[token]` stays free for slice 3. The code is `src/lib/collection/wanted/`, `src/app/api/wishlist/items/` and `src/components/collection/wanted/`.

**Not built:** sealed items (1.2, 2.5, 2.6), which are slices 11 and 12. Pasting a list and exporting it as text (1.6) came with the second part, below. Filling from the plan, sharing, the gift page and reservations are slices 2 and later. The table has no `kind`, `preconId` or `sealedUuid` column: each comes with the slice that writes it, as `source` came with slice 2.

**Nobody else reads it.** There is no public route, link or audience. Every query names the owner, and another player's item answers as one that never existed (404). The two switches are stored (gifts on, trades off at first), and the form says that nobody can see the list, so nobody can give or trade from it yet.

- **Fields and defaults.** One copy (1 to 99), any printing, any finish, any language, any condition, "would like it", open to gifts, not open to trades. The item keeps the printing pictured, with its Oracle identity, so a set or an exact printing is read from it. "I want it" in the printing selector asks for one copy of that exact printing.
- **The same card twice.** Two items are the same wish when they ask for the same card, the same printings, finish, language and minimum condition. Adding a wish the list holds changes nothing, not even its copies, and says so. With any of those different, it is an item of its own: "any Sol Ring" and "this Sol Ring" live side by side. An edit that would make two items the same wish is refused with a sentence, and the form keeps what was chosen. Copies, priority and the two switches do not make another wish. The database holds the rule, so two tabs cannot break it.
- **No cap, bounded reads.** The list has no maximum (1.1). It is read 50 items at a time, by place and not by page number, so a removal between two reads skips nothing. A request writes one item. Adding or changing a printing is limited to 60 requests a minute per player, other edits to 120.
- **Order.** A new item goes first. "Up" and "Down" move an item by one place, by keyboard, mouse and touch. A move names the item to go after; when either is missing or another player's, nothing moves. The last card shown cannot go below cards not loaded yet.
- **Two tabs.** An edit sends only what changed. Two edits to different fields are both kept; to the same field, the last one is.
- **Remove and undo.** A removal is immediate. "Undo" adds the same wish again, in its place, until the player removes another card or leaves the page.
- **Prices** are Scryfall's, in dollars, for the printing pictured in the finish asked for, with their date. A card without one says so. No total is shown.
- **A printing Scryfall does not know, or that is on no paper,** is refused. Scryfall not answering is a different refusal, and one already on the list stays there under the name kept with it.
- **Before the migration** (`20261228110000_add_wanted_item`, additive) is applied, the page and "I want it" say that wanted lists are not open yet (503), the account export has an empty section, and no other page reads the table.
- **Account.** The export has a `wantedItems` section, and deleting the account deletes the list.
- **Out of date above.** The favorites routes and tables described in "Current state in this codebase" left with #1433.

### As built (slice 1, second part, 2026-12-28)

"Paste a list" and "Copy or download" on `/collection/wanted` (1.6). The text is read by the deck import's own line reader (`readDecklistLine`) and written by the deck export's own line writer (`listedCardLine`): there is no second format. The numbered scenarios below are held by `wanted-text.roundtrip.test.ts`, `wanted-paste.test.ts`, `wanted-text-handlers.test.ts` and `WantedTextButtons.test.tsx`.

- **Where a paste is read.** In the browser: the text itself is never sent to our server. The cards are found through the deck import's lookup, 75 a request. The server is sent printings, copies and finishes, reads each printing again from Scryfall's answer, and weighs or adds them (`POST /api/wishlist/paste`, `preview` or `apply`).
- **200 lines at a time,** stated above the button. Headings, comments, blank lines and tags do not count and are ignored. A preview, an addition and an export are each limited to 12 requests a minute per player.
- **What a line asks for.** A set and a number ask for that exact printing; a name alone, or with a set and no number, asks for any printing. `*F*` and `*E*` are kept. A printing that does not exist, or that is another card's, leaves the line out: it is never widened to "any printing" without a word. A name printed in the player's language is read; one that several cards share is left out.
- **All or nothing.** One transaction, under the lock that keeps the order, adds every wish the list does not hold, on top and in the pasted order. When one printing left the catalogue since the preview, or Scryfall does not answer, nothing is added. After an answer that got lost, the page says that it cannot tell, and adding again adds nothing twice.
- **After an addition,** the page reads the list again from its top: cards loaded with "Show more cards" fold back, and a waiting "Undo" leaves.
- **What the text cannot say** is written under the export's buttons: language, condition, priority, gifts and trades, "any printing from a set" and "not foil". Such items come out as any printing or any finish, so two wishes that differ only by one of these become one when pasted back, with their copies added up.

### Scenarios (slice 1, second part: paste and text export, 1.6)

Given in all of them: a signed-in player on `/collection/wanted`, unless the scenario says otherwise.

1. **Nothing is written before the player confirms.** Given a pasted list, when the player asks to check it, then the page shows the cards it would add, and the wanted list has not changed until "Add" is pressed.
2. **A line says how exact the wish is.** Given `2 Sol Ring (CMM) 396 *F*` and `1 Lightning Bolt`, when the list is checked, then the first asks for two copies of that exact printing in foil, and the second for one copy of any printing in any finish. Everything else takes the defaults of an item added by hand.
3. **No line is dropped in silence.** Given a line that names no card, one that names a printing that does not exist or is another card's, one that asks for 0 copies, one without a card name and one whose card is on no paper, when the list is checked, then each is shown with its line number, its text and its reason, and the other lines can still be added.
4. **A wish already held does not change.** Given "any Sol Ring" on the list with two copies, when a paste asks for five of any Sol Ring, then the preview says it is on the list already, and after the confirmation it still asks for two.
5. **The same wish twice in one paste is one item.** Given `2 Sol Ring` and `3 Sol Ring`, then one item asks for five copies. Given lines that add up to more than 99, then the item asks for 99 and the preview says that it was cut.
6. **The pasted order is kept, on top.** Given a list that holds A, when B then C are pasted, then the list reads B, C, A.
7. **All of it or none of it.** Given Scryfall gives no answer, or one printing left the catalogue since the preview, or the database fails, when the player confirms, then nothing is written and the page says so. Pressing "Add" again after an answer that got lost adds nothing twice.
8. **A paste has a limit, which the page states.** Given more than 200 lines of cards, when the list is checked, then nothing is asked of Scryfall and the page says how many lines there are and how many it takes at once.
9. **The pasted text survives a failure.** Given Scryfall down, a session that ended, too many requests, or a list that is not open yet, when a check or an addition is refused, then a sentence says which, and the text is still in its field.
10. **The export holds the whole list.** Given 60 items, of which the page shows 50, when the player opens the text, then it holds 60 lines, in the player's order, to copy or to download.
11. **Out and back in.** Given a list with exact printings, foil and etched wishes and two-faced cards, when its text is pasted into an empty list, then the same cards, copies, exact printings, finishes and order come back.
12. **What the text cannot say is said beside it.** The language, the condition, how much a card is wanted, gifts and trades, "any printing from this set" and "not foil" are named next to the buttons.
13. **Nobody else's list.** Given two players, when one pastes or exports, then the other's list is neither read nor written. Without a session, both answer 401.

### As built (slice 2, 2026-12-29)

"Fill from my decks" on `/collection/wanted` (2.1, 2.2). The missing copies are the acquisition plan's own: its page and this one call the same read (`prisma-acquisition-plan.ts`). The code is `src/lib/collection/wanted/fill/`, `src/app/api/wishlist/fill/` and `src/components/collection/wanted/fill/`. The numbered scenarios below are held by `wanted-fill.test.ts`, `wanted-fill-handlers.test.ts`, `wanted-list.test.ts` and `FillFromDecks.test.tsx`.

**Not built:** borrowed copies (2.3). Loans (I-51) store nothing yet, so no copy can be known as borrowed. An item does not keep which deck asked for it (`sourceDeckId`): several may, and the preview reads them from the plan.

- **Where an item came from.** A new column `source`, `manual` by default or `plan` (migration `20261229000000_add_wanted_item_source`, additive). Any edit of an item's fields or printing makes it `manual`; moving it does not, and undoing a removal gives back the source it had. The account export carries it. Until the migration is applied the whole wanted list answers "not open yet" (503), and the export still gives its cards.
- **Copies.** Those to buy now plus those marked "buy later", up to 99, with a sentence when it was cut. Copies marked "proxy now" are left out. A card whose missing copies are all proxied is shown with them, unticked.
- **One printing, one line.** The same set and number held in two languages is one wish, with the copies added up. A printing that is on no paper is named and left out.
- **On the list already.** An item of the player's that a deck's printing would satisfy (any printing, its set, or that very one) stands for the card, whatever its finish or language, so an item the player loosened is not added a second time. It keeps its copies, and the preview says when the decks need more.
- **Refresh.** The same action again. With every deck, an item still marked `plan` gets the plan's copies, or is offered for removal when no deck misses it. When its copies are now all proxied the removal is offered unticked: the player decides. With chosen decks nothing goes down and nothing leaves.
- **What is confirmed is what was seen.** A line sent back names an item or a printing and the copies shown. The server reads the plan again and compares. When one line no longer holds, it writes nothing and answers with the new preview, in which the ticks the player changed are kept. A change to a line left unticked does not matter.
- **All or nothing.** One transaction under the lock that keeps the order. A list that changes under the write is weighed again; the same confirmation sent twice changes nothing the second time. When Scryfall gives no answer for a printing it has to name, nothing is shown or written.
- **200 lines at a time,** changes to the list first, and the page says how many are left. Lines the player leaves unticked still take room among the 200. Previews and confirmations share 12 requests a minute per player.

### Scenarios (slice 2: filling from the acquisition plan, 2.1 and 2.2)

Given in all of them: a signed-in player on `/collection/wanted`, unless the scenario says otherwise.

1. **Nothing is written before the player confirms.** Given decks that miss two cards, when the player checks all their decks, or some, then each card is a line with a box, and the list has not changed. When they untick one and save, then only the other is added, on top.
2. **A line says why it is there.** Given two decks that need Sol Ring and one copy owned, when the decks are checked, then the line shows the card, its printing, the copies, both decks, the owned copy and any "proxy now" or "buy later" chosen in a deck.
3. **Proxied copies are not wanted copies.** Given two copies to buy now, one marked "buy later" and one marked "proxy now", then the line asks for three. Given a card whose missing copies are all proxied, then its line is shown, unticked, with those copies.
4. **A new item asks for the deck's printing.** Given a line that is saved, then the item asks for exactly that printing and takes the defaults of an item added by hand. Given 120 missing copies, then it asks for 99 and the preview says that it was cut.
5. **An edited item is the player's.** Given an item that came from the plan, when the player changes any of its fields, then it is theirs. Moving it up or down does not make it theirs. When they remove it and press "Undo", then it comes back from where it came.
6. **A refresh follows the plan for its own items only.** Given items from the plan, when a deck now needs more copies of one and none of another, then the preview offers the new number and the removal, each with its box. Given an item of the player's, or one they edited, then it is never changed or removed, and the preview says that it is on the list already.
7. **Chosen decks never take away.** Given an item from the plan with three copies, when only a deck that needs one is checked, then nothing is offered for it. When that deck needs five, then the raise to five is offered.
8. **What is written is what was seen, all of it or none.** Given a preview, when a deck, the collection or the list changes a ticked line before the player saves, then nothing is written, a sentence says so and the new preview is shown. Given the answer got lost, when the player saves again, then nothing changes twice.
9. **It has a limit, and it is private.** Given more than 200 lines, then 200 are shown with the number left, and doing it again gives the rest. Given another player's deck, then it answers as one that never existed. Without a session the answer is 401, over the limit 429, and before the migration "not open yet".
10. **Nothing to do is said, with what to do.** Given no deck, then the dialog says so and leads to the decks. Given nothing missing, or everything on the list already, then a sentence says which.

### As built (slice 3, 2026-12-29)

"Share for gifts" on `/collection/wanted` turns a link on, copies it, replaces it and turns it off (3.1, 3.5). The link opens `/wishlist/[token]` (`/fr/wishlist/[token]` in French), without an account. The code is `src/lib/collection/wanted/gifts/`, `src/app/api/wishlist/settings/`, `src/app/[locale]/wishlist/[token]/` and `src/components/collection/wanted/gifts/`. The numbered scenarios below are held by `gift-page.test.ts`, `gift-page-visit.test.ts`, `gift-settings-handlers.test.ts`, `GiftLink.test.tsx`, `GiftPageView.test.tsx`, the page's own `page.test.tsx` and `e2e/wanted-gift-link.spec.ts`.

**Not built:** the filter by type and price band (3.2): the page holds single cards only, 50 at a time, and a band would need the price of every card of the list. The Friends and Profile audiences, the username, the QR code, reservations and the gift date have no column yet; each comes with its slice. The page says that it does not know what was already bought, and asks its readers to talk to each other.

- **What differs from the data model above.** `WishlistSettings` has an `id` of its own beside the unique `userId`: a report of the page is filed under it, and the reporter reads it in their own export, so the owner's account id there would say whose list it is. The page reads its data itself: there is no `GET /api/wishlist-share/[token]`. The table comes with migration `20261229130000_add_wishlist_settings`, additive.
- **The link.** The token is drawn, checked and turned into an address by the code of the shared decks (`src/lib/share-link.ts`). Turning the link on twice keeps its address. A replacement names the token it replaces, so a request sent twice does not replace the new one as well. After the link was turned off, the next one is new.
- **Nothing is cached:** each visit reads the settings, so a link replaced or turned off opens nothing from the next read. A page already open in somebody's browser stays there.
- **What a stranger can read** is written field by field (`Gift` and `GiftPage` in `gift-page.ts`), and a test compares the whole answer: a field added there fails it. The source, the switches, the ids, the order number and the dates of an item stay on the server.
- **One answer for every link that opens nothing:** unknown, replaced, turned off, malformed, or read while the table is missing or the database fails. It is the site's not-found page, with the status 404. The page's title and link preview are the same for every link, whether it opens something or not.
- **Prices.** For one copy of the version pictured, in the finish wanted: Scryfall's, in US dollars, called an estimate, with the date it was read. A price is read again after 24 hours at most, so the date is the only sign of its age: no "stale" label. A missing price is said to be unknown, never zero, and no total is shown. When the owner hides the prices, they are not sent at all.
- **Private from robots and tools.** `noindex, nofollow, noarchive` in the page's metadata, `/wishlist/` in `robots.txt` at the root and under each locale, nothing in the sitemap. Problem reports and monitoring receive `/wishlist/[token]`, never the token. The site's `Referrer-Policy` gives other sites its origin only.
- **Limits.** 60 visits a minute for one address, counted before the link is looked at, then a page that asks to wait. 30 reads or changes of the settings a minute for one player.
- **Report (7.4).** The page has the site's report button, target `wishlist`. The queue names the owner to the moderators and links the page while it is on. They can close the reports but not hide the page: it holds no words of its owner's. `Report.targetType` is free text, so no stored report was touched.
- **Export and deletion (7.5).** The export says whether the link is on and whether prices show, never the token. Deleting the account deletes the row.

### Scenarios (slice 3: the gift link, 3.1 to 3.6)

Given in all of them: a signed-in player with a wanted list, unless the scenario says otherwise.

1. **Nothing is shared until the player says so.** Given a player who never shared, when they open "Share for gifts", then it says that the list is private and what a link would show. When they turn it on, then the address is there to copy, and turning it on again gives the same one. Given a browser that refuses the copy, then a sentence says so and the address can be copied by hand.
2. **A link taken back opens nothing.** Given a link that is on, when the player replaces it, then a step says first that the old one stops working for everybody; after it, the old address answers as one that never existed and the new one opens the list. When they turn it off, the same goes for the new one, and the next link is another. An unknown, replaced, turned off or malformed address gives the same page.
3. **A buyer who does not play knows what to ask for.** Given an exact foil in English, near mint, two copies, when somebody opens the link, then they read the card's name, its image, its set and number, and sentences for the finish, the language, the condition and the copies, in English or in French. Given a wish that any version satisfies, then the page says so, and which one is pictured. Nothing says whose list it is.
4. **The most wanted first, and only what is open to gifts.** Given cards of each priority, one of them closed to gifts, then the page lists the others, the most wanted first, then in the owner's order. Given more than 50, then it goes on over several pages in the same order; a page number past the end gives the last, and one that is no number the first. Given none, then a sentence says so.
5. **Prices are estimates, or are not there.** Given a priced card, then its price is called an estimate, in US dollars, with its date. Given no price in the finish wanted, then it is said to be unknown. Given an owner who hides prices, then the page holds none.
6. **A card Scryfall does not describe stays.** Given Scryfall gives no answer for a version, then the card is shown with its name, its set's code and its number, without an image or a price.
7. **It has limits, and each player their own link.** Given two players, when one changes their link, then the other's does not change. Without a session the settings answer 401; over a limit, 429, and the page asks to wait in the same words for every address.
8. **Before the migration the site works.** Given no table for the settings, then the wanted list opens as before, "Share for gifts" says that gift links are not open yet, and a gift address answers as one that does not exist.
9. **The page can be reported.** Given a reader with an account, when they report the page, then the report names neither the token nor the owner to them, and a moderator finds the page and its owner in the queue.

### As built (slice 4, 2026-12-29)

On the gift page, a visitor who says "I'm shopping for this person" sees what is already being bought and reserves copies with "I'm buying this" (4.1 to 4.4). `/wishlist/manage` (`/fr/wishlist/manage` in French) shows a giver everything they reserved. The owner clears the reservations from "Share for gifts" (4.9). The code is `src/lib/collection/wanted/gifts/reservations/`, `src/app/api/wishlist-reservations/`, `src/app/api/wishlist-share/[token]/reservations/` and `src/components/collection/wanted/gifts/reservations/`. The numbered scenarios below are held by `reservation.test.ts`, `gift-reservations.test.ts`, `held-lists.test.ts`, the store's contract suite, `reservation-handlers.test.ts`, `owner-blind.test.ts`, `GiftShopping.test.tsx`, `ManageReservations.test.tsx`, `KeepLink.test.tsx`, `GiftLink.test.tsx` and `e2e/gift-reservations.spec.ts`.

**The owner's decision (D-44, 2026-12-29):** anyone with the link may reserve without an account, a reservation lasts 30 days, the list's owner never sees what is reserved, and can clear everything without being told whether there was anything.

**Not built:** "fulfilled" (4.8), because nothing lets an owner say that a card was received before slice 5; the sign-in switch (4.2); the gift date and the 7 days after it (4.5); the store view and the seller handoff (6.1, 6.2). Blocking an account (7.4) does not reach a link, which is tied to no account.

- **What differs from the data model above.** `GiftReservation` belongs to the list (`listId`, deleted with it) and points to the item (`wantedItemId`, set to null when the owner removes it), so that its giver still reads which card it was. It keeps the card's name, the hash of the link it was made under and the list's round. Its state is `active`, `bought` or `released`; "lapsed", "void" and "reset" are worked out on read, and there is no `closedAt`. `WishlistSettings` gains `reservationRound` and `reservationsResetAt`. Migration `20261229180000_add_gift_reservations` only adds and must be applied before the code. Before it, the page says that reservations are not open yet.
- **The last copy.** A reservation is made while the list's row is locked, as the site's other counted writes are: two givers take turns, and the second reads "Someone just took this". The contract suite runs five givers after one copy, in memory and on PostgreSQL.
- **What a card says to others.** That somebody is buying it, or how many copies are free. Never who, nor whether it is bought already.
- **Without an account.** The browser draws a key of 256 random bits and sends it in a header. The server keeps only its SHA-256 hash. The private link is shown once, after the first reservation: the key stands after its `#`, which browsers do not send, so it is in no server log. Sentry's events and problem reports lose it too. A request sent again after a lost answer finds the same reservation. A reservation made while signed in belongs to the account, on every browser, and has no key.
- **How one ends.** 30 days after it was made or last kept longer, it no longer holds copies. One marked bought does not lapse. One whose card was removed or closed to gifts is void; opening the card to gifts again revives it, but putting a removed card back makes another item. A giver can always give one up. One that no longer counts cannot be renewed or marked bought: it is reserved again, if copies are free.
- **The link.** Replacing it keeps the reservations. A giver who has only the old link reads on their own page that the wishlist has a new address, which is not given: the owner may have replaced it to keep somebody out. Turning the link off closes the page and erases nothing; the givers' page says that the wishlist is closed.
- **The blind clearing** is one write to the owner's own settings: the round goes up by one and the date is kept. It reads no reservation, so nothing in it can tell whether there were any. Givers read "Reservations were reset on …".
- **The owner, signed in, is told nothing (4.6).** The gift page's HTML is the same for everybody and holds no mark. The browser asks for the marks after the visitor's answer, and a signed-in owner is refused (403) before any reservation is read. A property test (`owner-blind.test.ts`) plays random givers and compares every answer to the owner with those of a list nobody reserved from: list, settings, fill, text export, gift page, reservation routes, deletion of a reserved card, clearing and errors, with status and headers. A second test fails when a file outside the reservations' own names them. The account archive is compared too.
- **Side channels looked at.** Status codes and bodies; counts and order; `updatedAt` of the owner's rows, which no giver's write touches; cache headers (`no-store` everywhere); rate limits, counted for each caller and never for a list; notifications, of which there are none; locks. **One stays:** while a giver's reservation is being written, for some milliseconds, a change the owner sends at the same moment may wait for it. It says at most that something happened on the page then.
- **A courtesy, not a lock (4.7).** An owner who signs out, or uses another browser or account, can say that they are shopping and see the marks. The page warns them in plain words before the button. The owner's dialog says only that nothing is told while they are signed in.
- **Limits (4.11).** 10 active reservations for one giver on one list; those marked bought do not count. For one address or account: 60 readings a minute (the marks, and one's own), 30 reservations in 15 minutes, 60 changes in 15 minutes.
- **What the limit for a browser cannot stop.** A private window, another browser or cleared storage draws a new key, and so does a script. Somebody with the link can therefore reserve the whole list, slowed only by the limit for an address, which another network escapes. Nothing asks for an account, by the owner's decision. The remedy is to replace the link, then clear the reservations.
- **What a giver can lose.** A browser that keeps nothing says so when it shows the private link. Without the link and without the browser, a reservation cannot be changed any more; it lapses by itself, unless it was marked bought. Then only the owner's clearing, or the removal of the card, frees it.
- **Export and deletion (7.5).** A giver's archive has `giftReservations`: card, copies, state and dates, not whose list. An owner's archive never says that others reserved. Deleting the owner deletes the reservations on their list. Deleting a giver removes the account from theirs, which run to their end.
- **Reading the page costs little more:** the question and its button. The rest loads when the visitor presses it.

### Scenarios (slice 4: reservations, 4.1 to 4.11 and 7.5)

Given in all of them: a list whose gift link is on, and a visitor without an account, unless the scenario says otherwise.

1. **Nothing is told before the visitor says that they are shopping.** Given a reserved card, when somebody opens the page, then no mark shows and the page asks. It warns the list's owner, in plain words, that it can only ask. Once the visitor has answered, the tab remembers it.
2. **A card is reserved once.** Given one copy left and two givers, when both take it at once, then one has it and the other reads "Someone just took this". Given two copies wanted and one taken, then the page says that one is free, and no more than one can be taken.
3. **A giver changes their mind.** Given their own reservation, when they mark it bought, then it does not lapse; they can take that back, keep it 30 days longer, or give it up, and then the copies are free for others.
4. **It ends by itself.** Given 30 days without a word, then the copies are free and the giver reads that the time is over. Given a card that was removed or closed to gifts, then its giver reads that it is no longer on the wishlist, and the owner is told nothing.
5. **The private link.** Given a first reservation without an account, then a private link is shown once, and it opens what was reserved on any browser. Given a giver who is signed in, then no link is shown and their account finds everything. An unknown reservation and somebody else's answer alike.
6. **The owner is blind.** Given an owner who is signed in, then every answer they get is the same with and without reservations, also when they remove a reserved card, and on their own gift page.
7. **The owner clears.** Given a link that reached the wrong people, when the owner clears the reservations, then a step says first what it does, and the answer never says whether there were any. Givers read "Reservations were reset on" and the date, and may reserve again.
8. **The link changes.** Given a replaced link, then the reservations still count and their givers read that the wishlist has a new address. Given a link turned off, then the page is a 404 and the givers' page says that the wishlist is closed.
9. **It has limits.** Given 10 active reservations on one list, then an eleventh is refused with what to do about it. Over a limit of requests, the answer is 429 and the page asks to wait.
10. **Before the migration the site works.** Given no table for the reservations, then the gift page opens as before and says that reservations are not open yet.
11. **Nobody is named.** No answer, page, export or report says who reserved. The database holds no name, email or IP address of a giver.

## Open questions

1. **Lawyer questions** (research, not legal advice), to add to [I-30 7.2](i30-business-model-and-paid-tier.md#7-the-legal-gate):
   - Is an affiliate-coded seller link on a gift page whose owner may be a minor, opened by adult relatives, advertising aimed at minors? Is requirement 6.4's blanket rule needed, or too strict?
   - Does I-32's per-link label (its Q1) suffice on a page read by people who have no account and never accepted our terms?
   - Is a link-only gift page that shows card names and no identity personal data of the owner under GDPR, and does showing the username change that?
2. **One list, or several?** This spec gives each player one wanted list and asks I-44 to drop its separate want lists (1.4). Cardmarket allows 100 wants lists per game [6]. The owner confirms the amendment before slice 9.
3. **Anonymous reservations.** Relatives rarely have accounts, so the Link audience lets them reserve without one (4.2), as Wishpicks does by default [13]. A stranger holding a leaked link could then reserve everything. The blind reset, the per-browser limit and the owner's sign-in switch are the proposed answer. Is that enough, or should sign-in be the default? **Answered on 2026-12-29 (D-44):** no account is needed. The sign-in switch is not built.
4. **Expiry periods.** 30 days, or 7 days after the gift date, are proposals. Wishpicks sets no expiry at all [13]; baby and wedding registries were reported to hold for days, but only through search summaries, so they are not cited here. **Answered on 2026-12-29 (D-44):** 30 days. The gift date is not built.
5. **Is a sealed reference file worth keeping up?** Gift Bundles dominate r/mtgfinance's "gift" threads [23], which suggests sealed gifts are common. The file needs a person to refresh it with each release. Precons through I-17 may be enough.
6. **Should the owner be able to hide prices from givers by default?** Some owners may not want relatives to see what a card costs; others want givers to pick within a budget.

## Sources

Read on 2026-11-10 unless dated otherwise. Reddit refuses automated reads, so threads were read through the [Arctic Shift archive API](https://arctic-shift.photon-reddit.com/); scores are as archived. App Store data comes from Apple's iTunes lookup API. "Search summary" means the page refused automated fetching and the fact comes from a search engine's summary of it.

1. TappedOut, help desk, "Ownership" (© 2026). <https://tappedout.net/help-desk/ownership>
2. Deckbox, "Getting started" <https://deckbox.org/help/start>; home page <https://deckbox.org>
3. Moxfield public issue tracker: #58, "(tiny) Feature proposal: add cards to Wish list only if they are NOT in your collection", 2024-04-22 <https://github.com/moxfield/moxfield-public/issues/58>; #90, "Add to Wish List Fails to Add Cards in User's Collection", 2025-05-08 <https://github.com/moxfield/moxfield-public/issues/90>; #112, "Wish List's Deck Image is Hidden", 2025-05-21 <https://github.com/moxfield/moxfield-public/issues/112>
4. MTG Scanner - Dragon Shield, App Store listing, version 8.2.1 of 2026-11-05, rated 9+. <https://apps.apple.com/us/app/id1460657155>
5. Grimoria, help, "Want lists", footer version v2.3.49 (2026110901). <https://grimoria.app/help/trading/want-lists>
6. Cardmarket help, "Add Cards to Wants List" <https://help.cardmarket.com/en/add-cards-to-wants>; "Wants List" <https://help.cardmarket.com/en/wants-list> (both © 2026, undated)
7. TCGplayer, App Store listing, version 5.5.0 of 2026-11-04 <https://apps.apple.com/us/app/id1247645833>; help, "Saving and Sharing Lists" (HTTP 403; search summary) <https://help.tcgplayer.com/hc/en-us/articles/115009506287-Saving-and-Sharing-Lists>
8. ManaBox MTG, App Store listing, version 4.3.0 of 2026-11-03, rated 12+. <https://apps.apple.com/us/app/id1460407674>
9. Archidekt, FAQ. <https://archidekt.com/faq>
10. Amazon, "How to create and share Amazon Wish Lists", published 2023-07-10, updated 2025-07-12 <https://www.aboutamazon.com/news/retail/amazon-wish-list>; help page on surprise settings (HTTP 503; search summary) <https://www.amazon.com/gp/help/customer/display.html?nodeId=G9PJNRV76JRAXDJZ>
11. Giftster: The Family Wish List, App Store listing, version 6.2.7 of 2026-11-06, rated 17+, 20,153 ratings <https://apps.apple.com/us/app/id478126039>; help, "Will the list owner see if I mark an item reserved or purchased?" (HTTP 403) <https://help.giftster.com/article/72-will-list-maker-see-reserved-purchased>
12. Elfster help, "How do I mark that I bought an item on another Elfster wishlist" <https://help.elfster.com/en/articles/11517983-how-do-i-mark-that-i-bought-an-item-on-another-elfster-wishlist>; "How do I manage an Elfster Family Manager account's wishlists" <https://help.elfster.com/en/articles/11518334-how-do-i-manage-an-elfster-family-manager-account-s-wishlists>
13. Wishpicks docs, "Can I hide reserved gifts from myself?" <https://docs.wishpicks.com/en/articles/16189884-can-i-hide-reserved-gifts-from-myself>; "How does gift reservation work?" <https://docs.wishpicks.com/en/articles/16189859-how-does-gift-reservation-work>
14. "MAGIC THE GATHERING CHRISTMAS GIFT HELP!", r/EDH, 2025-12-18, 27 points, 56 comments; replies at 49 and 15 points. <https://www.reddit.com/r/EDH/comments/1ppz3mm/>
15. "Magic the gathering gift", r/magicTCG, 2026-09-03, 96 points, 48 comments; reply "Ask him what format he plays", 49 points. <https://www.reddit.com/r/magicTCG/comments/1w5vd9u/>
16. "Gift for MTG player", r/magicTCG, 2026-08-19, 24 points, 28 comments. <https://www.reddit.com/r/magicTCG/comments/1vsvbnw/>
17. "Getting a gift for my friend, would someone who's played for a while enjoy getting this?", r/magicTCG, 2025-12-29, 132 points, 52 comments; the quoted reply has 7 points. <https://www.reddit.com/r/magicTCG/comments/1py8c2l/>
18. "Help me choose a birthday gift (for myself)", r/EDH, 2026-11-01, 3 points. <https://www.reddit.com/r/EDH/comments/1xl298v/>
19. Scryfall, API documentation: use guidelines and the price notice. <https://scryfall.com/docs/api>
20. MTGJSON, "Sealed Product" data model <https://mtgjson.com/data-models/sealed-product/>; licence (MIT) <https://mtgjson.com/license/>
21. "Wishlist price alerts?", r/EDH, 2023-02-21, 2 points, 12 comments. <https://www.reddit.com/r/EDH/comments/1181l57/>
22. Mana Pool, "Affiliates" (undated). <https://manapool.com/affiliates>
23. For example "FYI - Looks like the Gift Bundles are going to have one less booster in them", r/mtgfinance, 2026-10-10, 132 points. <https://www.reddit.com/r/mtgfinance/comments/1x21xoj/>

## Feature contract (Full, 2026-11-11)

The roadmap entry is a link. This section is the player contract. The engineering slices above, if this file already had them, stay the build plan.

### Summary and problem

a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

### Goals

- A player fills the wanted list from the acquisition plan and shares it by link; two relatives open it, one reserves a card and the other sees it taken; the owner's pages look the same whether or not anything is reserved; and the gift page shows no name, age or location and is never indexed.

### Non-goals

- Do not reverse a non-goal already named in the moved record or in the roadmap's strategic boundaries.
- Do not invent a usage count, a win rate, or a score the moved record does not already cite from a named source.

### Personas

See the roadmap persona table. This initiative serves the rows that list its id.

### User stories

#### US-56-01

As a player with a birthday coming, I want one list of cards I want, so that a friend can reserve a gift without me seeing which one.

#### US-56-02

As a signed-out player, I want the guest rule in the rollout to be true, so that I am not shown a control that fails when I have no account.

#### US-56-03

As a player using a keyboard or a screen reader, I want the primary action to have a name and a visible focus, so that colour is not the only signal.

### Acceptance criteria

#### AC-56-01 Happy path

Given a signed-in player and the English locale
When the wanted list can be filled from the acquisition plan.
Then that outcome holds, and the French locale shows the French catalogue string for every new control

#### AC-56-02 Happy path

Given a signed-in player and the English locale
When a reservation is hidden from the owner.
Then that outcome holds, and the French locale shows the French catalogue string for every new control

#### AC-56-03 Happy path

Given a signed-in player and the English locale
When the favorites routes that answer success and store nothing are gone.
Then that outcome holds, and the French locale shows the French catalogue string for every new control

#### AC-56-04 Error and failure

Given the action cannot finish
When the player retries or leaves the screen
Then the last confirmed state is unchanged, and the message is a catalogue string rather than a stack trace or a raw status code

#### AC-56-05 Edge cases

Given an empty deck, a missing price, or a field the record says may be absent
When the screen renders
Then the empty state says what is missing, and it does not show a zero in place of an unknown value

#### AC-56-06 Guest and signed-in

Given the rollout in this contract
When a guest and a signed-in player open the same surface
Then the rollout holds: The owner is signed-in. The friend may reserve without an account if that option is on, with the limits the spec names. Default is the spec's recommendation until the owner confirms it.

#### AC-56-07 Locales

Given the ten catalogs
When this feature adds a user-facing string
Then The ten catalogs on disk are `en`, `fr`, `de`, `it`, `es`, `ja`, `zh`, `ko`, `ru` and `pt` (`src/i18n/routing.ts`). Only `en` and `fr` are routed. The other eight stay at key parity with `en` and may reuse the English text until a person who speaks the language reviews them. A new string is not shipped in a routed locale as hard-coded English.

#### AC-56-08 Accessibility

Given a keyboard, a visible focus, and a screen reader
When the player completes US-56-01 without a pointer
Then every new control has an accessible name, focus returns on close, and a status uses a word or an icon as well as colour

### UX flow and states

The owner sees the list and the count reserved, not the names of who reserved what. The friend opens a link.

- Empty: the screen says what is missing and what to do next.
- Loading: a busy state that does not shift the layout when it ends.
- Error: the catalogue message and a way to retry, without losing the last confirmed edit.

### Data model and API

One want table, private. The gift link is a token. Prices on it are labelled estimates. No address is stored.

### Analytics and telemetry

`wishlist_reserved {signed_in: yes or no}`. Reserved for I-39. Not emitted before that store exists.

The event is reserved for I-39's store. It is not emitted before that store exists. The row holds counts and enums only: no email, name, username, deck name, card name, list, search text or URL.

### Rollout and feature flags

The owner is signed-in. The friend may reserve without an account if that option is on, with the limits the spec names. Default is the spec's recommendation until the owner confirms it.

### Dependencies

Hard waits are in the roadmap dependency table. Slice edges, where this file has a delivery-slice table, stay in that table and in `dependency-graph.md`.

### Risks and mitigations

- Shipping the surface before its wait is met: the roadmap sequence forbids the pick.
- A string or a status that only some players can read: the locale and accessibility scenarios above fail the change.

### Kill criteria

None. This initiative is not in the Now band. Stop it if it would reverse a non-goal in the moved record.

### Open questions

Whether one wanted list replaces I-44's want lists is the amendment the owner must confirm before either slice that writes the table.

### Sources

- https://www.reddit.com/r/magicTCG/comments/1w5vd9u/
- https://help.elfster.com/en/articles/11517983-how-do-i-mark-that-i-bought-an-item-on-another-elfster-wishlist
- https://docs.wishpicks.com/en/articles/16189859-how-does-gift-reservation-work

## Expanded scenarios

These scenarios are added. They do not replace the contract above or the moved record below. Each one is a scope line from that record, written out as a story and as Given/When/Then, including the failure and the edge case.

#### US-56-101

As a player, I want the product to retire the favorites stubs: both routes, src/lib/favorites, FavoriteButton and the three models, with a migration that refuses to drop a non-empty table (slice 0)., so that a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

#### AC-56-100 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Retire the favorites stubs: both routes, src/lib/favorites, FavoriteButton and the three models, with a migration that refuses to drop a non-empty table (slice 0). Today POST /api/favorites (src/app/api/favorites/route.ts) checks no session and answers 201 for data it discards, DELETE /api/favorites/[scryfallId] answers 200 the same way, and GET returns []. This answers I-44's open question 6.

#### AC-56-101 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-56-102 Edge

Given the account or the cache this behaviour changes
When the player signs out or the deletion finishes
Then the next request does not still show the private data

#### US-56-102

As a player, I want the product to one wanted list: WantedItem, an owner page, items added by hand with the printing selector, every item field, the "open to gifts" and "open to trades" switches, paste and export (slice 1)., so that a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

#### AC-56-103 Happy path

Given a signed-in operator
When the player uses this behaviour
Then the behaviour holds: One wanted list: WantedItem, an owner page, items added by hand with the printing selector, every item field, the "open to gifts" and "open to trades" switches, paste and export (slice 1).

#### AC-56-104 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-56-105 Edge

Given a list where one name does not resolve
When the player confirms
Then the unresolved name is shown first and nothing is written until they accept that list

#### US-56-103

As a player, I want the product to fill from the acquisition plan, with a preview of owned copies, intents and borrowed flags, and a refresh on request that never overwrites an item the player edited (slice 2)., so that a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

#### AC-56-106 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Fill from the acquisition plan, with a preview of owned copies, intents and borrowed flags, and a refresh on request that never overwrites an item the player edited (slice 2).

#### AC-56-107 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-56-108 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-56-104

As a player, I want the product to a gift link: an unguessable token, an allowlisted page with plain-language items and dated USD prices, noindex, robots rules under both / and /fr/, and rotate and disable (slice 3)., so that a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

#### AC-56-109 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: A gift link: an unguessable token, an allowlisted page with plain-language items and dated USD prices, noindex, robots rules under both / and /fr/, and rotate and disable (slice 3). Today src/app/robots.ts disallows /share/ but not /fr/share/; that item is under I-08.

#### AC-56-110 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-56-111 Edge

Given a card with no stored price
When the total is shown
Then the missing price is labelled unknown and is not shown as zero

#### US-56-105

As a player, I want the product to reservations, anonymous or signed in: a manage key stored only as a hash, quantities, states, expiry computed on read, a spoiler gate, owner responses identical whether or not anything is reserved, a blind reset and per-browser limits (slice 4)., so that a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

#### AC-56-112 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Reservations, anonymous or signed in: a manage key stored only as a hash, quantities, states, expiry computed on read, a spoiler gate, owner responses identical whether or not anything is reserved, a blind reset and per-browser limits (slice 4).

#### AC-56-113 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-56-114 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-56-106

As a player, I want the product to later: received gifts into the collection, the gift-window notice in the plan, a store view with a QR code, and the seller handoff of a giver's reservations, with affiliate codes only after I-32 slice 6 and never on a list without the adult declaration (slices 5–8)., so that a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

#### AC-56-115 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Later: received gifts into the collection, the gift-window notice in the plan, a store view with a QR code, and the seller handoff of a giver's reservations, with affiliate codes only after I-32 slice 6 and never on a list without the adult declaration (slices 5–8).

#### AC-56-116 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-56-117 Edge

Given an empty list and a missing optional field
When the screen renders
Then the player sees an empty state that names what is missing, and the page does not crash or invent a value

#### US-56-107

As a player, I want the product to later: I-44's want side reading the items open to trades, once the owner confirms the amendment (slice 9); the friends and profile audiences, precons and sealed products, reports, blocking and export, the keep mark, market prices, and any-printing items that follow I-57's exclusions (slices 10–17)., so that a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

#### AC-56-118 Happy path

Given a signed-in player, the English locale, and the deck or screen this behaviour belongs to
When the player uses this behaviour
Then the behaviour holds: Later: I-44's want side reading the items open to trades, once the owner confirms the amendment (slice 9); the friends and profile audiences, precons and sealed products, reports, blocking and export, the keep mark, market prices, and any-printing items that follow I-57's exclusions (slices 10–17).

#### AC-56-119 Failure

Given the same starting point and the write or the upstream source fails
When the player retries or leaves
Then the last confirmed state is unchanged, nothing is half-written, and the message is a catalogue string rather than a stack trace

#### AC-56-120 Edge

Given a card with no stored price
When the total is shown
Then the missing price is labelled unknown and is not shown as zero

### UX states for this feature

The player-visible outcome is: a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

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

## I-56: Wishlists Friends Can Buy From

**Spec:** [`specs/i56-wishlists-friends-can-buy-from.md`](i56-wishlists-friends-can-buy-from.md)

**Outcome:** a player keeps one wanted list, filled from the acquisition plan net of owned copies and by hand, with a priority, a printing or "any printing", a finish, a language and a minimum condition per item. They share it for gifts: a friend or relative marks "I'm buying this", so nobody buys the same card twice, and the owner never sees what was reserved. The same list feeds trade matching.

**Status:** Next
**Priority:** Next for slices 0 to 4: one wanted list, filled from the acquisition plan, shared by link, with reservations hidden from the owner; Later for the rest
**Impact / effort:** Medium / medium
**Depends on:** nothing outside this initiative for slices 0–4; the owner's confirmation of the I-44 amendment before slice 9; I-44 slices 1, 6 and 12 for trades, friends and the adult declaration; I-17 slice 1 for precons; I-38 slices 4, 8 and 12 for export, reports and blocking; I-45 slice 1 for the keep mark; I-32 slices 1, 3 and 6 for the handoff, market prices and affiliate codes; I-57 slice 4 for printing exclusions. The price watch moved to I-59.

Players keep a list of cards they want, and around a birthday or the holidays a partner, a parent or a friend asks what to buy. The person asking often does not play: a mother of a 16-year-old is told "Ask him what format he plays" ([r/magicTCG, 2026-09-03](https://www.reddit.com/r/magicTCG/comments/1w5vd9u/)). Every MTG collection tool read keeps a wishlist, and none lets a friend mark an item as being bought. Gift registries agree on the surprise rule: on Elfster, "the Wishlist owner won't be notified or see that the wish has been marked as purchased" ([help](https://help.elfster.com/en/articles/11517983-how-do-i-mark-that-i-bought-an-item-on-another-elfster-wishlist)), and Wishpicks lets anyone with the link reserve without an account by default ([docs](https://docs.wishpicks.com/en/articles/16189859-how-does-gift-reservation-work)). No tool read nets several decks against owned printings, which I-06's plan already does. Wrong printings and duplicate gifts are an inference from the registries' design, not an observed complaint. Four boundaries hold: no money and no addresses, no typed text between people, no identity on the gift page by default, and no engagement loops.

### Scope

- [x] Retire the favorites stubs: both routes, `src/lib/favorites`, `FavoriteButton` and the three models, with a migration that refuses to drop a non-empty table (slice 0, done in #1433, whose migration drops the tables without that refusal; the rest of this item records why it was open). Today `POST /api/favorites` (`src/app/api/favorites/route.ts`) checks no session and answers 201 for data it discards, `DELETE /api/favorites/[scryfallId]` answers 200 the same way, and `GET` returns `[]`. This answers I-44's open question 6.
- [ ] One wanted list: `WantedItem`, an owner page, items added by hand with the printing selector, every item field, the "open to gifts" and "open to trades" switches, paste and export (slice 1).
- [ ] Fill from the acquisition plan, with a preview of owned copies, intents and borrowed flags, and a refresh on request that never overwrites an item the player edited (slice 2).
- [x] A gift link: an unguessable token, an allowlisted page with plain-language items and dated USD prices, `noindex`, robots rules under both `/` and `/fr/`, and rotate and disable (slice 3). Today `src/app/robots.ts` disallows `/share/` but not `/fr/share/`; that item is under I-08.
- [x] Reservations, anonymous or signed in: a manage key stored only as a hash, quantities, states, expiry computed on read, a spoiler gate, owner responses identical whether or not anything is reserved, a blind reset and per-browser limits (slice 4).
- [ ] Later: received gifts into the collection, the gift-window notice in the plan, a store view with a QR code, and the seller handoff of a giver's reservations, with affiliate codes only after I-32 slice 6 and never on a list without the adult declaration (slices 5–8).
- [ ] Later: I-44's want side reading the items open to trades, once the owner confirms the amendment (slice 9); the friends and profile audiences, precons and sealed products, reports, blocking and export, the keep mark, market prices, and any-printing items that follow I-57's exclusions (slices 10–17).
- Moved 2026-11-10: wanted items in the price watch (slice 18) are now [I-59](i59-prices-over-time-and-alerts.md)'s alert rules, which take the wanted list as a scope.
- [ ] Added 2026-11-12 (thirteenth pass): [I-101](i101-collecting-goals-beyond-a-set.md) slice 4 writes `WantedItem` rows with `source: goal` and the goal id through slice 2's preview, skipping what is already wanted; the blind gift reservations apply unchanged.

### Engineering enablers

- For random lists and reservation sets, every owner response, the gift-window notice included, is byte-identical with and without reservations.
- The plain manage key never reaches the database or the logs, and two transactions on the last copy let exactly one through.
- The gift page payload carries no name, image, email, deck, collection or settings, and `/api/v1` returns no wishlist data.
- A schema test fails when one of these models gains a free-text column another person can read.

**Paid-tier angle:** the list, every way of filling it, every audience, reservations, prices, the store view and the handoff stay free: TappedOut and Deckbox charge nothing for a wishlist, Scryfall forbids paywalling prices, and I-30 never charges for the player's own data. The one candidate, wanted items in a price watch, has weak demand evidence and moved to I-59 with the watch. Affiliate income on gift orders is small and not estimated, so I-30 plans no revenue here.

### Enrichment (2026-11-11)

**User story.** As a player with a birthday coming, I want one list of cards I want, so that a friend can reserve a gift without me seeing which one.

**Acceptance.**

- The wanted list can be filled from the acquisition plan.
- A reservation is hidden from the owner.
- The favorites routes that answer success and store nothing are gone.

**UX.** The owner sees the list and the count reserved, not the names of who reserved what. The friend opens a link.

**Data and API.** One want table, private. The gift link is a token. Prices on it are labelled estimates. No address is stored.

**i18n and access.** English and French chrome through the message catalogues. Card text stays the printing's language. New controls have an accessible name and a keyboard path, and a status is not colour alone.

**Telemetry.** `wishlist_reserved {signed_in: yes or no}`. Reserved for I-39. Not emitted before that store exists.

**Rollout.** The owner is signed-in. The friend may reserve without an account if that option is on, with the limits the spec names. Default is the spec's recommendation until the owner confirms it.

**Open questions.** Whether one wanted list replaces I-44's want lists is the amendment the owner must confirm before either slice that writes the table.

### Definition of done

A player fills the wanted list from the acquisition plan and shares it by link; two relatives open it, one reserves a card and the other sees it taken; the owner's pages look the same whether or not anything is reserved; and the gift page shows no name, age or location and is never indexed.

---
