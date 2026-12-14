# MTG Competitive Landscape

> **Last updated:** 14 December 2026 (section 22, builders that start from a collection)
> **Purpose:** Product strategy reference for MagicAIBuilder
> **Method:** Public product pages, help pages and vendor changelogs reviewed on 8 November 2026 (Europe/Paris), plus the `dev` roadmap and README. This was not a signed-in test of every product. Vendor claims are not independent measurements. Reddit threads cited below are dated testimony, not a survey. **Not established** means not verified on the surfaces reviewed, not proven absent. A second pass on 9 November 2026 covered traffic, monetization, the marketplace path, editor depth, analytics, game tracking, AI economics and player demand; its findings and corrections are in [section 10](#10-additions-from-the-9-november-2026-pass). Traffic figures there are third-party modelled estimates. Reddit scores in that section come from the Arctic Shift archive, because Reddit refused automated reads. A third pass that evening, for the I-38 to I-46 specs, covered trust and user rights, store tools, Commander variants, storage, trading, selling, scanning and chat apps; its facts are in [section 11](#11-physical-card-tools-stores-and-trust-2026-11-09). A fourth pass, read on 10 and 11 November 2026, looked at deckbuilding in other card games and re-checked several Magic entries; its findings are in [section 12](#12-deckbuilding-across-card-games-2026-11-11), and its corrections are marked "Corrected 2026-11-11" or "Added 2026-11-11" where they apply. A further pass on 11 November 2026, the roadmap's twelfth, looked for Commander jobs that pass had not owned. It is [section 13](#13-a-twelfth-pass-on-commander-tools-2026-11-11). A pass on 12 November 2026, the roadmap's thirteenth, asked which jobs a player and a collector still do on paper: remembering what a deck asks at each step, finding the cards in a list that undo each other, and tracking a collecting goal that is not a set. It is [section 14](#14-a-thirteenth-pass-piloting-coherence-and-collecting-2026-11-12).

The March 2026 edition of this document treated EDHREC's interface as dated, treated conversational Commander building as an empty market, and quoted approximate traffic, subscriber and premium prices. Those audience figures were not revalidated and are withdrawn. Prices below are the figures found on the cited page, in that page's currency, with no conversion.

---

## Executive Summary

1. **EDHREC modernized in October and November 2026.** The redesign added card context, configurable views, Lift, bracket and budget filters, and a round of performance fixes. It remains the benchmark for aggregate Commander data. It is not a personal deck editor with storage, versioning and playtesting comparable to Moxfield. The playtest action delegates to Archidekt.

2. **Conversational Commander assistance is already for sale.** DeckCheck and Farseek both ship chat, search and deck-aware advice. An LLM is not an uncontested gap. The useful difference is a loop the player can check: intention, a legal list, traceable explanations, reproducible tests and an informed purchase.

3. **Moxfield, Archidekt and ManaBox still own their specialties.** Moxfield is the benchmark for fast editing, sharing and presentation. Archidekt is the benchmark for a visual editor, packages and collaboration. ManaBox is the benchmark for mobile collection management and offline search.

4. **Players already split the job across tools.** Building in one product and presenting the list in another is a normal workflow. Reliable import and export matter more than assuming the community will move in full.

5. **Scryfall stays shared infrastructure.** Use it for card data and search. Do not rebuild the card database, and do not paywall Scryfall's own data.

6. **9 November 2026: the references grew on habit, and players pay for tools.** Scryfall, Moxfield and EDHREC each draw an estimated 16–23 million visits a month, mostly direct. Paid tiers that work sell AI usage, capacity, price tools and personal history, never reference data. Free tools already simulate a player's own list with the free mulligan, and r/EDH punishes undisclosed AI. See [section 10](#10-additions-from-the-9-november-2026-pass).

---

## 1. Functional Comparison

| Product                                                                                                                                                                            | Build                                                             | Advice and analysis                                           | Test                                                            | Collection                                      | Mobile and distinctive strength                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------- |
| **MagicAIBuilder**                                                                                                                                                                 | Zones, tags, packages, snapshots, imports                         | Constrained copilot, six-axis bracket, combos, EDHREC rows    | Goldfish, logs and snapshot evidence                            | Owned and missing cards, multi-deck acquisition | Responsive web. Lumen foundations shipped; the visual redesign is still open |
| **Moxfield** ([features](https://github.com/moxfield/moxfield-public/wiki/Features), [code, May 2026](https://assets.moxfield.net/assets/assets/moxfield.cef6c321948dbc3a893f.js)) | Scryfall syntax, categories, history, primers                     | EDHREC, curve, mana sources, legality                         | Sandbox, tokens and counters                                    | Yes                                             | Web. Sharing and presentation                                                |
| **Archidekt** ([guide](https://edhrec.com/guides/how-to-use-archidekt-the-mtg-deckbuilding-site), [interaction simulator](https://archidekt.com/news/26104256))                    | Visual editor, packages, comparison, collaboration                | EDHREC, complete and partial combos, land base                | Playtester with an interaction simulator (about September 2026) | Editions and physical condition                 | Web. Custom organization                                                     |
| **EDHREC** ([redesign](https://edhrec.com/articles/changelog-edhrec-redesign), [Recs](https://edhrec.com/recs))                                                                    | Clipboard, import into Recs, export to editors                    | Inclusion, Lift, filters, precons, combos, salt               | Button to Archidekt. No standalone simulator established        | Personal collection management not established  | Modernized web. Statistical discovery                                        |
| **ManaBox** ([product](https://manabox.app/), [App Store](https://apps.apple.com/us/app/manabox-mtg/id1460407674))                                                                 | Decks, folders, statistics                                        | EDHREC recommendations, rules, prices                         | Native simulator                                                | Scanner, binders, versions, trades              | iOS and Android. Offline search                                              |
| **Deckstats** ([FAQ](https://deckstats.net/help-articles/faq), [Premium](https://deckstats.net/premium))                                                                           | Decks, automatic tags on Premium                                  | What to add or cut, near-combos, hand analysis                | Playtest. Premium first-turn analysis                           | Yes                                             | Web. Detailed tables                                                         |
| **TappedOut** ([level up](https://tappedout.net/help-desk/level-up/))                                                                                                              | Decks, primers, history by account level                          | Community feedback and deck analysis                          | Playtest                                                        | Inventory and wishlist                          | Web. Long-running community                                                  |
| **MTGGoldfish** ([Premium](https://www.mtggoldfish.com/premium))                                                                                                                   | Decks and a metagame library                                      | SuperBrew from owned stock, prices and alerts                 | Not established here                                            | Buy and sell prices, saved lists                | Web. Price history                                                           |
| **Scryfall and Tagger** ([syntax](https://scryfall.com/docs/syntax), [deck limits](https://scryfall.com/docs/faqs/about-scryfall-deck-limits-15))                                  | Deck tray, list editor, Clean Up, purchase (corrected 2026-11-11) | Rich syntax, functional and art tags, rulings                 | Not established here                                            | Not established here                            | Free infrastructure. Do not duplicate it                                     |
| **Commander Spellbook** ([Find My Combos](https://commanderspellbook.com/find-my-combos/), [about](https://commanderspellbook.com/about/))                                         | Paste or import a list for analysis                               | Combos present and potential                                  | Not a playtester in the pages reviewed                          | Not established here                            | Open, community-maintained combo data                                        |
| **DeckCheck** ([product](https://deckcheck.co/), [support](https://deckcheck.co/support))                                                                                          | Editor, Deckhand chat, Smart Search                               | DTI, PowerTune, ManaTune, DeckTrim, cited rules               | Sandbox                                                         | Scanner, binders, paid Smart Binders            | Web. Direct AI competitor                                                    |
| **Farseek** ([product](https://farseek.ai/), [terms](https://farseek.ai/terms))                                                                                                    | 100-card lists, chat with the 99 in context                       | Persistent budget and bracket, Scryfall search                | Not established here                                            | CSV import, recommendations against stock       | Web. Direct AI competitor                                                    |
| **CommanderSalt** ([product](https://www.commandersalt.com/))                                                                                                                      | Analysis of an imported list                                      | Bracket, power, saltiness, synergies                          | Not established here                                            | Not established here                            | Explanatory power report                                                     |
| **Mana For Cards** ([own comparison](https://www.manaforcards.com/mana-for-cards-vs-manabox.html))                                                                                 | Lists and sharing                                                 | Discover ranks commanders by how much of the stock they cover | No playtester, by its own comparison                            | Scanner, free copies versus allocated copies    | Web. Collection-first discovery                                              |

MagicAIBuilder's current baseline is ahead of the March brief. Reusable packages, Markdown primers, public comparison, attributed forks and exportable playtest logs are already checked on the roadmap. The proposals in that roadmap update do not repeat them.

**Corrected 2026-11-11, Scryfall.** The Scryfall row said "Search and data. Not a full deck workflow". Scryfall has a deck builder: an "Add to Deck" tray on every search page, a keyboard list editor that accepts typos and word fragments, "Clean Up" and affiliate purchase ([deck tray](https://scryfall.com/docs/faqs/where-did-the-deck-tray-or-add-to-deck-button-go-19)). It publishes hard limits: "Free Scryfall accounts are limited to 100 decks total", 1,200 entries per deck and 300 cards per affiliate cart ([deck limits](https://scryfall.com/docs/faqs/about-scryfall-deck-limits-15)). It declines proxy printing: "Scryfall has no plans for proxy or printing features" ([printing](https://scryfall.com/docs/faqs/how-do-i-print-cards-11)). The three pages were seen on 10 November 2026.

**Corrected 2026-11-11, Moxfield.** The Moxfield row cited only Moxfield's public wiki, last edited in October 2020, because moxfield.com refuses automated reads. Moxfield's production JavaScript is now a primary source: the [Wayback capture of 14 May 2026](https://web.archive.org/web/20260514164209/https://moxfield.com/help/help-articles/what-are-packages) of its packages help page references the [bundle](https://assets.moxfield.net/assets/assets/moxfield.cef6c321948dbc3a893f.js). Its code shows co-authors, packages, a hypergeometric calculator, pinned decks, deleted-deck restore, notification preferences, Signature Spell slots, and Attraction, Sticker and Contraption boards. It proves a feature was built by May 2026, not where it appears in the interface today. The status of the September 2026 editor preview is in [section 10](#new-competitors-and-facts).

---

## 2. Prices Found On 8 November 2026

| Product                                                                                                                               | Free access and funding                              | Price found on the cited page                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **MagicAIBuilder**                                                                                                                    | MIT repository. AI provider costs are separate       | No public product price was verified in this pass                                                                                              |
| **Moxfield** ([Patreon](https://www.patreon.com/moxfield/membership))                                                                 | Free, advertising, Patreon                           | A Patreon tier displayed at 1 USD. The exact benefits need another look before anyone relies on them                                           |
| **Archidekt** ([FAQ](https://archidekt.com/faq))                                                                                      | Free, advertising, Patreon                           | Ad removal at 2 USD per month or more                                                                                                          |
| **EDHREC** ([guide](https://edhrec.com/guides/how-to-use-edhrec), [FAQ](https://edhrec.com/faq))                                      | Free, advertising, affiliate links, Patreon          | 2 USD per month (Uncommon). 5 USD per month (Rare)                                                                                             |
| **ManaBox** ([App Store, US](https://apps.apple.com/us/app/manabox-mtg/id1460407674))                                                 | Free, with in-app purchases                          | PRO at 2.49 USD per month or 22.99 USD per year. Ad removal at 1.99 USD                                                                        |
| **Deckstats** ([Premium](https://deckstats.net/premium))                                                                              | Free base, Premium above it                          | 4.99 USD per month after a 7-day trial. An annual 49.99 USD figure appeared in a search index and was not confirmed on the opened Premium page |
| **TappedOut** ([level up](https://tappedout.net/help-desk/level-up/))                                                                 | Free, advertising, donations and paid visibility     | Supporter at 3 USD per month. A permanent upgrade from 5 USD. Tokens cost extra                                                                |
| **MTGGoldfish** ([Premium](https://www.mtggoldfish.com/premium))                                                                      | Free base, Premium above it                          | 5.99 USD per month or 59.88 USD per year                                                                                                       |
| **Scryfall** ([API](https://scryfall.com/docs/api))                                                                                   | Free data and API                                    | The API terms forbid paywalling Scryfall's own data                                                                                            |
| **Commander Spellbook** ([about](https://commanderspellbook.com/about/), [Patreon](https://www.patreon.com/commanderspellbook/about)) | Public access, MIT, Patreon support                  | No tier price was confirmed                                                                                                                    |
| **DeckCheck** ([support](https://deckcheck.co/support), [pricing](https://deckcheck.co/get-more))                                     | Free editor, 5 credits per day, further AI by credit | Annual plans at 48, 96 and 192 USD per year, which the page presents as 4, 8 and 16 USD per month. One-time credit purchases exist too         |
| **Farseek** ([pricing](https://farseek.ai/), [terms](https://farseek.ai/terms))                                                       | Free base and a weekly AI allowance                  | From 9.99 USD per month. 7.99 USD per month when billed quarterly. Top-ups from 1.99 USD                                                       |
| **CommanderSalt** ([support](https://buymeacoffee.com/commandersalt.com?l=en))                                                        | Buy Me a Coffee                                      | "Salt enthusiast" at 5 USD per month. That is optional support, not a required price                                                           |
| **Mana For Cards** ([own comparison](https://www.manaforcards.com/mana-for-cards-vs-manabox.html))                                    | The site says 3 decks and 3 drafts are free          | Pro at 7.99 EUR per month or 59.99 EUR per year                                                                                                |

The March 2026 "premium around 3 dollars" summary does not match these pages. Quote a price only from the page that will be current at implementation time.

---

## 3. EDHREC In October And November 2026

EDHREC's own changelogs are the source for this section. The [how-to guide](https://edhrec.com/guides/how-to-use-edhrec) already described Recs from the cards in a deck, precon Add and Cut, advanced filters and clipboard export before the visual redesign.

### Lift replaced Synergy

On 1 October 2026 EDHREC generalized Lift to commander, tag and combo pages, after using it on card pages. Lift is a ratio of two inclusion rates: how often a card appears in the current context, divided by how often it appears in the reference set of potential decks. The ratio is centered on 1. It is an association between a card and a context. It is not a win rate and it is not a causal claim. EDHREC adopted it because the older Synergy score had no comparable mathematical basis and favored popular staples over cards that are distinctive in one context. Potential decks follow color identity, restrictions, availability date and the active filters. Sources: [Lift changelog](https://edhrec.com/articles/changelog-replacing-synergy-with-lift-on-edhrecs-card-pages), [FAQ](https://edhrec.com/faq).

### 13 October 2026: visual system and navigation

The redesign shipped card modals with Oracle text and statistics, New, Salty and Game Changer flags, and card frames that leave the art visible. Gallery views are Stats, Table, Text and Images, with a configurable size, groupings and sorts. Commander pages use Recs, Charts, Combos, Similar, Average Deck and Decks. Filters cover color identity, bracket, budget and tags. Mobile galleries are two columns, and the clipboard can go full screen. The announcement does not say that any data set or page was removed. Source: [redesign changelog](https://edhrec.com/articles/changelog-edhrec-redesign).

### 22 October 2026: follow-up from player feedback

The follow-up reduced card size, made tooltips less intrusive, revised light mode, and corrected tablet and laptop layouts. Tags and copy-card-name came back. Recs regained add and cut scores. Active filters carry onto Combos and Similar. Dragging a card to Moxfield and the Archidekt export link were fixed. These are product corrections, not a second coat of color. Source: [redesign follow-up](https://edhrec.com/articles/changelog-redesign-follow-up).

### 6 November 2026: performance and statistical facets

The performance pass covers Firefox without hardware acceleration, a cheaper background, lazy loading that keeps images already seen, preloaded previews, and a faster first render of the home page. The same window added bracket histograms, a tag cloud with counts, bracket filters on Top Cards, Game Changers, Staples and Mana Rocks, a Game Changers timeframe, and a budget filter on Tags. The live home page shows a trend curve. Source: [performance changelog](https://edhrec.com/articles/changelog-big-performance-upgrades) and the [home page](https://edhrec.com/) reviewed the same day.

### What the current surfaces do, and do not, establish

Recs takes a commander and a list and personalizes recommendations from that content. Include and exclude filters select a cohort of decks. Sorting or filtering the card gallery changes which results are visible. Inclusion, sample counts and Lift have denominators. Source: [guide](https://edhrec.com/guides/how-to-use-edhrec), [FAQ](https://edhrec.com/faq), [Recs](https://edhrec.com/recs).

The clipboard, Recs import, Average Deck and Add/Cut tools are real construction aids. The pages reviewed do not establish a personal editor with its own storage, version history and playtest. Export links and the Playtest button hand the list to Archidekt. EDHREC and the Archidekt editor are different products.

The site presents itself as data-driven. This pass did not establish a conversational LLM or an official native mobile app. A responsive layout, personalized statistical recommendations and numeric scores are not evidence of generative AI.

Combos come from Commander Spellbook, with steps, prerequisites and a bracket recommendation. Salt is the average of an annual 0-to-4 survey of how a card feels. It is not an official bracket and it does not guarantee power. The guide describes Patreon as 2 USD per month for no ads and Discord, and 5 USD per month adding art choice, Load More and experimental access. Advertising and affiliate links sit alongside that.

### What MagicAIBuilder should take from it

Use contextual discovery and show the count and the limit behind a recommendation. Keep Lumen's density. Treat mobile and tablet performance as part of the feature.

Attach the lessons to initiatives that already exist:

- **I-09** separates inclusion, Lift and AI advice, names the cohort, and says when the data is missing. A local Lift score needs the reference denominator, a compatible source and an access contract. The top-20 feed is not enough.
- **I-04 and I-13** take the follow-up lessons on tooltips, image loading and tablet layout. The goal is a calmer dense workspace, not a copy of EDHREC's skin.
- **I-10** keeps export fixtures current. EDHREC's own post-redesign fixes for the Archidekt export and the clipboard commander are the reminder.
- **I-17** is the dedicated precon path. It is not a restatement of generic copilot suggestions.

---

## 4. AI And Analysis Products

DeckCheck sells a deck editor with Deckhand chat, Smart Search, DTI, PowerTune, ManaTune and DeckTrim, plus a sandbox, a scanner and binders. The support page documents that AI results vary between scans. A January 2025 thread found the game-plan analysis useful and also reported missed niche synergies and combos. An April 2025 thread is one of several places where players treat online power scores as unstable. Sources: [DeckCheck](https://deckcheck.co/), [support](https://deckcheck.co/support), [January 2025 thread](https://www.reddit.com/r/EDH/comments/1i01xfu/anyone_else_used_deckcheckco_really_enjoying_it/), [April 2025 thread](https://www.reddit.com/r/EDH/comments/1js7a1o/how_useful_are_online_power_level_calculators/).

Farseek sells Commander chat with the 99, the budget and the bracket in context, Scryfall search, CSV collection import and stock-aware recommendations. Its terms describe the limits of the AI features. (**9 November 2026:** its blog, updated 11 October 2026, says Commander legality is read from Scryfall and the deck flags cards over the singleton limit, and its FAQ says the chat runs on Claude Sonnet 5.5.) This pass did not find a separate body of independent reviews large enough to judge quality. Sources: [Farseek](https://farseek.ai/), [terms](https://farseek.ai/terms).

CommanderSalt explains bracket, power, salt and synergies for an imported list. A May 2026 thread treats the report as entertaining and detailed, and warns that it can overrate decks and assign a poor bracket. It is not a matchmaking authority. Sources: [CommanderSalt](https://www.commandersalt.com/), [May 2026 thread](https://www.reddit.com/r/EDH/comments/1toxzcy/how_reliable_is_commandersalt/).

ManaTap, MTG Master and ManaForge complete the same wave, all checked on 8 November 2026. ManaTap sells collection-aware chat, an iterative workshop and a deck checker scoring legality, curve, ramp, draw, removal, threats and synergy, with a free tier and a paid tier around $12.99 a month. (**9 November 2026:** the pricing page showed Pro at £3.99 a month or £29.99 a year; see [section 10](#corrections-to-earlier-entries).) MTG Master generates bracket-aware and collection-aware 100-card lists and states that it enforces a legal commander, color identity and singleton. (**9 November 2026:** no MTG Master product page could be found, so this is not re-verified.) ManaForge generates from a paper or Arena collection, suggests commander swaps, re-validates saved decks against live ban lists and reads Arena wildcard counts; its entry paid tier is around EUR 9.99 a month. None of the three publishes a playtest-evidence loop or printing-level acquisition planning.

EDHREC ships no AI product. “EDHREChat” circulates as a reference but was an April Fools page published on 1 April 2023 and taken offline on 4 April 2023. Treat EDHREC as a statistical source, not a generative competitor.

17lands remains the reference for data-driven Limited, not for Commander. Commander Spellbook remains the combo reference and is open source. Generic chat assistants can discuss Magic and still lack a live, legality-checked card contract. Those three points from the March note still hold. The claim that no production tool offered intent-based Commander building does not.

---

## 5. Collection, Precons And Probability

MTGGoldfish SuperBrew proposes decks from owned stock and prices the missing cards. A 2024 report said SuperBrew failed for Commander. That report is not evidence the failure is still present in 2026, and current coverage should be checked before anyone promises parity. Mana For Cards Discover ranks commanders by how much of a collection they cover, and distinguishes free copies from copies already allocated. Its comparison with ManaBox is the vendor's own page. Sources: [MTGGoldfish Premium](https://www.mtggoldfish.com/premium), [2024 SuperBrew thread](https://www.reddit.com/r/magicTCG/comments/1abc3no/mtggoldfish_superbrew_does_not_work_with/), [Mana For Cards](https://www.manaforcards.com/mana-for-cards-vs-manabox.html).

EDHREC, DeckCheck and Farseek all touch precon upgrades or budget-banded advice. A MagicAIBuilder precon path needs a dated official list, a diff from that list and reversible bundles. It should stay separate from the generic copilot in I-02.

Deckstats analyzes hands and, on Premium, the first turns. Archidekt shows odds and has a playtester. A reproducible bench for MagicAIBuilder compares seeded samples across snapshots. It does not need an AI opponent or a full rules engine, and it does not replace the goldfish logs in I-07. Sources: [Deckstats FAQ](https://deckstats.net/help-articles/faq), [Archidekt guide](https://edhrec.com/guides/how-to-use-archidekt-the-mtg-deckbuilding-site).

ManaBox is the reference for voluntary offline search. The matching MagicAIBuilder slice is read-only game-night viewing, not a multi-device offline editor. Source: [ManaBox](https://manabox.app/).

Archidekt collaborators are the reference for a second person working on a list. The matching slice is a proposed patch the owner accepts or rejects, with a revocable role. Live co-editing can wait. Source: [Archidekt guide](https://edhrec.com/guides/how-to-use-archidekt-the-mtg-deckbuilding-site).

---

## 6. What Players Reported

| Product                                                                                                                                                                                                                                                          | What the cited players valued                              | Limit of the evidence                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Moxfield** ([March 2025](https://www.reddit.com/r/EDH/comments/1jlvdik/archidekt_or_moxfield_or/), [April 2025](https://www.reddit.com/r/EDH/comments/1k49c28/which_deck_builder_app_do_you_use_and_why/))                                                     | Clarity, sharing, phone use, Scryfall syntax               | A few reports of slow search and mobile lag. The threads disagree with each other. This is not a benchmark                                                                             |
| **Archidekt** (same threads, plus [August 2025](https://www.reddit.com/r/EDH/comments/1mifciq/ads_make_archidekt_annoying_and_unusable/))                                                                                                                        | Visual editor, categories, playtester                      | Some players find floating ads and the mobile site disruptive. Others do not                                                                                                           |
| **EDHREC** ([follow-up](https://edhrec.com/articles/changelog-redesign-follow-up), [performance](https://edhrec.com/articles/changelog-big-performance-upgrades), [homogenization](https://edhrec.com/articles/is-optimization-ruining-commander-deck-building)) | Guidance and commander context. The redesign is ambitious  | The team documented cards that were too large, hover trouble and lag, then shipped corrections. The homogenization article is a debate, not proof that every recommendation is generic |
| **ManaBox** (the two 2025 threads and the [App Store listing](https://apps.apple.com/us/app/manabox-mtg/id1460407674))                                                                                                                                           | Phone access, collection, Cardmarket prices                | Individual reviews mention missed scans, hard-to-identify editions and a disputed bracket                                                                                              |
| **Deckstats** ([2018 thread](https://www.reddit.com/r/EDH/comments/9r0ujz/should_i_be_using_tappedout_instead_of_deckstats/))                                                                                                                                    | Detailed price and mana tables, collection matching        | The testimony is old. It says nothing about satisfaction with 2026 Premium. Recent independent reports were too thin to conclude                                                       |
| **TappedOut** ([April 2025](https://www.reddit.com/r/EDH/comments/1k49c28/which_deck_builder_app_do_you_use_and_why/), [2018 thread](https://www.reddit.com/r/EDH/comments/9r0ujz/should_i_be_using_tappedout_instead_of_deckstats/))                            | Community history and lists that are already widely linked | One player describes leaving for Archidekt. That does not support a global quality verdict                                                                                             |
| **Scryfall and Tagger** ([April 2025](https://www.reddit.com/r/EDH/comments/1k49c28/which_deck_builder_app_do_you_use_and_why/), [syntax](https://scryfall.com/docs/syntax))                                                                                     | Cited as the discovery reference                           | The syntax has a learning cost. This pass did not collect a recent sample large enough to measure that friction                                                                        |
| **DeckCheck and CommanderSalt**                                                                                                                                                                                                                                  | See section 4                                              | Variable scores are a documented property of the AI products, and players already warn against treating a power report as authority                                                    |
| **Farseek and Mana For Cards**                                                                                                                                                                                                                                   | The promises match real jobs: stock, budget and context    | Independent commentary found in this pass was too thin to judge them. Mana For Cards' comparison is written by Mana For Cards                                                          |

---

## 7. Card Data, Tournaments And Distribution

Scryfall's API remains the card, image, rulings, legality and set source. Honor the published rate limit, cache aggressively, and use bulk data. Commander Spellbook remains the combo source. EDHREC's statistical feeds remain useful only with source, freshness and sample disclosure. The Goldfish import stays blocked while the Cloudflare challenge has no supported access path. MTGTop8 standings still do not yield a match win rate. Those constraints are unchanged from the engineering roadmap.

Upstream contracts moved during 2026 and affect shipped integrations. **Corrected 2026-11-10:** this paragraph named two, Scryfall's bulk format and new Commander Spellbook endpoints. A third, Scryfall's image change, was missing; the Spellbook release added no endpoints; and two Scryfall figures were wrong. Scryfall's documentation was read on 10 November 2026 with a unique User-Agent and answered every request.

- **Scryfall bulk data.** Bulk files moved to gzipped JSONL, with a cutover on 20 July 2026 ([blog](https://scryfall.com/blog/two-new-ways-to-sync-scryfall-data-236)). Scryfall "provides daily exports", collected "once every 12-24 hours" ([bulk data](https://scryfall.com/docs/api/bulk-data)), and updates prices "once per day" ([rate limits](https://scryfall.com/docs/api/rate-limits)); "refreshed twice a day" overstated it. Card search allows 2 requests a second, as do `/cards/named`, `/cards/random` and `/cards/collection`; `/cards/manifest` allows 10 a minute and every other method 10 a second, and a 429 limits the client for 30 seconds (same page). The site refuses generic fetchers, not a client that names itself, which Scryfall's policy requires anyway, so "the site blocks automated fetching" was outdated.
- **Scryfall images.** On 14 October 2026 Scryfall announced that after 1 January 2027 the `small`, `large`, `border_crop` and `art_crop` JPEGs "will no longer be available", that `normal` is renamed `jpeg` in the API, that PNG images can no longer be hotlinked, and that its User-Agent policy is strictly enforced for scripted image requests ([blog](https://scryfall.com/blog/new-webp-images-jpeg-deprecations-237)). Code on `dev` still stores and reads those JPEG URLs; the roadmap's I-05 carries the dated item. Commander Spellbook moved to WebP the same day (v0.81.3).
- **Commander Spellbook.** v0.84.0, released on 20 October 2026, is a release of the website repository. It added card pages and sitemaps built from the bulk export, not per-deck or per-card API endpoints ([release](https://github.com/SpaceCowMedia/commander-spellbook-site/releases/tag/v0.84.0)). The backend's v7.3.0 of the same day only tests that clients ignore unknown fields. The per-deck lookup that #1324 uses existed before.

Tournament and marketplace tools (MTGTop8, MTGDecks, Melee.gg, Start.gg, TCGPlayer, Card Kingdom, Cardmarket) remain context and price sources. This pass did not re-audit their features. Regional price providers stay in I-06 and are chosen explicitly.

YouTube, podcasts, Discord and Reddit remain distribution channels. The March 2026 subscriber, listener, member and viewer counts are withdrawn because they were approximate and were not checked again. r/EDH is still the most relevant public place to read how players choose a builder. Tolarian Community College and similar reviewers can move adoption. None of that is a measured acquisition forecast.

---

## 8. Online Play: Adjacent, Out Of Scope

Online play stays a non-goal. These products are recorded so the boundary is explicit, and so a French audience overlap is not mistaken for a competing deckbuilder. Read on 8 November 2026 without signing in.

**MainTable** ([maintable.app](https://maintable.app)) is a free, ad-free browser table for Magic, launched in French with an English interface, and promoted through sponsored French Instagram and Threads posts. Its core is online play: Commander tables for three to eight players, duels, matchmaking, spectators, judges, voice through Discord and the Treachery variant. Players apply the rules themselves; an optional automated mode built on the Forge engine is labeled alpha ([rules guide](https://www.maintable.app/fr/mtg/pages/guide/rules/), [features](https://maintable.app/fr/mtg/pages/guide/features/)).

- **Overlap with MagicAIBuilder:** a deckbuilder with legality checks, a declared bracket plus an estimate from mass land denial, extra turns and tutors, a Game Changer search filter, curve and indicative EUR budget, co-occurrence card recommendations, solo testing, collection import, public decks, and — since Beta 2.20.0 on 2 November 2026 — owner-approved suggestions on public decks, the same job as I-20 ([versions](https://www.maintable.app/fr/pages/versions/)).
- **No overlap:** no AI, no explanation of card choices, no Rule 0 sheet, no bracket-based matchmaking, no cross-deck purchase planning.
- **Publisher and size:** WIZCARD EI, a French sole proprietorship that also runs a card shop, with a sister collection site, TCGEM ([terms](https://maintable.app/fr/pages/legal/terms/), [TCGEM](https://www.tcgem.app/)). Alpha 1.0.0 shipped on 8 October 2026 and Beta 2.0.0 on 1 November. On 8 November it showed 45 ranked players, a 17-member Discord and three public decks. No revenue model is stated.
- **Interoperability:** it imports pasted Moxfield, Archidekt, Cockatrice, MTGTop8, Magic-Ville and plain-text lists, and exports to the same formats. It has no public API. Our existing Moxfield and text exports should paste into it; that was not verified, because it needs an account.
- **Legal posture:** it presents itself as fan content under the [Wizards Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy) and uses Scryfall images. Wizards has acted against rules-implementing clients before, so its longevity is uncertain.

**Playgroup Live** lets a host set a bracket on a lobby and reported 26,212 games in October 2026 ([page](https://playgroup.gg/commander-en-ligne), updated 7 September 2026). **TableCommander** is a free virtual tabletop launched in January 2026 ([about](https://tablecommander.com/about)). **SpellTable**, owned by Wizards, remains the webcam reference; it was not re-verified in this pass. **Corrected 2026-11-11:** that sentence was incomplete. The only official adoption figures for brackets at online tables are Wizards' ([update of 22 April 2025](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-april-22-2025)): "about half of all Commander games on MTGO are using the bracket system", and SpellBot, a Discord bot that pairs Commander games for several webcam tables, sees "About 54%" of its games pair by bracket. No SpellTable-specific bracket setting was found.

**What follows for the roadmap:** nothing new to build. I-20 gains a second shipped reference next to Archidekt. A dedicated MainTable export is not worth adding while it has no API and few users; check once, with an account, that a pasted Moxfield export imports cleanly. A partnership through `/api/v1` is worth revisiting only if it grows.

---

## 9. Implications For The Roadmap

The November 2026 additions are I-14 through I-21 and I-28 in [`roadmap.md`](./roadmap.md), and on 9 November I-30 through I-37, from the pass in [section 10](#10-additions-from-the-9-november-2026-pass), and I-38 through I-46, from the specs summarised in [section 11](#11-physical-card-tools-stores-and-trust-2026-11-09):

| Initiative                              | Job                                                                                                                            | Priority                                         | Why it is separate                                                                                                                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I-14 Verifiable natural-language search | English or French description to a visible, editable Scryfall query                                                            | Next                                             | DeckCheck Smart Search and Farseek. This is search, not another deck generator                                                                                                                                                                                                                 |
| I-15 Rule 0 sheets and pod profiles     | Shared intentions, combos, extra turns, resource denial, proxies and house rules                                               | Next                                             | CommanderSalt, DeckCheck DTI and EDHREC salt describe the table. They do not guarantee a balanced game                                                                                                                                                                                         |
| I-16 Decks from a collection            | Rank lists and commanders by coverage, free copies and missing cost                                                            | Next                                             | SuperBrew and Mana For Cards Discover. Depends on I-06. This is not reconciliation of a deck the player already chose                                                                                                                                                                          |
| I-17 Precon path and tiered upgrades    | Dated official list, diff from the box, reversible budget bundles                                                              | Next                                             | EDHREC precon upgrades, DeckCheck and Farseek. This is not a copy of I-02                                                                                                                                                                                                                      |
| I-18 Per-deck new-card radar            | On-demand legal candidates for one deck, with a sourced explanation and a diff                                                 | Later                                            | DeckCheck reports and EDHREC set pages. Notifications wait until the on-demand flow is validated                                                                                                                                                                                               |
| I-19 Offline game-night viewing         | A chosen deck, primer and tokens, readable with no network                                                                     | Next                                             | ManaBox offline search. Read-only. A multi-device offline editor waits                                                                                                                                                                                                                         |
| I-20 Collaborative review               | An invitee proposes a patch. The owner accepts or rejects it                                                                   | Later                                            | Archidekt collaborators, and MainTable's owner-approved suggestions since 2 November 2026. Live co-editing waits                                                                                                                                                                               |
| I-21 Probability bench                  | Seeded multi-turn hand samples compared across snapshots                                                                       | Later                                            | Deckstats and Archidekt odds. I-07 logs and manual comparisons stay as they are                                                                                                                                                                                                                |
| I-28 Deckbuilding guide by bracket      | Sourced guidance for each of the five brackets, and a check of the open deck against one                                       | Next                                             | Wizards publishes rules without guidance; EDHREC and the press publish guidance without evidence labels; nothing in French                                                                                                                                                                     |
| I-30 Business model and the paid tier   | The free and paid line, prices, AI metering and quotas, billing after a legal gate                                             | Next, behind a decision gate                     | Paid tiers sell AI usage, price tools and personal history; ad removal at 2 USD is a donation. The Fan Content Policy and Scryfall's terms keep card data free ([what players pay for](#what-players-pay-for), [AI unit economics](#ai-unit-economics))                                        |
| I-31 Deck Lab                           | Seeded keep table, commander cast odds by turn, per-turn percentiles and swap verdicts with intervals on the player's own list | Next                                             | DeckFlow and Fetch give castability free, and EDHTuner pairs swaps free; none solves the keep table for a list or shows an interval ([new competitors](#new-competitors-and-facts))                                                                                                            |
| I-32 Seller handoff and affiliate carts | Exact printings from the acquisition plan to a seller's cart, in a chosen market, affiliate labelled                           | Next                                             | Moxfield, Archidekt, EDHREC and mtgcommander.ai already hand off to Mana Pool; none removes copies owned across decks ([affiliate programmes](#affiliate-programmes-and-seller-hand-offs))                                                                                                     |
| I-33 Marketplace ladder                 | A decision record: six stages, the gates between them, and stage 5, which would reverse the non-goal                           | Parked: owner decision                           | Deckbuilders partner with marketplaces; running one switches on EU duties and needs supply and staff ([the marketplace path](#the-marketplace-path))                                                                                                                                           |
| I-34 Commander data reports             | Dated reports and data pages with method and sample size, and one index policy for public pages                                | Next for no-index slices; Later on I-29          | What gets cited is recurring, dated and methodical; none of the large sites grew mainly through search ([how the references grew](#how-the-references-grew), [traffic](#traffic-estimates))                                                                                                    |
| I-35 Pod game log                       | A post-game log tied to the deck version and the pod's declared brackets, with thresholded opt-in aggregates                   | Later                                            | Playgroup tracks games at scale; no Magic tracker found ties a result to a deck version (narrowed 2026-11-11: Arkham Cards does something close for a co-op game, [section 12.3](#123-non-magic-products-reviewed)). Not a table companion ([section 8](#8-online-play-adjacent-out-of-scope)) |
| I-36 Creator and embed toolkit          | Embeds, link previews, video in primers, view counts and a public read API                                                     | Later                                            | Creators and community gatekeepers made the references; the social layer here evaluates and does not broadcast ([how the references grew](#how-the-references-grew))                                                                                                                           |
| I-37 Editor depth                       | Views, sticky groups, tags, text bulk edit, history and a mobile toolbar, measured for latency                                 | Next                                             | Archidekt shipped editor changes in four 2026 updates, and Moxfield previewed a redesign in September ([Archidekt's updates](#archidekts-2026-editor-updates))                                                                                                                                 |
| I-38 Trust, safety and user rights      | Notice and action, statements of reasons, appeals, blocking, legal pages, a deletion that holds and a full export              | Next; gates public growth and the paid tier      | No deckbuilder read publishes a DSA contact or documents a full account export, and TappedOut sold comment removal in 2013 ([trust and user rights](#trust-and-user-rights))                                                                                                                   |
| I-39 First run and measurement          | No modal on public pages, a guest deck kept at sign-up, and first-party activation and retention figures                       | Next                                             | EDHREC, Archidekt and ManaBox let a visitor start without an account; no conversion or retention figure for any MTG tool was found                                                                                                                                                             |
| I-40 Installable app and card scanning  | A manifest, phone journeys in the test gate, and scanning only after a benchmark and the owner's decision                      | Later; slices 1–5 now                            | Scanning is the main complaint in the reviews of ManaBox, Dragon Shield and TCGplayer ([scanning reviews](#scanning-what-the-store-reviews-say))                                                                                                                                               |
| I-41 Store Commander nights             | QR check-in and pods by declared and estimated bracket at a store's casual night                                               | Later; slices 1–2 now                            | EventLink forms no pods, and TopDeck.gg charges $12 a month for them ([store tools](#store-tools))                                                                                                                                                                                             |
| I-42 Commander variants                 | A format picker, legality from dated lists, and Duel Commander first                                                           | Next for slices 1–6; Later for the rest          | Duel Commander has its own committee and banned list, and a former site that now promotes another game ([governance split](#the-duel-commander-governance-split))                                                                                                                              |
| I-43 Physical collection and pull lists | Storage places, deck boxes, and pull and put-back lists                                                                        | Later; slices 1–5 could be promoted              | EchoMTG and Grimoria pair a deck with its box; none builds a pull list by place ([EchoMTG](#echomtg-storage-and-trading), [other tools](#other-trade-and-collection-tools))                                                                                                                    |
| I-44 Trade lists within the pod         | Have and want lists from the collection and the plan, shared with friends and the pod, with no chat and no money               | Later; slices 1–7 now                            | SuperSwap and Deckerr show the demand, and SuperSwap's users show the cold start of nearby matching ([other tools](#other-trade-and-collection-tools))                                                                                                                                         |
| I-45 Selling spare cards                | A deck-aware spare list, dated values, and seller files for Card Kingdom's and Cardmarket's tools                              | Later; slices 0–3 now                            | Bulkwise and Archidekt export to Card Kingdom from a list the player made, and TCGplayer's buylist ended in 2024 ([selling and price data](#selling-and-price-data))                                                                                                                           |
| I-46 Discord and chat integrations      | Link previews that work in every chat app, deck-update feeds by webhook, then a Discord app with deterministic deck commands   | Next for slices 1–3; Later for feeds and the app | Scryfall's, Commander Spellbook's and Otterly's bots already answer card and combo questions free; none compares a pod's decks ([chat apps](#chat-apps-and-discords-rules))                                                                                                                    |

Open work on the editor, production safety and collection ownership stays ahead of this expansion. Start I-14 and I-15, test demand for I-16 and I-17, and specify the I-19 cache alongside them. For I-30 through I-37: I-30's legal gate and its AI metering and quota can start now, and no billing code starts before the gate. I-37's cheap visual slices run with I-13. I-32's handoffs without affiliate codes and I-34's slices that need no deck index can start. I-31 waits for four I-21 slices, and I-33 is decision work for the owner.

For I-38 through I-46: I-38's deletion fix goes first, and its slices 1 to 5 and 12 ship whatever counsel says. I-39's slices 1 to 4, I-42's slices 1 and 2 and I-46's preview slice 1 can start now. The Later initiatives start with their cheap early slices, and scanning waits for the owner.

---

## 10. Additions From The 9 November 2026 Pass

Pages were read on 9 November 2026 unless another date is given. Moxfield, Patreon, Reddit, MTGGoldfish, Deckstats and CardTrader refused automated reads. Facts about them come from search-engine summaries, labelled "search summary", or from the Arctic Shift archive of Reddit posts, whose scores can differ from live Reddit. **Corrected 2026-11-10:** `moxfield.com` and `moxfield.nolt.io` still answer HTTP 403, but Moxfield's official YouTube channel dates its feature announcements, among them the deck highlighter on 2026-03-10, the comparison tool on 2026-05-15 and drag and drop from other sites on 2026-10-29. Moxfield facts no longer rest on search summaries alone. Every source is listed at the end of this document under the 9 November 2026 heading.

### Traffic estimates

These are third-party modelled estimates, not site analytics. Semrush shows September 2026 data (pages updated 11–14 October 2026). Similarweb shows October 2026 data and hides most visit totals. The March 2026 audience figures withdrawn at the top of this document are not reinstated; these are new and dated.

| Site            | Semrush visits, September 2026 | Direct share | US share | Similarweb global rank, October 2026 |
| --------------- | -----------------------------: | -----------: | -------: | -----------------------------------: |
| scryfall.com    |                   22.7 million |        51.5% |    60.4% |                               #2,822 |
| moxfield.com    |                   18.2 million |        71.5% |    59.4% |                               #4,629 |
| edhrec.com      |                   15.8 million |        59.2% |    55.4% |                               #5,178 |
| archidekt.com   |                    8.3 million |        78.9% |    59.6% |                         not recorded |
| mtggoldfish.com |                    6.5 million |        55.8% |    58.8% |                              #10,094 |
| tappedout.net   |                    1.2 million |        47.0% |    71.1% |                              #58,687 |
| edhtop16.com    |                   0.25 million |        53.2% |    66.6% |                         not recorded |

- Similarweb says EDHREC had more visits than Moxfield in October 2026, and Semrush puts Moxfield ahead in September. Treat the two as tied.
- Each site's top search keyword is its own name. Generic queries are small: "mtg deck builder" and "mtg decks" are each worth about 18,100 US searches a month, ranked first by Archidekt and TappedOut respectively.
- Visits referred by AI assistants were under 0.05% of traffic for every site measured. EDHREC got about 7,000 visits from ChatGPT in the period.

### How the references grew

- **EDHREC** was founded in 2015 as a Reddit bot. Its decks come from Archidekt and Moxfield, and its combos from Commander Spellbook. It reached 10 million unique decks from the past two years in September 2026. It partnered with Archidekt in 2019, and by 2022 both sat under Space Cow Media, which also lists Commander Spellbook and Cardsphere. Creators such as The Command Zone, Tolarian Community College and The Mana Source amplified it early.
- **Moxfield** went live in July 2019. In November 2022 it described itself as two employees with other full-time jobs, funded by advertising and Patreon. In 2020 the cEDH Decklist Database announced it would stop accepting TappedOut links, and the PlayEDH Discord asked for Moxfield, Archidekt or Scryfall lists; players cited TappedOut's slowness, crashes and ads.
- **Scryfall** launched in October 2016 and became infrastructure through a free API whose terms forbid paywalling its data. It has an estimated 47 million backlinks from 12,700 domains.
- **What gets cited:** recurring, dated releases with a stated method and denominators. Examples are EDHREC's salt vote (2.2 million votes in 2026) and year-end statistics report, EDHTop16's conversion rate, and 17lands' open game-level datasets for Limited.
- **Search policy:** Google's spam policy names scaled pages made with generative AI, scraping or automated translation "where little value is provided" as abuse. Programmatic pages built on original computed data, as EDHREC's are, sit on the allowed side.
- **Space Cow Media across games.** Added 2026-11-11, an omission: Space Cow Media, which runs EDHREC, Archidekt and Commander Spellbook, launched FABREC for Flesh and Blood on 16 November 2022 ([EDHREC](https://edhrec.com/articles/introducing-fabrec-the-best-deckbuilding-tool-for-flesh-and-blood-tcg)). The owner of three Commander references spreads across games. Whether FABREC is still live was not checked.

### New competitors and facts

| Product                                                                                                                                                            | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Relevance                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **DeckFlow** ([mana base analyzer](https://www.deckflow.gg/manabase))                                                                                              | Free, Ko-fi supported. Land target from Frank Karsten's source-count math, extended. Monte Carlo castability on the player's list with the London mulligan and the free first mulligan, MDFC land faces and fetchlands, and a joint check of mana and coloured pips. Per-card share of games castable on curve and a four-tier verdict. Iteration count and seed not stated                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Per-list castability with the free mulligan is already free (I-21, I-31)                                                             |
| **EDHTuner** ([methodology](https://edhtuner.com/methodology))                                                                                                     | Free, no account, no ads, runs in the browser. Paired solo games on the same shuffle seeds with and without a swap; a swap must clear "both a statistical bar and a practical one"; the same deck always gives the same result; a shareable link replays the analysis. Its land study of 10,794 Moxfield decks over 1,500 games each finds missing a land drop by turn 4 falls from 39% (31 lands or fewer) to 16% (40 or more)                                                                                                                                                                                                                                                                                                                                                                                                                                | Corrects I-21's claim that no tool publishes a seed or compares variants                                                             |
| **Fetch** ([analyser](https://www.fetch-mtg.com/analyse))                                                                                                          | Free, no account. Per-spell cast rate by hypergeometric probability "calibrated on real decks", compared with decks of the same bracket. The list stays in the browser; an account tracks a deck over time                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Bracket comparison without a published sample size                                                                                   |
| **Playgroup.gg** ([about](https://playgroup.gg/about), [research](https://playgroup.gg/research))                                                                  | Free Commander game tracker on Android, iOS and web, plus the Playgroup Live tabletop. "770,000+" recorded games (page updated 9 November 2026). Publishes per-commander pages with seat and mulligan splits, a tier list (at least 40 games and 10 pilots), monthly metagame reports, a deck template comparing counts with the middle half of 201,607 decks of the same colour identity, a bracket calculator, and "How Sparring Works": phantom opponents for solo playtesting built from tracked games. Across 598,437 games, the first seat in four-player pods wins 29.1% against a fair 25% and the last seat 21.5%; a pre-registered experiment (9 September 2026) tests a fix. Supporter tiers listed as 4, 5 and 15 a month, currency not shown (search summary). Its privacy policy (3 November 2026) does not address guests named in logged games | The only casual tracker publishing results at scale (I-35); phantom opponents overlap I-07; the deck template overlaps I-31 and I-34 |
| **mtgcommander.ai** ([site](https://mtgcommander.ai/))                                                                                                             | Free conversational Commander builder funded by Patreon. Card data from Scryfall, synergy from EDHREC statistics, combos from Commander Spellbook; how legality is enforced is not explained. One click sends the generated list to a Mana Pool cart                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | An AI builder with a buy-this-deck cart already exists (I-02, I-32)                                                                  |
| **ManaForge** ([comparison page](https://manaforge.tools/en/blog/manaforge-vs-moxfield-vs-archidekt))                                                              | "From €9.99/mo", with a free tier needing no card. AI deck analysis, commander swaps, stock-aware upgrades, Arena wildcard awareness, and re-validation of saved decks after each ban update. The page carries conflicting update dates (August–September 2026) and says its data is current as of June 2026                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Ban-change alerts on saved decks (I-03)                                                                                              |
| **mtg-mcp-server** ([listing](https://glama.ai/mcp/servers/Cladios34/mtg-mcp-server/tools/simulate_opening_hands))                                                 | Open-source MCP server, first observed at v3.0.0 on 29 July 2026. `simulate_opening_hands` takes the free mulligan, a keep rule, the commander's colours, 100 to 100,000 iterations and a `seed`. Power users also attach card data to general assistants through MCP servers and skills                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | A seeded simulation exists (I-21)                                                                                                    |
| **BlueprintMTG.io** (r/EDH launch posts, [July](https://www.reddit.com/r/EDH/comments/1uqynon/) and [August 2026](https://www.reddit.com/r/EDH/comments/1vzwh0m/)) | Solo-built Commander builder. Feedback links whose suggestions the owner accepts or rejects, radial tagging, scripted non-LLM "Resistance Mode" bots that cast interaction during playtests, theft-target dummy decks, "New Card Trial", "Multi-Card" A/B logging, the full Scryfall Tagger hierarchy, per-change history with individual revert and a "Compare Cuts" ranking. The posts reached 742 and 585 points. "Over 800 users" after the first post is the developer's own claim. Commenters asked about AI use (39 and 38 points) and listed its styling as tells of an LLM-made site                                                                                                                                                                                                                                                                  | Strongest demand evidence for I-20 and for scripted interaction in I-07                                                              |

Moxfield previewed a deck-editor redesign on 28 September 2026, available to Patreon members first ([r/Moxfield](https://www.reddit.com/r/Moxfield/comments/1wsnch7/)). Its contents could not be verified, because moxfield.com refuses automated reads. **Corrected 2026-11-10:** the preview is also a public video (`dZB41O4LoXg`) that a person can watch. Nobody has watched it for this document, so its contents remain unverified. **Corrected 2026-11-11:** players report that the preview is still limited to Patreon members, while a separate Visual Grid change reached all users on 23 October 2026 ([r/Moxfield](https://www.reddit.com/r/Moxfield/comments/1xdtnlo/), 24 October 2026).

### Corrections to earlier entries

- **ManaTap price.** Section 4 recorded "a paid tier around $12.99 a month" on 8 November. On 9 November the [pricing page](https://www.manatap.ai/pricing), served in GBP, showed Pro at £3.99 a month or £29.99 a year. Free allows 10 AI chat messages, 3 deck checks and 5 constructed builds a day, against 500, 200 and 30 on Pro. Whether the earlier figure was a regional price, an older price or another tier is unresolved.
- **Farseek.** The I-02 spec said Farseek states no deterministic legality validation. Its [blog](https://farseek.ai/blog/chatgpt-fails-commander-deckbuilding), updated 11 October 2026, says Commander legality is read from Scryfall and the deck flags cards over the singleton limit. Its FAQ says the chat runs on Claude Sonnet 5.5. **Corrected 2026-11-11:** this entry called Farseek "the only AI vendor found that names its model". MTG DeckForge AI says its analysis is "Powered by GPT-4o" ([App Store](https://apps.apple.com/app/id6761282679), 10 April 2026), and Untap AI says its Pro coach is "powered by Claude AI" ([App Store](https://apps.apple.com/app/id6768833564), 26 May 2026). Farseek may still be the only Commander vendor that names an exact model version. Paid plans start at $9.99 a month, or $7.99 billed quarterly, and AI chat has a free weekly allowance of unstated size.
- **MTG Master.** No product page could be found. The only match was a Product Hunt profile describing deckbuilding tools with no mention of AI. The claims in section 4 and the I-02 spec are not re-verified.
- **EDHTop16 and tournament win rates.** The 2027 sweep in the roadmap said EDHTop16 publishes no win rates, no match-level results and no public API. Its `llms.txt` (last updated 3 January 2025) defines a win rate as wins divided by wins, losses and draws, and its commander pages show each entry's record. Its GraphQL endpoint answered on 9 November 2026 with "Only persisted queries are allowed in production", so there is still no usable public API. Match-level data with seat order and the winner of each table sits upstream at TopDeck.gg. TopDeck.gg's Developer Terms, effective 27 October 2026, forbid selling, licensing or otherwise commercializing API data (§7), and allow displaying public event data with a visible credit and link (§8.3, §6.1). The block on tournament win rates is a licence block, not a data block.
- **Archidekt's interaction simulator,** described as announced in section 1, shipped in the playtester around September 2026. A hypothetical opponent may roll attacks, removal, counterspells and similar events after a chosen turn, with customisable frequencies, archetype presets and a log. The tool never acts by itself, and no paid gate is stated. It is a scripted random-event roller, not an AI opponent.

### What players pay for

| Product                                 | Paid tier, as shown on 9 November 2026                                                                         | What the tier sells                                                                                                                     |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Untapped.gg** (MTG Arena)             | 7.99 USD per month                                                                                             | Personal statistics and matchups, deck-version tracking, history up to two years instead of two sets, data export, no ads, early access |
| **DeckCheck**                           | 48, 96 or 192 USD per year (150, 300 or 600 credits a month); 5 free credits a day; 100 credits for 5 USD once | AI credits ("Best" 5 credits, "Eco" 1), card scans, Deckhand reports that watch the player's decks for new-set cards                    |
| **Farseek**                             | From 9.99 USD per month, 7.99 billed quarterly; top-ups from 1.99 USD                                          | AI chat beyond a free weekly allowance. Storage, search, the commander finder and the bracket calculator stay free                      |
| **ManaTap**                             | £3.99 per month or £29.99 per year                                                                             | Higher AI quotas, the best model all day, collection-aware AI and price insights, early access                                          |
| **TopDecked**                           | Spark 2.99, Powered 4.99, Elite 8.49 USD per month                                                             | Capacity (3 lists to unlimited, 375 to 6,000 tracked cards) and price trends                                                            |
| **Deckbox**                             | 3.99 USD per month billed yearly, or 5.99 monthly                                                              | Unlimited scanner additions and tags, building from inventory, collection history. "Your collection stays free"                         |
| **ManaBox**                             | PRO 2.49 USD per month or 22.99 per year, sold only through the app stores                                     | Pro features, including new binders beyond the free allowance                                                                           |
| **Mythic Tools MTG** (added 2026-11-11) | Mythic+ 9.99 USD per month or 89.99 per year, seen 10 November 2026                                            | Not recorded. Its reviews centre on playgroups and deck win rates, not on the paid tier                                                 |
| **Archidekt, EDHREC, Draftsim**         | Patreon from 2 USD per month                                                                                   | Ad removal and small perks                                                                                                              |

- Paid tiers that look like products gate volume or personal data, not reference data. Ad removal at about 2 USD a month is a donation, not a product. AI products sell credits or daily caps plus one-off packs, and none offers flat unlimited AI. The band for a full paid tier is about 3–8 USD a month, or 30–50 USD a year.
- Of ManaBox's 250 most recent US App Store reviews (November 2024 to November 2026), 82 gave three stars or fewer: 57 of those mention scanning and 9 the paywall or subscription. Reviewers resent caps on how many decks or binders they may keep.
- **Added 2026-11-11: Mythic Tools MTG**, which earlier passes missed. On the US App Store it has 3,741 ratings averaging 4.84, against ManaBox's 1,749 averaging 4.63 ([iTunes lookup](https://itunes.apple.com/lookup?id=1669698500&country=us), [App Store page](https://apps.apple.com/us/app/mythic-tools-mtg/id1669698500), seen 10 November 2026). Mythic+ sits above the 3–8 USD band. Of the app's 169 most recent US reviews, 32 mention the playgroup, a pod or friends and 29 stats or win rates ([review feed](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1669698500/sortby=mostrecent/json)). Its life counter stays out of scope: the roadmap treats a table companion as a different product.
- No subscriber counts, Patreon member counts or conversion rates could be read for any MTG tool.
- **Constraint.** The Wizards Fan Content Policy, last updated 15 November 2017, says "Free means FREE": fan content cannot require payments, subscriptions or email registration, and may be funded by ads, sponsorships and donations. It does not mention apps, premium features or affiliate links. Scryfall's API terms say "You may not 'paywall' access to Scryfall data" and require that card data stay reachable anonymously or with a free account. ManaBox and TopDecked state they are not affiliated with Wizards and do not invoke the policy. No public Wizards ruling on paid deckbuilding tools was found.
- **Billing in the EU.** Paddle and Lemon Squeezy act as merchant of record for 5% + 50¢ per transaction and handle VAT. Stripe Tax costs 0.5% per transaction but leaves the seller to register and file under the EU One-Stop Shop.

### Affiliate programmes and seller hand-offs

- **Mana Pool** pays 5% of a referred first sale, with a 7-day first-click window, tracking through TapFiliate, payment 45 days after month end and a 20 USD minimum. Applicants need "some significant presence in the online MTG community". A decklist becomes a cart through `/add-deck`, with exact or any printing and a cart optimiser. Its seller fee is 5%, capped at 50 USD per item, plus 2.9% + 30¢ processing.
- **Moxfield and Mana Pool:** since 30 May 2025, Moxfield decks and cards have a button that opens Mana Pool's mass entry with any or exact printings and a cart optimiser. The announcement does not say whether Moxfield is paid. Moxfield's disclosure page lists Card Kingdom and TCGplayer affiliate programmes (search summary).
- **Mana Pool's other integrations** are Archidekt, EDHREC, Cube Cobra and mtgcommander.ai.
- **TCGplayer** runs its affiliate programme through Impact: credit goes to the first referrer for purchases within 48 hours, and the current page states no rate. Older versioned docs said 3.5% with last-click attribution, which conflicts. TCGplayer grants no new API access, and its API terms bar redistributing its prices.
- **Card Kingdom** has paid EDHREC a share of referred purchases since 5 May 2017, which then funded a part-time developer's hours. Its rate is not published.
- **Cardmarket** accepts no new API applications. Its affiliate programme reportedly pays a share of Cardmarket's own commission (search summary; the help page returned 404). Since 10 February 2026 EDHREC offers Cardmarket as a price source for EU users. Cardmarket had more than 80 staff in February 2026.
- **Archidekt** sends a deck or a category to vendor carts and to Card Kingdom's buylist (January 2026), and has a Mana Pool buy button.

### Archidekt's 2026 editor updates

Archidekt's news posts show relative dates; the dates below are each post's "edited" timestamp.

- **20 November 2025:** free custom cards, and up to 150 pinned cards available site-wide with notes, filters, drag into a deck and "create deck from pins".
- **21 January 2026:** collapsible categories and sticky category headings, deck-tag suggestions for untagged Commander decks, total mana value, auto-resizing playtester cards, and buy or sell to vendor carts per category.
- **6 March 2026:** a static card panel pinned beside the deck with printing, category and colour-tag controls; per-element card toggles and a text-only card render; "already in deck" markers in search results; and EDHREC's recommended cuts in the editor.
- **15 May 2026:** a mobile overhaul with a bottom toolbar (Search, Quick add, Layout, Undo, More).
- **27 July 2026:** Scryfall Oracle tags applied as categories, deck help requests with a seven-day window, a browse page and notifications, and a deck price overlay with per-vendor totals, cheapest edition, owned and basic exclusions, category breakdown, price bands and printing optimisation.
- **About September 2026:** the playtester interaction simulator described above.

### What players say, 2025–2026

Scores are r/EDH title-search results from the Arctic Shift archive, posts since 1 January 2025, queried on 9 November 2026.

- **Bracket estimators are mocked when they misjudge decks.** "Nuh Uh! Manabox Says It's A 3!" reached 797 points (March 2025). "Am I crazy or is EDHREC's combo section a bit of a joke?" reached 407 (August 2026), and a thread on "two-card" combos that need a third card reached 262 (November 2025).
- **Discovery by function.** "Scryfall cheat sheet or: How I Learned to Stop Using EDHRec" reached 909 points (April 2025) and "PSA: Check the scryfall tagger" 425 (June 2025).
- **Recommendations that fit the commander.** "Remember…take edhrec suggestions with a Grain of salt" reached 368 (March 2026), with replies naming Arcane Signet under colourless commanders and Roaming Throne in Go-Shintai decks.
- **Feedback without copy-paste.** BlueprintMTG's two launch posts reached 742 and 585.
- **AI.** "Do not use AI to make deck suggestions or clarify rules. It's wrong most of the time." reached 729 (31 December 2025). All fourteen posts with "ChatGPT" in the title sit at zero, and a builder advertised as "doesn't use AI" appeared in October 2026.
- **EDHREC's redesign.** Under "New EDHREC Design…" (395 points, October 2026) the top replies were "I think its trash and is worse for building decks" (394) and "vibe coded crap" (233). Under the r/magicTCG announcement, an AI-disclosure question was the top reply (311).
- **Switching.** Most players stay with the first tool they used unless ads, slowdowns or a disliked redesign push them. Moxfield's mobile ads "blocking vital buttons" drew a staff reply in August 2026.

### AI unit economics

Anthropic's pricing page, read 9 November 2026, lists per million tokens: Claude Haiku 4.5 at 1 USD input and 5 USD output, which is the model MagicAIBuilder calls today; Claude Haiku 5.5 at 0.10 and 0.50 USD for prompts up to 100,000 tokens; and Claude Sonnet 5.5 at 2 and 10 USD. The Batch API halves both. Haiku 4.5 caches no prompt shorter than 4,096 tokens; the 5.5 generation caches from 512. Estimated from the app's prompt templates, a build costs about 0.008 USD and a suggestion about 0.012 USD on Haiku 4.5, and an active user with 20 builds and 60 suggestion calls a month about 0.88 USD. Entry prices for paid AI Commander tools run from £3.99 (ManaTap) to 9.99 USD (Farseek) or 9.99 EUR (ManaForge) a month. The roadmap's I-02 section records the calculation, its assumptions and the code facts.

### The marketplace path

- **Incumbents.** Cardmarket (Berlin, 2007) charged a 5% commission as its only revenue in 2021 and had more than 80 staff in February 2026. eBay bought TCGplayer for up to about 295 million USD in October 2022, and TCGplayer raised its commission to 10.75% on 10 February 2026 (search summary of its help pages). Mana Pool, the newest US entrant, charges 5% capped at 50 USD per item. It built supply through store inventory integrations and demand through deckbuilders and creators.
- **Obligations a marketplace switches on in the EU and France:** Digital Services Act duties, including trader traceability (Article 30) once the platform is no longer a micro or small enterprise (Article 29); disclosure of whether a seller is a professional (Consumer Rights Directive Article 6a, Code de la consommation L111-7); DAC7 seller reporting, for which Cardmarket began collecting data on 13 November 2023; the 14-day withdrawal right for purchases from professional sellers; product-safety duties since 13 December 2024; and payment regulation. The European Banking Authority says settling a buyer's debt to a seller does not by itself exclude a platform from PSD2, and BaFin treats the commercial-agent exemption as generally unavailable to platforms that contract with both sides. A platform without a payment licence therefore runs funds through a licensed provider such as Stripe Connect or Mangopay. These points come from secondary sources and a transcription of the regulation, not from EUR-Lex, which refused automated reads; a lawyer should confirm them.
- **What it implies:** deckbuilders have partnered with marketplaces rather than becoming one. Affiliate links, a regional price source and buy-this-deck carts on the seller's site need no buyer funds or seller identity. A marketplace of its own does. At a 5% take rate, each million euros of sales yields about 50,000 EUR before costs.

### What follows for the roadmap

The roadmap of 9 November 2026 applies these findings. It corrects I-02 (Farseek, MTG Master, the build validator's scope, cost and disclosure), I-09 and the 2027 sweep (EDHTop16 and the licence block), and I-21 (seeded and paired simulation exist). It adds scopes to I-03, I-05, I-07, I-14 and I-22, and it adds I-30 to I-37: the business model, a Deck Lab, seller hand-off, the marketplace ladder as a decision record, data reports, a pod game log, a creator and embed toolkit, and editor depth.

---

## 11. Physical-card tools, stores and trust (2026-11-09)

Read on 9 November 2026 for the I-38 to I-46 specs, unless another date is given. Every fact below comes from the Sources section of the spec named in brackets, and links its page. "Search summary" marks a page known only from a search engine's summary. Reddit threads were read through the Arctic Shift archive, whose scores can differ from live Reddit. Legal points are research, not legal advice.

### Trust and user rights

- **Moxfield's** public wiki (last edited 14 October 2020) says owners can turn off comments on their decks ([Features](https://github.com/moxfield/moxfield-public/wiki/Features)). Its privacy page, Cardmarket's and the Moxfield-hosted Sorcery policy returned HTTP 403, and Archidekt's privacy link redirects to Space Cow Media's policy, which rendered no text ([Archidekt FAQ](https://archidekt.com/faq)) (I-38).
- **EDHREC's** privacy policy is undated, names no operator and covers ad data shared with Mediavine; it states no GDPR rights, retention or age ([privacy](https://edhrec.com/privacy)) (I-38).
- **TappedOut** lets users block from profile pages and offers "a delete account button in your user settings"; removing comments from one's own decks was for "Upgraded users" ([forum, 7 October 2013](https://tappedout.net/mtg-forum/tappedout/disable-or-delete-comments-on-decks), [help desk](https://tappedout.net/help-desk/)). Its 2018 GDPR statement removes a trade address after 90 days without login and deletes private chat after 90 days ([GDPR statement](https://tappedout.net/gdpr-statement/)) (I-38).
- **Discourse** publishes a DSA page with one contact for authorities and users, `dsa@`, in English or Dutch, and 2024 and 2025 transparency reports ([DSA page](https://discourse.org/dsa)) (I-38).
- No deckbuilder read publishes a DSA contact, a notice form or a statement of reasons, and none documents a full export of an account. Where a page refused automated reads, this is "not found", not "absent" (I-38).

### EchoMTG: storage and trading

- **Locations** ([blog, 17 June 2026](https://www.echomtg.com/blog/895/locations-know-exactly-where-every-card-lives/)): places can be binders, deck boxes, storage boxes, shelves or drawers, each with its count and value. A deck can be paired to its box ("Echo knows that deck literally lives in that box"), with a "Cards stored wrong" warning, "Find in collection", "I bought these cards", and a location column in CSV import and export. Locations come with every plan. Nesting, the multi-location filter, bulk tagging and photos start at Collector; the move history ("pin history") is Pro, and shared locations are LGS (I-43).
- **Plans** ([plans page](https://www.echomtg.com/plans/), [soft caps, 15 September 2026](https://www.echomtg.com/blog/1172/soft-caps-new-tools-and-smoother-upgrades/)): Basic is free with 500 cards, and cards past the cap are hidden; Collector costs $4 a month, "Finance Guru" $8 (the blog calls it "Financer"), Pro $12 and LGS $25. The September post adds Bulk Analyzer, "a new Pro-tier tool for traders and LGS owners", leaves the insurance report "open to all logged-in users", and says "The gate moved to the export actions (Print / CSV / JSON)" (I-43, I-45).
- **Player trading** ([27 April 2026](https://www.echomtg.com/blog/136/trading-just-got-better-on-echomtg/), [safety and thresholds, 29 April 2026](https://www.echomtg.com/blog/167/trading-safety-and-thresholds/)): tradable cards and wants, want-list alerts across all users, proposal, counter and accept, and both sides shipping by mail with tracking. A trader has two open trades until five are completed, ratings are public, and disputes are paused for an admin. Values use TCGplayer's market price. Trading is free up to $50 a trade and paid above: "The free tier is for collecting; the paid tiers are for trading at scale." EchoMTG states: "We don't move money or hold cards" (I-44).

### Other trade and collection tools

| Product                | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Sources                                                                                                                                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SuperSwap** (France) | First released 12 May 2026. Have and want lists shared by link or QR code, "even with someone without the app"; matches with nearby players and the player's group; in-app chat and proposals. Adults only; a GPS position or postcode is snapped to an 8 km grid and others see a rounded distance. Prices come from Cardmarket's public daily price guide. Free, funded by affiliate links, and "a venue, not a party to any transaction". Three printing-strictness levels were added on 3 November 2026 after user requests. Under the developer's post (29 October 2026, 36 points), users in Rouen, the Paris region and a town of 50,000 found few or no players near them (I-44) | [App Store](https://apps.apple.com/fr/app/superswap-%C3%A9change-local/id6760420664), [terms v3, effective 25 September 2026](https://superswap.gg/terms/), [privacy policy v4, 25 September 2026](https://superswap.gg/privacy/), [r/magicfrance, 29 October 2026](https://www.reddit.com/r/magicfrance/comments/1xim9wg/) |
| **Deckerr** (France)   | First released 21 September 2026. Sell, trade and want lists inside a store's player community, with appointments at the store. The developer's post says "no purchase or sale happens in the app" (translated); the App Store page says members "buy, sell and trade" with each other. Free for players; the developer wants stores to fund it (I-44)                                                                                                                                                                                                                                                                                                                                   | [r/magicfrance, 25 September 2026](https://www.reddit.com/r/magicfrance/comments/1wpxrx2/), [App Store](https://apps.apple.com/fr/app/deckerr/id6812036688)                                                                                                                                                                 |
| **CardNexus**          | A free tracker with lists for trades, and Cardmarket and TCGplayer prices. The beta announcement says "our marketplace launches at the end of the year" (translated) (I-44)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | [r/magicfrance, 9 September 2025](https://www.reddit.com/r/magicfrance/comments/1ncdt9q/)                                                                                                                                                                                                                                   |
| **Grimoria**           | "Every card lives in exactly one place at a time": a binder, a deck box or Unassigned. A deck idea links to its deck box, a coloured icon shows drift between them, and a mismatch sheet reconciles the two. A locked box keeps its copies "badged unavailable rather than treated as free stock". Requires an account; no paid tier seen; pages undated (I-43)                                                                                                                                                                                                                                                                                                                          | [Card locations](https://grimoria.app/help/collection/binder-locations), [Deck boxes vs binders](https://grimoria.app/help/collection/decks-vs-binders), [Deck box sync](https://grimoria.app/help/deckbuilder/deckbox-sync)                                                                                                |
| **DeckCheck**          | Web only, with no store app found; its manifest says "Download the DeckCheck app". "Add physical cards to your collection with your camera", with "a higher card-scan limit" for subscribers (I-40). For stores, it gives each submitted list a bracket and compares the live deck with the list that passed: Verified, Changed since check, Outside bracket. Each event page has a printable QR code, and a store account is "free to open"; no pod pairing or check-in is described (I-41)                                                                                                                                                                                             | [manifest](https://deckcheck.co/manifest.json), [support](https://deckcheck.co/support), [for stores, © 2025](https://deckcheck.co/stores)                                                                                                                                                                                  |

### Store tools

- **TopDeck.gg** ([organiser plans, undated](https://topdeck.gg/subscribe)) sells "Swiss, top cut, Commander pods and leagues", "Tournament registration, check-in and decklists" and "Your own page players can follow" for $12 a month or $120 a year, with a 14-day trial; players are free. The page does not say that pods use brackets (I-41).
- **EventLink's limits.** For Commander, "no pairings or match results are required", and Wizards tells stores to "use the Commander Bracket system or your own methods" ([store guide, 18 November 2025](https://wpn.wizards.com/en/news/how-to-run-successful-commander-events-and-grow-your-community)). Casual "Player List Only" events "do not generate pairings"; staff can "Add Guest" by first and last name, which "will be deleted after 24 hours"; and EventLink imports invite lists only for emails tied to a Wizards account ([EventLink guide, 25 March 2024, revised since](https://wpn.wizards.com/en/news/definitive-guide-wizards-eventlink)). Pod pairing was requested on 18 September 2021, and Wizards answered on 4 October 2021 that "each Commander community defines a 'Commander Event' differently, making pairing difficult" ([Companion feedback](https://feedback.wizards.com/forums/929932-companion-feedback/suggestions/44168565-commander-tournaments)) (I-41).

### Selling and price data

- **Bulkwise** ([r/mtgfinance, 20 September 2026](https://www.reddit.com/r/mtgfinance/comments/1wlmh4o/)) imports a ManaBox, Moxfield, Archidekt or Deckbox CSV, prices each card from Scryfall's daily data, shows "what Card Kingdom's buylist would pay vs. market", and "exports a file you can upload straight into Card Kingdom's sell tool". USD only; "Free, no account, no ads"; 41 points and 27 comments (I-45).
- **Card Kingdom** publishes an unauthenticated JSON price list with `price_buy`, `qty_buying`, edition, foil and `scryfall_id` per row, created 9 November 2026 ([price list](https://api.cardkingdom.com/api/v2/pricelist)). No terms of use were found: `/terms` redirects to the home page. Its sell tool takes a CSV whose first four columns are title, edition, foil and quantity, at most 500 unique titles or 5,000 cards, from desktop Chrome or Firefox ([CSV import](https://www.cardkingdom.com/static/csvImport)), and cards not on the buylist are not imported ([CSV import tool, 7 June 2018](https://blog.cardkingdom.com/card-kingdom-csv-import-tool/)) (I-45).
- **Cardmarket** has made a daily price guide file "available to all users" since 28 October 2024 ([announcement](https://news.cardmarket.com/en/FoW/adding-non-singles-and-accessories-to-the-price-guide)), with `trend`, `avg1`, `avg7`, `avg30`, `low` and foil variants per product ID ([price guide file](https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_1.json)). Its terms of use were not found, and the download page returned 403. Its API takes no new applications, and API credentials must not be shared with third-party apps ([API help](https://help.cardmarket.com/en/cardmarket-api)). No documented stock CSV upload was found; sellers enter offers on a bulk listing page ([NeoSatoshi vendor guide, 21 October 2026](https://neosatoshi.com/guides/cardmarket-bulk-upload-csv-import)) (I-45).
- **TCGplayer** sunset its Trade-in/Buylist program on 17 July 2024 ([help article](https://help.tcgplayer.com/hc/en-us/articles/24925325925783-TRADE-IN-BUYLIST-UPDATE-JULY-17-2024), search summary) (I-45).

### Scanning: what the store reviews say

I-40 read the 250 most recent US App Store reviews of three apps through Apple's review feeds ([ManaBox](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1460407674/sortby=mostrecent/json), [Dragon Shield](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1460657155/sortby=mostrecent/json), [TCGplayer](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1247645833/sortby=mostrecent/json)). The keyword counts are the spec's own, not a survey. The ManaBox row repeats the count in [section 10](#what-players-pay-for).

| App           | Window                   | Reviews mentioning "scan" | Reviews at 3 stars or fewer | …of which mention scanning | …of which mention paying |
| ------------- | ------------------------ | ------------------------: | --------------------------: | -------------------------: | -----------------------: |
| ManaBox       | 2024-11-13 to 2026-11-06 |                       109 |                          82 |                         57 |                        9 |
| Dragon Shield | 2020-07-08 to 2026-09-16 |                       139 |                         161 |                         88 |                       47 |
| TCGplayer     | 2026-07-20 to 2026-11-07 |                        75 |                         121 |                         47 |                        2 |

The complaints repeat: sleeved and foil cards ("Sleeved? Don't even think about it", 5 November 2025), the wrong set or printing ("not the correct set", 18 October 2026), and slow confirmation ("At least four clicks to add a single card… Choosing the version every time is exhausting", 27 October 2026). Single scans are free at ManaBox and TCGplayer; Deckbox sells "unlimited mobile scanner additions" ([Premium](https://deckbox.org/premium)), DeckCheck sells a higher scan limit, and Dragon Shield reviewers report bulk scan as a premium feature (I-40).

### The Duel Commander governance split

- mtgdc.info, the committee's former site, says "As of March 3, 2026, Duel Commander is replaced with a more advanced game system called AeonShift" ([home](https://www.mtgdc.info/), [announcements](https://www.mtgdc.info/announcements)) (I-42).
- The Duel Commander Rules Committee's undated situation statement says a former Technical Coordinator took control of its accounts, that mtgdc.info is "No longer official", and that "Only announcements from the collegial Committee are official" ([situation](https://www.duelcommander.org/situation)) (I-42).
- AeonShift is a separate, points-based singleton game, not a Commander variant ([Draftsim, updated 27 July 2026](https://draftsim.com/mtg-duel-commander-banlist/)) (I-42).
- The committee posted a banned-list update on 27 July 2026 and a "No change" announcement on 28 September 2026 on duelcommander.org ([home](https://www.duelcommander.org/), [banned list](https://www.duelcommander.org/banlist/)). The list bans 80 cards in the deck and 27 as commander only, and Scryfall's 27 `restricted:duel` cards match the committee's 27 ([Scryfall search](https://api.scryfall.com/cards/search?q=restricted%3Aduel)) (I-42).

### Chat apps and Discord's rules

- **Otterly MTG** offers `/card`, `/price`, `/rulings`, `/deckbuilder` and trivia, and `/analyzedeck` explains a Moxfield or Archidekt deck against the brackets (top.gg search snippet; the page answered 403). It is a verified Discord app with a donations page and no premium tier, and it reports "242+" servers and "28.2K+" users itself ([website, stamped 9 November 2026](https://otterly-mtg.com), [top.gg](https://top.gg/bot/1460038857427910861)) (I-46).
- **Scryfall's** Discord and Slack bots post Oracle text, images, prices, rulings and legality from inline `[[card]]` syntax and listen to all text channels; they are free ([bots](https://scryfall.com/bots), [Discord bot documentation](https://scryfall.com/docs/discord-bot)). **Commander Spellbook's** MIT-licensed bot searches combos inline and by command, reads message content, and finds combos in decklists from Archidekt, Deckstats, Moxfield, Scryfall and TappedOut ([bot source, last commit 2 November 2026](https://github.com/SpaceCowMedia/commander-spellbook-backend/blob/master/bot/discord/spellbook_discord.py)) (I-46).
- **Discord's premium-apps rule.** Since 7 October 2024, in regions where Premium Apps exist, an app that offers paid features must also sell them through Discord at a price no higher than elsewhere ([Developer Policy, effective 8 July 2024](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy)). The developer receives 85% of payments, less processing fees, until cumulative sales reach $1 million, then 70% ([Premium Apps Payout, edited 19 September 2025](https://support-dev.discord.com/hc/articles/17299902720919)) (I-46).
- **Previews.** Discord does not render SVG preview images, and without `twitter:card` `summary_large_image` an image shows as a small thumbnail ([Link Previews, source changed 6 October 2026](https://docs.discord.com/developers/link-previews/overview)). A verified app is required to pass 100 servers ([How do I get my app verified?, edited 30 August 2024](https://support-dev.discord.com/hc/en-us/articles/23926564536471-How-Do-I-Get-My-App-Verified)) (I-46).

### What follows for the roadmap

The roadmap of 9 November 2026 (evening) adds I-38 to I-46 from these findings and records the defects the same day's audits found. None of them changes a non-goal: [I-40](./specs/i40-installable-app-and-card-scanning.md) asks the owner whether card scanning may leave the list, and I-44 and I-45 stay below the marketplace line.

---

## 12. Deckbuilding across card games (2026-11-11)

### 12.0 Scope and method

Read on 2026-11-10 and 2026-11-11 unless another date is given. Four research notes covered first-party digital deckbuilders, community builders and databases for other trading and living card games, analytics and AI across games, and what players ask for; the I-76 to I-79 specs re-read their sources on 2026-11-11. Several sites refused automated reads: `mtgarena-support.wizards.com`, `hsreplay.net`, `pocket.untapped.gg`, `lorcana.gg` and `marvelsnapzone.com` answered HTTP 403, so Arena patch-note items come from a search index and their publication dates were not read. The Master Duel and Pokémon TCG Pocket auto-build facts come from fan sites. Fabrary, Talishar, Dreamborn and MarvelCDB rendered nothing readable, and no feature is claimed for them. Reddit was read through the Arctic Shift archive or a dated mirror, so scores are snapshots. "Search summary" marks a page known only from a search engine's summary, and "fan source" a community site rather than the publisher. None of these products is a direct competitor. They show what players of Magic's neighbours already expect from a deckbuilder.

### 12.1 Patterns worth stealing

1. **Fill the rest from what the player owns, starting from what they chose, with control and undo.** Hearthstone's "Complete My Deck" fills a partial deck "using only cards from your existing collection" ([Blizzard](https://hearthstone.blizzard.com/en-us/news/22938500/developer-insights-smart-deck-builder), 2019-03-28). Repeated clicks give a different deck only from an empty deck; a partial start always returns the same completion. Marvel Snap's Deck Builder finishes a deck from 0 to 11 chosen cards, "taking your collection into account" ([patch notes](https://marvelsnap.com/?p=31), 2023-12-05), and "The auto deck builder is the best addition to the game in months" reached 304 points ([r/MarvelSnap](https://www.reddit.com/r/MarvelSnap/comments/1997muq/), 2024-01-17). Master Duel's auto-build ([Game8](https://game8.co/games/Yu-Gi-Oh-Master-Duel/archives/483223), 2.1.0, updated 2024-11-07) gained "the ability to Undo and adjust auto build settings" in 2.3.0 ([Master Duel Meta](https://www.masterduelmeta.com/articles/news/may-7-2025/master-duel-leaks/), 2025-05-07); both are fan sources. Pokémon TCG Pocket's auto-build picks from owned cards ([Serebii](https://serebii.net/tcgpocket/themedecks.shtml), [GameWith](https://gamewith.net/pokemon-tcg-pocket/48497), fan sources). The player's picks stay put, and the deck is playable now. A whole deck built for the player is the opposite: under an r/mtg Commander generator, a reply that auto-building skips "the fun, satisfying part of edh" drew 336 points ([snapshot](https://reddit.sentinel-team.org/posts/1r7ab6i/snapshots/2026-02-18T03%3A20%3A00.59355Z), 2026-02-18, of a post from about May 2025). _For us:_ [I-76](roadmap.md#i-76-complete-this-deck-from-my-collection), without the popularity layer Hearthstone uses to order its fill.
2. **Missing becomes one decision per card.** Hearthstone's "Suggest a Card" replaces a missing recipe card "with a card from your collection" ([Blizzard](https://hearthstone.blizzard.com/en-us/blog/20056279), 2016-03-08). Pokémon TCG Live sells missing cards inside its Deck Manager ([known-issues tracker](https://community.pokemon.com/en-us/discussion/23664/pokemon-tcg-live-known-issues-tracker-updated-04-24-26), edited 2026-10-01). In Magic, for contrast, Arena's "Craft All" crafts every missing card with wildcards ([Arena FAQ](https://magic.wizards.com/en/mtgarena/faq)), and Arena prices a Brawl precon against the cards the player owns ([Draftsim](https://draftsim.com/mtg-arena-brawl-precon/), updated 2025-05-19, search summary). _For us:_ each missing card offers an owned substitute, a proxy where the pod allows proxies, or a purchase (I-76, I-06, I-15, I-17).
3. **Constraints at the point of choice, and a budget the table can see.** Arena shows companion-incompatible cards "in red instead of removing them from the card pool" ([patch notes 2026.57.50](https://mtgarena-support.wizards.com/hc/en-us/articles/47748861568916-Patch-Notes-2026-57-50), search-index text, date not read). Gwent keeps a deck-wide provision budget always visible ([CD PROJEKT RED](https://www.playgwent.com/en/news/41252/gwents-design-01-provision), 2022-02-04). Yu-Gi-Oh! Genesys counts points against a cap: "stores can set their cap at 200, 50, or zero points, or any other number they choose" ([Konami](https://yugiohblog.konami.com/2025/genesys/different-point-caps-what-to-expect/), 2025-09-30). arkham.build gives each deck a card pool that restricts search and validation ([v3.5.0](https://github.com/arkham-build/arkham.build/releases/tag/v3.5.0), 2025-08-22). _For us:_ I-37 slice 17's chips in search, I-28's header meter, I-53's caps.
4. **A score that shows its equation, its blind spots, its accuracy and its governance.** Decks of KeyForge shows "base AERC + synergy − antisynergy = SAS" with hoverable terms and warns that it "won't be right about every deck" ([About SAS](https://decksofkeyforge.com/about/sas)); card ratings change through public GitHub issues under a "Do No Harm" rule ([README](https://github.com/CorayThan/decks-of-keyforge), last push 2026-10-31). 17lands, for Magic Limited, states that its IWD metric "slightly emphasizes cards that are good in long games" ([StarCityGames](https://articles.starcitygames.com/2021/03/25/using-17lands-com-as-a-resource-to-improve-at-limited/), 2021-03-25, search summary). Arena's Brawl queue is the counter-example: it pairs decks by a weight players cannot see ([Draftsim](https://draftsim.com/mtg-arena-brawl-weight/), updated 2025-10-11), and on 2026-05-20 Wizards began "to bring player rating back in as a matchmaking factor" ([Wizards](https://magic.wizards.com/en/news/mtg-arena/announcements-may-18-2026)). In Commander, ScrollVault states that always answering Bracket 3 scores 73.9% exact, beside its own 77.1% ([post](https://scrollvault.net/posts/how-scrollvault-bracket-calculator-works.html), 2026-04-07); SpellRack publishes 83.4% on 157 precons, all 26 misses over-predicted ([accuracy](https://spellrack.com/accuracy), "Public benchmark · 2026-11-10"); Nerd Leagues badges each count "exact" or "estimate" ([calculator](https://www.nerdleagues.com/how-it-works/commander-bracket-calculator), updated 2026-08-10). _For us:_ [I-77](roadmap.md#i-77-a-bracket-estimate-players-can-audit).
5. **The table, not the deck, is the unit.** RingsDB "fellowships" group two to four Lord of the Rings decks with one description, comments and exports ([fellowship](https://ringsdb.com/fellowship/view/3786/our-fellowship-for-attack-on-dol-guldur), 2017-12-04; [listing](https://ringsdb.com/fellowships), seen 2026-11-10). Arkham Cards groups decks into campaigns and upgrades them between scenarios ([App Store](https://apps.apple.com/us/app/arkham-cards/id1424000351), v6.3.7). Decks of KeyForge sells "Team Decks" for "$5+ a month" (release 4.18, 2020-04-09). Team rules span decks in Riftbound 2v2 ([rules](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-patch-notes/), 2025-10-24), Flesh and Blood Team Constructed ([TRP §9](https://rules.fabtcg.com/en/trp/09-special-formats/)) and One Piece's team formats ([3-on-3](https://en.onepiece-cardgame.com/pdf/rule_3on3.pdf), 2023-06-08; [2-on-2](https://en.onepiece-cardgame.com/pdf/rule_2on2.pdf), 2025-01-29; search summaries). In Magic, Mythic Tools added playgroups joined by link or QR code in 3.2.0 ([App Store](https://apps.apple.com/us/app/mythic-tools-mtg/id1669698500)), and its reviews talk about the pod more than about deckbuilding ([what players pay for](#what-players-pay-for)). TopDecked's simulator "Supports up to four decks per simulation on the same device" (12.1.0, 2023-11-13, [App Store](https://apps.apple.com/us/app/topdecked-mtg/id1173388234)). _For us:_ [I-79](roadmap.md#i-79-table-sets-decks-built-to-play-together), I-15's pod fit check, I-30's pod pass.
6. **Rules the table chooses, checked as data.** Genesys organisers choose the cap, and an official tabulator prints the list ([event page](https://www.yugioh-card.com/eu/event/yu-gi-oh-genesys/), event of 2025-09-22). NetrunnerDB types each restriction as `banned`, `restricted`, `universal_faction_cost`, `global_penalty` or `points` with a `point_limit` ([API v3](https://api.netrunnerdb.com/api/v3/public/restrictions)). Piltover Archive gives each Riftbound deck a Competitive or Casual ruleset ([update](https://piltoverarchive.com/news/piltover-archive-update-whats-new), 2025-06-22). SW-Unlimited-DB asks for the format at creation, and is built to add "community formats (or even custom ones!)" ([update](https://sw-unlimited-db.com/community/website-update-31-may-2026/), 2026-05-21). arkham.build writes card-pool rules in one query syntax, BuildQL ([v3.8.0](https://github.com/arkham-build/arkham.build/releases/tag/v3.8.0), 2026-01-09). _For us:_ I-53's rule types, I-15, I-41.
7. **Try before you own.** Hearthstone lends eligible new and returning players six decks for seven days, then they keep one ([32.2 patch notes](https://hearthstone.blizzard.com/en-us/news/24198086), 2025-04-24; the seven-day rule from a [fan source](https://www.hearthstonetopdecks.com/free-new-returning-decks-6-loaner-decks-to-choose-from), 2025-03-24), and 33.6 gave every player one free "Ladder Ready" deck ([patch notes](https://hearthstone.blizzard.com/en-us/news/24232759/33-6-patch-notes), 2025-09-29). Pocket's rental decks "can only be used 10 times" ([Serebii](https://serebii.net/tcgpocket/themedecks.shtml), fan source). Shadowverse's Simplified format lets players build "even if you do not own them" ([Cygames](https://shadowverse-wb.com/en/system/cardbattle/deck/)). In Magic, for contrast, Arena gives every player its ten Foundations starter decks ([patch notes 2025.46.20](https://mtgarena-support.wizards.com/hc/en-us/articles/35805365023124-Patch-Notes-2025-46-20), search-index text). _For us:_ I-39 slice 8 with I-17 and I-07, without Pocket's missions.
8. **Start from a card.** Marvel Snap builds a deck "that uses that card" when the player acquires one ([patch notes](https://marvelsnap.com/?p=31), 2023-12-05). Pocket's theme decks are built around a "highlight card" ([Serebii](https://serebii.net/tcgpocket/themedecks.shtml), fan source). _For us:_ I-54's filter and I-18's card-first entry.
9. **An upgrade path is a ledger.** arkham.build links each campaign upgrade to the previous version, records the XP spent and the discounts, offers "Jump to latest version" ([v2.10.2](https://github.com/arkham-build/arkham.build/releases/tag/v2.10.2), 2025-01-19, to [v3.6.0](https://github.com/arkham-build/arkham.build/releases/tag/v3.6.0), 2025-10-21), and filters decks by the XP needed to build them ([v3.1.0](https://github.com/arkham-build/arkham.build/releases/tag/v3.1.0), 2025-06-30). _For us:_ an upgrade ledger in I-17.
10. **Multiplayer outcomes need a fair-share baseline and placements.** cedhstats, for cEDH, measures points per game against a random 25% and pulls small samples toward it with a Beta(1,3) prior ([about](https://cedhstats.org/about)). Flesh and Blood's Ultimate Pit Fight may track elimination order, so "2nd place is the player who lost third" ([TRP §9](https://rules.fabtcg.com/en/trp/09-special-formats/)). Snap.fan shows In Deck, When Drawn and When Played win rates side by side and warns that the "played" figure is confounded ([guide](https://snap.fan/guides/data-analysis-guide/), 2024-04-27). Marvel Snap Zone prints the cube rate beside the win rate ([tier list](https://marvelsnapzone.com/?p=137301), 2026-07-27, search summary). _For us:_ I-34's convention for outcome figures, and elimination order in I-35.
11. **Recipes are refreshed with each release.** Hearthstone has offered three recipes per class since 2016, each themed recipe explaining a playstyle ([Blizzard](https://hearthstone.blizzard.com/en-us/blog/20056279), 2016-03-08), and refreshed all of them in 35.0 ([patch notes](https://hearthstone.blizzard.com/news/24267727/35-0-patch-notes), 2026-03-09). _For us:_ I-68's starting skeletons, kept current through I-73's release playbook.
12. **Commander-like formats are spreading.** Star Wars: Unlimited's Twin Suns is a three-to-four-player format with two leaders, and its guide gives advice on table politics ([Twin Suns 101](https://starwarsunlimited.com/articles/twin-suns-101), 2026-05-28). Lorcana's Coconut open beta is a three-to-four-player format with leaders picked in the official app ([games.gg](https://games.gg/news/disney-lorcana-coconut-format-official-rules/), 2026-07-29). Flesh and Blood's Ultimate Pit Fight plays in pods of four. One Piece stays "a two-player competitive game" with team formats ([comprehensive rules](https://en.onepiece-cardgame.com/pdf/rule_comprehensive.pdf), search summary). _For us:_ Commander's lead in free-for-all deckbuilding is real but no longer unique, and politics guidance now ships with other games' formats.

### 12.2 What we decline

Each of these is ruled out by a named non-goal:

- **AI opponents** (Pokémon TCG Live's Test Deck AI, Legends of Runeterra's Path of Champions, the Pokémon TCG AI Battle Challenge): "Do not add an AI opponent or a full Magic rules engine under I-21".
- **Tier lists and power bands** (Untapped.gg for Pocket, Master Duel Meta): "Do not copy EDHREC's popularity rankings".
- **Per-card outcome statistics** (17lands, HSReplay, Marvel Snap Zone's pair reports): I-35's non-goal on card-level game data.
- **Sealed pools and fan-made content packs** (arkham.build): the cube and custom-card creator non-goals.
- **Paid early access to new-set scores, and deck sales** (Decks of KeyForge): "Do not paywall … the evidence the product shows", and the marketplace non-goal (I-33).
- **Missions and rewards** (Pokémon TCG Pocket): I-39 7.4.

### 12.3 Non-Magic products reviewed

Read on 2026-11-10 and 2026-11-11. Dates in the table are each source's own; every source is listed under "Added 11 November 2026" at the end of this document.

| Product                                                         | Game                  | Kind                                 | Read (date)                                                                                                                               | What it shows                                                                                                                                    | Where it lands for us                                                                                | Declined part                                     |
| --------------------------------------------------------------- | --------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Hearthstone (Blizzard)                                          | Hearthstone           | First-party client                   | Developer post 2019-03-28; recipes 2016-03-08; deck importing 2017-06-01; patches 32.2 (2025-04-24), 33.6 (2025-09-29), 35.0 (2026-03-09) | Complete My Deck from the collection, with a curve-aware back-fill; recipes with playstyles; Suggest a Card; copied-list detection; loaner decks | I-76, I-06, I-68, I-39, I-17                                                                         | The popularity "meta layer" as the default order  |
| HSReplay; Firestone                                             | Hearthstone           | Trackers                             | Mulligan data 2020-07-23; Firestone wiki edited 2026-04-10                                                                                | Paid mulligan data; premium as an allowance above a free tier                                                                                    | I-31, I-30 (confirms)                                                                                | Per-card data needs client logs                   |
| Marvel Snap (Second Dinner)                                     | Marvel Snap           | First-party client                   | Patch notes 2023-12-05 and 2026-01-06                                                                                                     | Build from a new card; finish 0–11 chosen cards from the collection; deck preview from the carousel                                              | I-76, I-18, I-54, I-04                                                                               | —                                                 |
| Snap.fan; Marvel Snap Zone                                      | Marvel Snap           | Analytics                            | Guide 2024-04-27; tier list 2026-07-27 (search summary)                                                                                   | Conditioning views and confounding warnings; cube rate beside win rate; submitted decks only                                                     | I-34, I-35                                                                                           | Pair statistics by outcome (card-level data)      |
| Yu-Gi-Oh! Master Duel (Konami)                                  | Yu-Gi-Oh!             | First-party client                   | 2.1.0 (2024-10-31, 2024-11-07, fan sources); 2.3.0 (2025-05-07); WCS team rules (2025-07-29)                                              | Auto-build in two modes, then Undo and settings; Don't Dismantle; Desired Finish budget; team copy caps with Shared Cards                        | I-76, I-43 (I-45 keep marks already cover Don't Dismantle)                                           | —                                                 |
| Yu-Gi-Oh! Genesys (Konami)                                      | Yu-Gi-Oh!             | Official format                      | Blog 2025-09-30; event page 2025-09-22                                                                                                    | A points format with a cap stores choose, and an official tabulator                                                                              | I-53, I-15, I-41                                                                                     | —                                                 |
| YGOPRODeck; Master Duel Meta                                    | Yu-Gi-Oh!             | Community databases                  | Search summaries, seen 2026-11-10; card usage 2026-08-05                                                                                  | Ban lists by date; site usage beside official statistics                                                                                         | I-48, I-09 (confirm)                                                                                 | Power bands and tier lists                        |
| Pokémon TCG Pocket                                              | Pokémon               | First-party client                   | Serebii and GameWith (fan sources), seen 2026-11-10; 2D codes 2026-07-29                                                                  | Auto-build from owned cards; theme decks around a highlight card; rental decks; 2D share codes                                                   | I-76, I-54, I-39, I-50                                                                               | Missions and rewards (I-39 7.4)                   |
| Pokémon TCG Live                                                | Pokémon               | First-party client                   | Known-issues tracker, edited 2026-10-01 (2026-04-24 text via search index)                                                                | Unmatched import lines kept apart; Owned and Rarest Owned import; buying in the Deck Manager                                                     | I-57, I-06 (confirm)                                                                                 | Test Deck AI (AI opponent)                        |
| Limitless TCG, Play Limitless, Limitless Labs                   | Pokémon and others    | Community and organiser              | Tools, docs and Labs event 0070 (2026-06-12 to 14), seen 2026-11-10                                                                       | "Open in Builder" on tournament lists; decklist submission; deck categorization rules by API; matchups with no minimum sample (counter-example)  | I-72, I-29, I-54, I-34                                                                               | —                                                 |
| DeckSense                                                       | Pokémon               | AI app                               | App Store 1.0.10, 2026-09-05                                                                                                              | Rotation and ban alerts; suggestions from tournament win rates                                                                                   | I-48 (confirms)                                                                                      | Win-rate suggestions (no casual data)             |
| Pokémon TCG AI Battle Challenge                                 | Pokémon               | Publisher contest                    | Official site, seen 2026-11-10                                                                                                            | AI agents that play the game, judged on deck design and stability                                                                                | —                                                                                                    | AI opponents                                      |
| Shadowverse: Worlds Beyond (Cygames)                            | Shadowverse           | First-party client and web portal    | System pages ©2025; quiz event 2025-12-29 to 2026-01-13                                                                                   | Web Deck Portal; temporary saves of 1–50 cards; a Simplified format; a deck-type quiz                                                            | I-01 (covered), I-54 (visible filters only)                                                          | A quiz with hidden mapping; giveaways for sharing |
| Gwent (CD PROJEKT RED)                                          | Gwent                 | First-party client                   | Design post 2022-02-04                                                                                                                    | A deck-wide provision budget, always visible                                                                                                     | I-28 header meter                                                                                    | —                                                 |
| Legends of Runeterra (Riot)                                     | Legends of Runeterra  | First-party client                   | LoRDeckCodes repository (created 2019-10-09; versions to 2022-05-25); Path of Champions 2022-12-16                                        | A versioned, open deck code                                                                                                                      | I-50 slice 0 (confirms)                                                                              | Path of Champions (PvE)                           |
| arkham.build                                                    | Arkham Horror LCG     | Community builder                    | Releases v1.6.3 (2024-09-15) to v4.3.0 (2026-10-30)                                                                                       | Upgrade ledger; deck environments; BuildQL; taboo pinning with the original scan; guides you can build                                           | I-17, I-16, I-53, I-48, I-75                                                                         | Sealed pools; fan-made content                    |
| Arkham Cards                                                    | Arkham Horror LCG     | App                                  | App Store 6.3.7, seen 2026-11-10                                                                                                          | Decks grouped into campaigns with results and upgrades                                                                                           | I-79; narrows I-35's claim that no tracker ties a result to a deck version                           | —                                                 |
| RingsDB; DragnCards                                             | Lord of the Rings LCG | Community database; online table     | Fellowships 2017-12-04 and 2023-08-15; listing seen 2026-11-10                                                                            | Fellowships of two to four decks, published, commented and opened at a table together                                                            | I-79, I-50                                                                                           | —                                                 |
| NetrunnerDB                                                     | Netrunner             | Community database and API           | API v3, seen 2026-11-10; decklist published 2018-07-05                                                                                    | Dated snapshots and typed restrictions; a legality banner on old lists; derived-from and inspiration links                                       | I-53, I-48 (a legality banner already exists outside Magic), I-08                                    | —                                                 |
| Decks of KeyForge                                               | KeyForge              | Community database                   | About SAS and releases 3.x to 7.9 (7.9 dated 2026-05-20); README pushed 2026-10-31                                                        | The score as an equation, stated limits, public governance; theoretical decks; Team Decks                                                        | I-77, I-30                                                                                           | Paid preview scores; deck sales                   |
| SW-Unlimited-DB; Karabast                                       | Star Wars: Unlimited  | Community builder; open-source table | Update 2026-05-21; PR #2390 merged 2026-09-22                                                                                             | Format at creation and community formats; Twin Suns support                                                                                      | I-42, I-53, I-50                                                                                     | —                                                 |
| Star Wars: Unlimited (Asmodee)                                  | Star Wars: Unlimited  | Official format                      | "Twin Suns 101", 2026-05-28                                                                                                               | A 3–4 player format with two leaders and politics advice                                                                                         | Landscape context                                                                                    | —                                                 |
| Piltover Archive; riftbound.gg; Riftbound Companion             | Riftbound             | Community builders                   | Update 2025-06-22; guide 2025-07-05; feedback board seen 2026-11-10                                                                       | A Competitive or Casual ruleset per deck; "calculate runes"; public decks sorted by "Collection"                                                 | I-15, I-58, I-75                                                                                     | —                                                 |
| Riftbound core rules (Riot)                                     | Riftbound             | Official rules                       | Patch notes 2025-10-24                                                                                                                    | 2v2 rules that span the allies' decks                                                                                                            | I-53, I-79                                                                                           | —                                                 |
| Flesh and Blood (Legend Story Studios)                          | Flesh and Blood       | Official rules and tools             | TRP §9, seen 2026-11-10; GEM Deck Builder (search summary)                                                                                | Ultimate Pit Fight placements; Team Constructed; list registration by import                                                                     | I-35, I-53, I-41                                                                                     | —                                                 |
| FABREC (Space Cow Media)                                        | Flesh and Blood       | Recommendation site                  | Launch 2022-11-16                                                                                                                         | EDHREC's owner expanding across games                                                                                                            | Landscape context ([how the references grew](#how-the-references-grew))                              | —                                                 |
| Disney Lorcana: Coconut (Ravensburger); inkDecks; Inkborn Forge | Lorcana               | Official format; community tools     | games.gg 2026-07-29; inkDecks (search summary); Inkborn Forge 2026-08-13                                                                  | A 3–4 player beta; meta grouped by 30-day window; paid deck insights with an estimated win turn                                                  | Landscape context; I-34; I-30 and I-65 (paid probability and win-turn analysis exists outside Magic) | —                                                 |
| lorcana.gg; onepiece.gg; an OPTCG database                      | Lorcana; One Piece    | Analytics                            | Search summaries, seen 2026-11-10                                                                                                         | Weekly meta share; matchup confidence; Bayesian-adjusted win rates                                                                               | I-34 shrinkage                                                                                       | Tier lists                                        |
| One Piece Card Game (Bandai)                                    | One Piece             | Official rules                       | Rules PDFs (search summary)                                                                                                               | Two-player only; team formats cap copies across decks                                                                                            | Landscape context; I-53                                                                              | —                                                 |
| Curiosa (Sorcery: Contested Realm)                              | Sorcery               | Official builder and rules Codex     | News 2025-12-05                                                                                                                           | Rules reference inside the builder                                                                                                               | I-47 (confirms)                                                                                      | —                                                 |
| Altered (Equinox)                                               | Altered               | Publisher app                        | Q&A (search summary); GamingTrend 2026-09-12                                                                                              | A collection held only in the publisher's app, discontinued early 2026                                                                           | I-38 export, I-62 (confirms portability)                                                             | —                                                 |
| Duel Deck Studio (`ygo-ai-bench`)                               | Yu-Gi-Oh!             | Hobby builder                        | GitHub, created 2026-04-30                                                                                                                | An agent bridge with validate and a seeded hand simulator                                                                                        | I-22                                                                                                 | —                                                 |

**Not verified, so not claimed:** Fabrary, Talishar and FaB DB; Dreamborn.ink, Lorcana.gg's deck builder and Lorcanito; MarvelCDB; Digimon, Grand Archive and Gundam builders; Duelingbook; Moxfield's Sorcery site.

### 12.4 What follows for the roadmap

The roadmap of 11 November 2026 adds four initiatives: [I-76](roadmap.md#i-76-complete-this-deck-from-my-collection) (complete this deck from my collection), [I-77](roadmap.md#i-77-a-bracket-estimate-players-can-audit) (a bracket estimate players can audit), [I-78](roadmap.md#i-78-what-this-deck-does-to-the-table) (what this deck does to the table) and [I-79](roadmap.md#i-79-table-sets-decks-built-to-play-together) (table sets: decks built to play together). It adds sixty scope items to thirty-one existing initiatives, and applies nineteen research corrections and six status corrections from the same pass; the corrections to this document are marked in sections 1, 8 and 10. What other card games teach is not new categories but four habits: finish a deck from the collection, show constraints at the moment of choice, show how an estimate is made, and treat the table as the unit. None of it needs a model.

---

## 13. A twelfth pass on Commander tools (2026-11-11)

Read on 11 November 2026, after I-14 through I-79 were already on `dev` (`a3250bfa`). The pass looked for jobs the roadmap did not yet own. It did not sign in to Moxfield, Archidekt, SpellTable or Convoke. Vendor counts below are the vendor's, not measurements of this product. Reddit posts are dated testimony.

### What was checked

- EDHREC's changelog of 6 November 2026: bracket histograms, a tag cloud, bracket filters on Top Cards, Game Changers, Staples and Mana Rocks, and card names kept over images on mobile ([changelog](https://edhrec.com/articles/changelog-big-performance-upgrades)). Section 3 already records that pass. Nothing in it opens a new data product.
- Archidekt's feature board ([features](https://archidekt.com/features)). The open votes read that day, with the point totals the page showed: cube or large lists 507, prefer owned printings 367, subcategories 240, import into owned editions 217, custom card art 207, non-English printings 140, leave some tags out of the price 73, embeds 54, custom format legality 56, deck win tracking 41, custom banlists 29, hide maybeboard contents 27. The board does not print a year on those dates. Cube and custom cards stay non-goals. Subcategories, owned printings, non-English printings, embeds, banlists and win tracking are already I-37, I-57, I-37 slice 12, I-36, I-15 and I-35.
- Print shops. [MPC Autofill](https://mpcfill.com/) and its [overview](https://github.com/chilli-axe/mpc-autofill/wiki/Overview) take a pasted list and an XML of images. Scryfall's printing FAQ still says it will not print proxies. The in-app sheet can embed Scryfall art (`src/lib/deck/proxy.ts`, `includeCardArt` defaulting to true). The new work is a name file and a text default, [I-80](roadmap.md#i-80-a-proxy-file-a-print-shop-can-read).
- Playgroup, updated 6 November 2026, describes Sparring as phantom opponents drawn from 21,480 interaction spells across 6,934 of its games ([how sparring works](https://playgroup.gg/playgroup-live/how-sparring-works)). That is their log. It is evidence for the scripted-interaction decision already on I-07, not a dataset this product can rerun. A review of the player's own goldfish logs is [I-81](roadmap.md#i-81-a-review-of-the-goldfish-sessions-you-recorded).
- Wizards, 11 February 2025 and 21 October 2025: brackets exist to start a pregame conversation ([introducing brackets](https://magic.wizards.com/en/news/announcements/introducing-commander-brackets-beta), [update](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025)). The sheet is I-15. The walkthrough is [I-88](roadmap.md#i-88-a-pre-game-script-that-fills-the-rule-0-sheet).
- Cardsphere's CSV guide, sample file and buylist warning, and the changelog line of 17 October 2025 on Scryfall IDs ([guide](https://blog.cardsphere.com/how-to-use-csv-files-on-cardsphere/), [sample](https://www.cardsphere.com/static/cardsphere-import-sample.csv), [buylist](https://blog.cardsphere.com/how-to-create-and-manage-a-buylist-on-cardsphere/), [changelog](https://www.cardsphere.com/changelog)). The file this product would emit is [I-90](roadmap.md#i-90-a-cardsphere-file-you-upload-yourself). It does not open an account or set an offer.
- The cEDH Decklist Database submit page ([submit](https://cedh-decklist-database.com/submit)). It requires a Moxfield URL and mentions an expected win rate of around 25%. [I-98](roadmap.md#i-98-a-cedh-checklist-that-does-not-claim-a-win-rate) quotes the checks this product can make and does not compute that rate. I-09's block on match win rates stands.
- ManaBox's deck FAQ on marking proxies ([FAQ](https://manabox.app/guides/decks/faq/)) and version 4.2.0's signed cards ([r/ManaBoxApp](https://www.reddit.com/r/ManaBoxApp/comments/1wjmzzi/), 2026-09-18). Condition is [I-89](roadmap.md#i-89-the-condition-of-a-physical-copy). Proxy marks stay on I-06.
- Webcam tables. A TappedOut forum post on 30 July 2026 says SpellTable and Convoke import Moxfield and Archidekt lists ([thread](https://tappedout.net/mtg-forum/tappedout/import-deck-support-for-spelltable/)). An EDHMat comparison, read on 11 November 2026 as a search result, says SpellTable does not need a list because the cards are physical ([comparison](https://edhmat.com/vs/spelltable)). Neither page was confirmed inside those products. No paste format is specified. I-50 keeps the export contract.
- Natural-language search. Pull request #1369 is open and not on `dev`. I-14 is unchanged by this pass.

### Where the new initiatives sit

The roadmap's twelfth pass adds I-80 through I-98. Seven are Next only in the sense that they are small and unblocked or blocked by one slice: I-86, I-88, I-91, I-92, I-95, I-96 and I-97. They do not move ahead of backups, the copilot or the editor. The rest are Later. None is a score, a marketplace, a life counter, a cube or a custom card.

### Folded back into an existing initiative

| Finding                                                              | Where it went                                            |
| -------------------------------------------------------------------- | -------------------------------------------------------- |
| Archidekt subcategories, 240 points                                  | Already I-37, added 2026-11-11                           |
| Non-English printings, 140 points                                    | I-37 slice 12 already stores language. I-11 points at it |
| Leave tagged cards out of the price, 73 points                       | I-06                                                     |
| Hide the Considering board, 27 points                                | I-08, not scheduled                                      |
| Scryfall id on a pasted line                                         | I-10                                                     |
| Commander damage (CR 903.10a) and table designations in the goldfish | I-07                                                     |
| A calendar file for a pod night                                      | I-15                                                     |
| EDHREC cuts beside recommendations                                   | I-09, a one-point comment on r/Moxfield, 2026-09-29      |
| Card notes shown on the public page                                  | I-08, after notes save                                   |
| Cube, 507 points, and custom cards                                   | Non-goals, unchanged                                     |

---

## 14. A thirteenth pass: piloting, coherence and collecting (2026-11-12)

Read on 12 November 2026, after I-80 through I-98 were on `dev` (`db3d45fb`, #1404). The pass asked which jobs a player and a collector still do on paper: remembering what a deck asks at each step of the turn, finding the cards in a list that undo each other, and tracking a collecting goal that is not a set. It did not sign in to any site. Reddit posts are dated testimony; "search summary" marks a page known only from a search engine's summary.

### What was checked

- Wizards' two bracket pages. The beta announcement of 11 February 2025 says Exhibition games "are likely to go long and end slowly" and that "extra-turn spells take a ton of time away from other players"; the update of 21 October 2025 says "length of game is an important factor" and sets "at least nine turns" (Exhibition) down to "at least four" (Optimized) ([beta](https://magic.wizards.com/en/news/announcements/introducing-commander-brackets-beta), [update](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025)). Game length is official language; no tool read measures what a deck asks of its pilot. That is [I-99](specs/i99-a-pilot-sheet-and-how-heavy-this-deck-is-to-pilot.md).
- EDHREC's advice column of 9 September 2026 answers a letter about "a poorly piloted trigger-heavy deck that eats up 80% of time during a game" and suggests "a turn timer and setting a limit"; its column of 22 December 2025 lists the mechanics players fail to track ([big turn](https://edhrec.com/articles/am-i-the-bolas-big-turn-for-me-but-not-for-thee/), [tracking](https://edhrec.com/articles/the-top-5-most-annoying-cards-mechanics-to-track-in-commander)). A judge's per-set guide lists triggers that "upgrade to a Warning when missed" ([guide](https://blogs.magicjudges.org/rules/2026/03/08/magic-the-gathering-teenage-mutant-ninja-turtles-missed-triggers-guide/), 8 March 2026). r/EDH: a chess clock built after "an 11-hour cEDH match" (593 points, 28 May 2025) and a turn-timer PSA (530 points, 24 March 2025). I-99's sheet lists the triggers by step; the timer stays a non-goal.
- The free Commander analysers. Rate My Decks (12 factors, "generated by deterministic heuristic rules, not AI"), ScryCheck (five vectors, "Every point is traceable") and EDHTuner (v0.250.0, 11 November 2026; goldfish speed and swaps) measure power and speed. None measures pilot load or flags a card that works against its owner ([Rate My Decks](https://ratemydecks.com/en), [ScryCheck](https://scrycheck.com/), [EDHTuner](https://edhtuner.com/)).
- MTG EDH's "Card Synergies" page: "Flag anti-synergy where cards fight your commander, your packages, or your own win condition", with no method, rule, certainty or price shown ([page](https://mtgedh.com/card-synergies/)). EDHREC's Lift article of 15 December 2025 defines a score below 1 as cards that "co-occur less often than random", a statistic over other people's decks, not a rule ([article](https://edhrec.com/articles/from-synergy-to-lift-the-math-behind-edhrecs-new-era)). The deterministic version, with the count of the owner's own cards hit and a question rather than a verdict, is [I-100](specs/i100-cards-that-work-against-each-other.md). An Arctic Shift title search of r/EDH for "nonbo" timed out on every attempt, so I-100's player voice is low evidence.
- ManaBox's Collector mode and import guide: completion by set and subsets, sorted by "Percentage of completion"; import columns for "Purchase price", "Purchase currency", "Misprint" and "Altered" ([collector mode](https://manabox.app/guides/collection/collector-mode/), [import](https://manabox.app/guides/collection/import-export/)). Pokémon trackers count "master sets" and PSA runs a ranked registry (search summaries). Two reprint counts for Lightning Bolt the same day, 38 "unique set printings" on one site and 71 by Scryfall's `unique:prints` ([most reprinted](https://casualplaneswalker.com/reprints/most-reprinted/)), show that a goal must state its counting rule. The goal that is not a set is [I-101](specs/i101-collecting-goals-beyond-a-set.md), Later behind a demand gate; the purchase price and the two flags are folded below.
- Oracle phrasings counted on Scryfall, Commander-legal, 12 November 2026: "at the beginning of your upkeep" 845, "at the beginning of your end step" 466, "search your library" 877, "for each" 1,681, "each opponent" 996, "destroy all creatures" 99, "nonbasic land" 71, "don't cause abilities to trigger" 6. Each appears with its query in the spec that uses it.

### Where the new initiatives sit

The roadmap's thirteenth pass adds I-99 to I-101. I-99 and I-100 are Next after the numbered Next band, as the twelfth pass's seven Next items are, and both wait for I-65 slice 1's clause module; I-100 also waits for I-78 slice 1. I-101 is Later (2027) behind I-26's import, I-67's printing tables and a demand gate on the product's own collection counts. None is a timer, a score, a cut, a registry, a set gallery or a marketplace, and none is paid.

### Folded back into an existing initiative

| Finding                                                                                                                                                                                                                                 | Where it went                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| A game's length in minutes, which Playgroup.gg logs and I-99 would later check its band against                                                                                                                                         | I-35: `PodGame.durationMinutes?`, optional                                                    |
| A purchase price and its currency per copy, which ManaBox exports and Mana Pool reads ([support](https://support.manapool.com/hc/en-us/articles/21894301054487))                                                                        | I-06's row, read by I-26's ManaBox preset, I-45's seller files and I-59's value over time     |
| Misprint and altered flags, which ManaBox exports                                                                                                                                                                                       | I-89, beside the signed flag                                                                  |
| A Cardmarket purchases file as a collection source: third-party tools read one ([mkmcsv](https://github.com/demogorgon1/mkmcsv), [Grimoria](https://grimoria.app/help/collection/purchase-checker)); Cardmarket's own help was not read | I-26's source register, to verify                                                             |
| A printed decklist registration sheet, which Duel Commander organisers produce for events ([example](https://unityleague.gg/decklists/91701bb5-a8a1-4ed4-b0fb-02c8a47e429a/pdf), December 2025)                                         | I-50 as an export target, with I-42's variants                                                |
| A deck's standing rules (a budget cap, no infinite combos, a custom banlist) checked in the editor; Archidekt's board scores custom legality at 56 and custom banlists at 29 (read 2026-11-11, section 13)                              | I-53's rule types attached to one deck                                                        |
| A collection overview beside the deck statistics, and decks ordered by last played from the game log                                                                                                                                    | I-60                                                                                          |
| Set completion on its own; a deck code; a pod's group order to one seller; a returning-player digest; a large-print text sheet                                                                                                          | Not promoted: ManaBox's job, or no source showed demand, or I-101 covers the collector's part |

---

## 15. A fourteenth pass: notes that landed after the thirteenth (2026-11-14)

Read on 14 November 2026, on `dev` at `2f24f2c1`. The pass looked for public notes dated after the thirteenth pass, and for changelog and feedback pages that pass had not cited. It did not sign in to any site. Reddit posts are dated testimony returned by Arctic Shift; `reddit.com` itself answered HTTP 403. Where a page returned only a title, this section says so.

### What was checked

- Archidekt's development update "Collection completion & more", created 2026-11-12 at 21:34:18 UTC, after the thirteenth pass had closed ([news 28409148](https://archidekt.com/news/28409148)). The body was read from the page. It ships collection completion for up to eight sets at once, with a foil control, unique cards against all printings, searches for collected and uncollected printings, pies by rarity, type and colour, a value chart by vendor, and a buy button that exports the uncollected cards. The same note adds a mobile list view with a swipe to category, printings and Oracle text; a mobile playtester rework; "Play card & shuffle" as an alphabetical library list with basic lands separated and multi-select; collapsible category headers; fifteen colour themes for patrons at 2 USD a month or 20 USD a year, with a preview that resets for everyone else; mana symbols typed as `{W}` and the other four symbols in a folder name; more exports on each comparison section; colour tags from the card menu; playtesting a deck snapshot; text alignment in the primer editor; a followers and following list; a repainted card page; and Cardsphere as a price source and a buy or sell export. Six comments were read. Timbob (2026-11-13) owns a complete Portal set except the alternate Chinese-art printings and is shown 199 of 200 unique cards. Jimnah (2026-11-12) wants a photo of a signed card without making a custom card, so EDHREC still recognises the list. montyjeremy777 (2026-11-13) wants one deck's sort to stay put when another deck is sorted differently. Not_Too_Happy asked for a colour filter on a comparison. Schw4rztee asked for a colour identity on custom cards. The counting rule, the sort, the comparison filter, the signed photo and the playtester behaviours go to the initiatives below. The card page, the colour themes as a product, custom-card identity and a followers ranking do not.
- EDHREC's changelog category ([category](https://edhrec.com/articles/category/changelog)). The newest entry is still "Big Performance Upgrades" of 6 November 2026, already in section 3. No newer changelog was on the page.
- Scryfall's blog index ([blog](https://scryfall.com/blog)). The newest post is still "New WebP images + JPEG Deprecations" of 14 October 2026, already on I-05 and I-67. No newer post was on the index.
- Wizards' announcements archive ([archive](https://magic.wizards.com/en/news/announcements)). The visible list began with competitive play in 2027, a Netflix series, a Star Trek artist-credit statement, a Star Trek update bulletin, Extra Life for 2026, the Star Trek Commander decklists, and a Secret Lair drop of 9 November 2026. No Commander bracket update and no banned-and-restricted article sat in that list. The 12 October 2026 banned-and-restricted announcement, already cited by I-73, was fetched again: it prints "Next announcement: November 30, 2026", and the fetched text does not contain the word Commander ([announcement](https://magic.wizards.com/en/news/announcements/banned-and-restricted-october-12-2026)). No new rules version follows from this pass.
- Moxfield's feedback board ([board](https://moxfield.nolt.io/)). The first screen, read the same day, led with a request to put type and subtype counts back on the new editor's lower ribbon before "the January 1st, 2027 launch" ([2749](https://moxfield.nolt.io/2749), Tobes) and a request to put "switch printing" and "make foil / nonfoil" back on the card's first menu ([2748](https://moxfield.nolt.io/2748), IdesHatred). Neither returned page printed a vote total, so none is stated. The January date is the poster's, not a Moxfield announcement read elsewhere.
- ManaBox's US App Store listing was opened again ([listing](https://apps.apple.com/us/app/manabox-mtg/id1460407674)). The newest version line is still 4.3.0 of 3 November 2026, already cited. It is not a new source. Its note that collector mode no longer clears a search is recorded on I-101 because the earlier citation did not use that sentence.
- Mana Grove, a Commander builder, on its own site. The home page and the pricing page were read ([home](https://themanagrove.com/), [pricing](https://themanagrove.com/pricing)). Prices are stated in CAD, EUR, GBP and USD. Starter is 3.99 CAD or 3.99 USD a month before tax, 2.99 EUR or 2.99 GBP a month with VAT included, and a year is twelve months for the price of ten. The free plan includes the deck builder, legality checks and mana statistics, with 20 Grover messages, 100 Scry searches, 10 Tutor recommendations and 10 combo detections a month, 10 saved decks and a 1,000-card collection. Collection statistics and live collaboration start on Starter. A downgrade does not delete decks or cards already saved; it blocks new ones past the limit. The Grover page, updated 2026-11-11, says a refinement shows the proposed changes before they are applied, that legality checks belong to the deck builder, that a rules answer is a starting point and cites a rule number when it looks one up, and that the free bracket checker reports the lowest bracket the cards point to, from 2 to 4, with the cards behind it, without a model ([Grover](https://themanagrove.com/ai-deck-builder)). It also says Grover does not draft from the collection. PeerPush listed the product on 14 November 2026 and a comment there said a sign-in gate blocked the builder ([listing](https://peerpush.com/p/mana-grove)); the product pages above were readable without an account. The directory's "/bracket" Discord claim is not repeated on the Grover page, which says the Discord app brings Scry.
- EDHcheck's updates index ([updates](https://edhcheck.com/updates/)) and two articles of 8 November 2026. Budget Alternatives finds up to six cheaper Commander-legal cards that share Scryfall Tagger tags, inside the original card's colour identity, costing at most 40 percent of the original, at least 2 USD less and no more than 10 USD, using the cheapest paper printing, refreshed every week. A single card at 3 USD or more is free to search. Pasting a whole deck and summing the cheapest swap is Pro ([article](https://edhcheck.com/updates/budget-alternatives/)). The mana article says a modal double-faced card with a land on the back now counts as a land in the opening hand, a card that only transforms into a land does not, a bounce land is not played when it cannot stay, and Selvala, Explorer Returned's mana is estimated by treating opponents' top cards as nonlands as often as the deck's own. It reports, as its own measurement, that on 835 public decks with one such double-faced card, openers with two or more lands rose in 341 and the on-curve cast rate rose in 247, and that one EDHREC Selvala list moved from turn 9 to turn 8 ([article](https://edhcheck.com/updates/double-faced-lands-and-deck-builder-fixes/)). Those figures are theirs. The other update bodies on the index, including collection import, deck-page printings, the Turn Clock and the pack simulator, were not opened.
- Arctic Shift, r/EDH, posts created after 2026-11-12, fifty returned. The highest score on that page was 21, on "What's the craziest and/or nastiest thing your deck can do?" (122 comments). That is not the bar earlier passes used for a player-voice citation, and the thread is not about a tool. Two on-topic posts were read anyway and labelled with their scores: "Is this bracket 3?" (7 points, 46 comments, 2026-11-14), a deck called a low Bracket 3 whose owner had not mentioned Urza, Lord High Artificer or Thassa's Oracle ([thread](https://www.reddit.com/r/EDH/comments/1xw8r3w/is_this_bracket_3/)), and a 1-point post the same day about kitchen-table 1v1 and sideboards ([thread](https://www.reddit.com/r/EDH/comments/1xway85/for_1v1_games_do_you_have_specific_decks_or_use_a/)).
- Arctic Shift, r/CompetitiveEDH, posts created after 2026-11-01, filtered to a score of 25 or more. "B4 to Fringe cEDH to cEDH" (76 points, 149 comments, 2026-11-12) argues whether the strongest deck that is not aimed at a tournament is still Bracket 4 ([thread](https://www.reddit.com/r/CompetitiveEDH/comments/1xu3orb/b4_to_fringe_cedh_to_cedh/)). "How needed are the reserved list mana rocks/lands for a CEDH deck?" (33 points, 76 comments, 2026-11-09) asks whether a K'rrik list performs without the zero-mana and one-mana rocks a Moxfield list runs ([thread](https://www.reddit.com/r/CompetitiveEDH/comments/1xs48i9/how_needed_are_the_reserved_list_mana_rockslands/)). Card-evaluation threads from the same page, including new legends, were not product gaps.
- Commander Spellbook's home page ([home](https://commanderspellbook.com/)). The fetch returned the title and a preview image, and no changelog. The salt score of 9 October 2026 stays the Spellbook feature already on I-78. No newer Spellbook note was found.
- Scryfall's named-card endpoint, eight cards from Mana Grove's published Bracket 2 example, read 2026-11-14 with a named User-Agent. `game_changer` was false for Deadly Rollick, Toxic Deluge, Swords to Plowshares, Anguished Unmaking, Damn, Generous Gift, Path to Exile and Feed the Swarm, and each was legal in Commander. That check does not audit the rest of the example list.

### Where the new initiatives sit

The fourteenth pass adds no initiative number. Every job in the notes already has a file. No glance row was added. No hard dependency was added: each enrichment reads an initiative that already exists, and none of them waits on a slice that did not already wait.

### Folded back into an existing initiative

| Finding                                                                                                                                                | Where it went                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Set completion with a stated counting rule, foil against non-foil, and the Portal 199-of-200 case                                                      | I-101. Archidekt's cap of eight sets is theirs. This product still imposes no count limit                                                                                                                                                                                                                          |
| A buy button on the uncollected cards, and Cardsphere as a price a player can choose                                                                   | I-32 for the handoff, which still does not take payment. I-96 labels any third amount and does not convert it. I-90 still only writes a file the player uploads                                                                                                                                                    |
| Mobile list swipe, a sort that belongs to one deck, type counts that are not hover-only, primer alignment                                              | I-37                                                                                                                                                                                                                                                                                                               |
| Mana symbols in a folder name                                                                                                                          | I-01, which already owns folders                                                                                                                                                                                                                                                                                   |
| Printing and foil on the card's first menu                                                                                                             | I-57                                                                                                                                                                                                                                                                                                               |
| Playtester library list, multi-select, a snapshot opened in the playtester                                                                             | I-07                                                                                                                                                                                                                                                                                                               |
| Comparison exports and a colour filter that hides nothing from the deck                                                                                | I-08                                                                                                                                                                                                                                                                                                               |
| A signed-card photo that must leave the official card in the list                                                                                      | I-85                                                                                                                                                                                                                                                                                                               |
| Cheaper cards that share a tag, with EDHcheck's published caps left as theirs                                                                          | I-55. One deck's list stays free                                                                                                                                                                                                                                                                                   |
| A modal double-faced land, a transforming card, a bounce land, and mana that depends on an opponent's library                                          | I-58. Opponent cards are not invented                                                                                                                                                                                                                                                                              |
| A spoken Bracket 3 that hid a commander and Thassa's Oracle; a checker that reports a floor from 2 to 4                                                | I-77. The 7-point thread is low evidence and is labelled as such                                                                                                                                                                                                                                                   |
| Bracket 4 against cEDH, and a question about whether a list performs without reserved-list rocks                                                       | I-98. No performance claim and no new line between 4 and 5                                                                                                                                                                                                                                                         |
| A free plan that meters saved decks, collection size and combo detections, and a model that must show a change before it lands                         | I-30 for the line. I-09 keeps one deck's combo lookup free. I-02 already requires a reviewed change. I-14 keeps the query on screen when a ranked search is refused                                                                                                                                                |
| Patreon colour themes, a repainted card page, custom-card colour identity, a followers list, a pack simulator, a land encyclopaedia, kitchen-table 1v1 | Not promoted. Themes would be colour-only chrome under I-49. Card pages and a land encyclopaedia stay with Scryfall. Custom cards and a draft or pack simulator stay non-goals. Public follower counts that rank anyone stay out under I-72. A 1-point thread does not open a kitchen-table 1v1 format beside I-42 |

---

## 16. A fifteenth pass: themes and side decks (2026-11-15)

Read on 15 November 2026, on `dev` at `d3f27c0d` (#1511). The pass asked what a Commander player builds that the product cannot yet represent or measure: a deck whose point is its theme, and the supplementary decks Wizards now sells inside Commander precons. It did not sign in to any site. Reddit posts are dated testimony; "search summary" marks a page known only from a search engine's summary.

### What was checked

- Wizards' update of 21 October 2025 says the panel wants "to double down on Exhibition's intent being all about theme over function", and lists "Decks to prioritize a goal, theme, or idea over power" among what Bracket 1 players expect ([update](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025)). EDHREC's Bracket 1 articles of 12 May and 27 August 2025 build decks by letter, artist, era and story ([adapting](https://edhrec.com/articles/adapting-your-decks-to-the-exhibition-bracket-1), [five ideas](https://edhrec.com/articles/5-fun-ideas-for-building-a-bracket-1-deck)). EDHREC's own themes are "manually implemented" and ordered by popularity ([themes](https://edhrec.com/articles/news-new-edhrec-feature-themes), 2017). No tool read measures a player's own list against a theme the player chose. That is [I-102](specs/i102-a-theme-you-can-measure.md).
- Scryfall can express every theme handle as an operator: 427 Commander-legal Dragons, 155 cards that name Dragon without being one, 112 that mention Ravnica in flavour text, 100 Orzhov watermarks, 163 cards by Rebecca Guay, 1,112 Tagger art tags "dragon" (computed, 15 November 2026).
- Planes, phenomena and schemes by product (computed from Scryfall's printings): Planechase 2009 (40), Planechase 2012 (40), Planechase Anthology 2016 (86), March of the Machine Commander 2023 (50), Doctor Who 2023 (40), Secret Lair Showcase Planes 2025 (10); Archenemy 2010 (45), Archenemy: Nicol Bolas 2017 (20), Duskmourn Commander 2024 (40). The Comprehensive Rules served by the product define a planar deck (CR 901.3), a communal planar deck (901.15a), a scheme deck (904.3), Supervillain Rumble (904.12), the Archenemy Commander option (904.13) and an Attraction deck (717.2a). 22 of 50 Attractions are Commander-legal; no Contraption is.
- Archidekt's moderator: planes "can already be added", then moved out of "In Deck" by hand; "Attractions already do this by default" ([forum](https://archidekt.com/forum/thread/4264342)). Moxfield users keep planar decks as separate lists (search summaries). r/EDH: twelve Planechase titles since 2025, among them "What planes/phenomena and schemes would you recommend for my deck…" (14 March 2026). The side decks, their checks and their export are [I-103](specs/i103-planar-scheme-and-attraction-decks-beside-the-commander-deck.md).

### Where the new initiatives sit

I-102 and I-103 are Next after the numbered Next band. Unlike the twelfth and thirteenth passes' Next items, each has a first slice that can start now: I-102 slice 1 reads fields every deck card stores, and I-103 slices 1, 2 and 5 need no migration because `DeckCard.zone` is a string column. Neither is a score, a game engine or a paid feature.

### Folded back into an existing initiative

| Finding                                                                                                                                                                                                          | Where it went                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| The Archenemy Commander option (CR 904.13)                                                                                                                                                                       | I-42's variant configuration, as a declared option with its life totals |
| A monthly upgrade budget across decks, from an MTGNexus thread of a $20-a-month build and the budget series of MTGGoldfish and EDHREC ([thread](https://www.mtgnexus.com/viewtopic.php?p=96138), search summary) | I-06's acquisition plan                                                 |
| A planar deck shared by the table (CR 901.15)                                                                                                                                                                    | An open question on I-79                                                |
| Contraptions                                                                                                                                                                                                     | Not promoted: none is Commander-legal                                   |

---

## 17. A sixteenth pass: deck construction a card or a store changes (2026-11-16)

Read on 16 November 2026, on `dev` at `105cccc8` (#1540). The pass looked for what changed since the fifteenth pass and in the six weeks before it: Wizards' rules, products and store events, the competitors' changelogs, and player threads. It did not sign in to any site. Reddit posts are dated testimony returned by Arctic Shift; "search summary" marks a page known only from a search engine's summary. Pages were fetched with the User-Agent `MagicAIBuilder/1.0 (+https://magic-ai-builder.vercel.app)`.

### What was checked

- **Rulebreaker.** Wizards' Mystery Booster Commander Edition update bulletin of 19 October 2026 adds CR 903.5e, which "governs how rulebreaker abilities work", and adds rulebreaker to the ability words (207.2c) ([bulletin](https://magic.wizards.com/en/news/announcements/mystery-booster-commander-edition-update-bulletin)). The rules text effective 6 November 2026, downloaded from the [rules page](https://magic.wizards.com/en/rules), reads: "Some cards have abilities that modify the rules for deck construction and apply only if that card is designated as a deck's commander. These abilities function before the game begins." Its example is Seluma, Light of Aysen, whose deck "may include any cards with the Angel creature type regardless of their color identity". CR 113.6n adds that such an ability "can't affect the format legality of a card". Scryfall, read 2026-11-16: set `mbc` was released on 2026-10-19 with 80 cards, 70 of them legal in Commander; `o:rulebreaker` returns eight cards, all legal in Commander. They are Grizzlegom, Hurloon Hero (any land card), Maular, the Next Evolution (creatures of mana value 7 or more), Seluma (Angels), The Everforger (artifact creatures and Equipment), The Unluckiest Planeswalker (Auras), Tolabow, Loch Rascal (one chosen colour more for instants and sorceries), Valko Indorian (Phyrexians) and Whtz, the Bibliophile (no maximum deck size). Every one but Grizzlegom and Whtz also allows any basic land. The product's colour-identity check compares each card with the commander and partner only (`src/lib/deck/color-identity.ts`), and its size checks assume 100. r/magicTCG's "[MBC] Whtz, the Bibliophile" drew 5,535 points and 643 comments (2026-08-03); r/EDH's "Full Mystery Booster Commander Edition new Cards are out!" 199 points and 177 comments (2026-08-03); "Speculation/Prediction of Other Cards with Rulebreaker" 101 points and 95 comments (2026-07-17); "Who's building a Rulebreaker deck?" 13 points and 90 comments (2026-08-28). No competitor page read says how its legality check treats a rulebreaker; Moxfield refuses automated reads, and a search found no Archidekt note. The exceptions go to [I-03](specs/i03-trustworthy-deck-feedback.md), the release-day row to [I-73](specs/i73-every-set-release-ready-on-day-one.md) and the widened theme query to [I-102](specs/i102-a-theme-you-can-measure.md).
- **The Star Trek update bulletin** of 6 November 2026: new rules 700.17, 701.72 and 702.196 (face a dilemma, assimilate, beam me up), a new 508.4e for Kira Nerys, Firebrand, an updated 208.3, 43 new creature types, the ability word "federation", and Werewolf Pack Leader's Oracle text now making it a Werewolf instead of removing Human ([bulletin](https://magic.wizards.com/en/news/announcements/star-trek-update-bulletin)). The app still serves the edition of 2026-08-07. I-47 already plans the import of the 2026-11-06 edition and records that 903.5e changed meaning, and I-73 already cites the 6 November link. I-102 matches type lines, so new creature types need no list. Oracle changes reach saved decks through I-48. Nothing new follows.
- **Two Commander events Wizards runs in stores.** Commander Box League, "a Sealed event in which players open a Play Booster box, build a 60-card Commander deck", with multiple copies allowed, any legal commander opened, the colour identity rule ignored except where a card refers to it, and changes between games from the same box ([format page](https://magic.wizards.com/en/formats/commander-limited); [WPN, Teenage Mutant Ninja Turtles](https://wpn.wizards.com/event/commander-box-league-teenage-mutant-ninja-turtles); [WPN, Lorwyn Eclipsed](https://wpn.wizards.com/en/event/commander-box-league-lorwyn-eclipsed), 16–22 January 2026). Two-Headed Giant Commander Night, a monthly event of two-player teams. Both started with Edge of Eternities ([Wizards](https://magic.wizards.com/en/news/announcements/commander-play-featuring-sealed-and-two-headed-giant), [WPN](https://wpn.wizards.com/en/news/get-ready-for-two-new-ways-to-play-commander), 20 June 2025). The Magic site's navigation still listed Commander Box League under Play Events on 16 November 2026; guessed WPN URLs for later sets answered 404, so no 2026 set after Teenage Mutant Ninja Turtles was confirmed by its own page. Arctic Shift, r/EDH titles with "box league": the highest score is 20 (2020), and the 2026 threads score 3, 2 and 0; r/mtg's highest in 2026 is 4. The Commander Party pages for Star Trek (20–26 November 2026 and 15–21 January 2027) are search summaries; their rules sit on a play aid. The construction rules go to [I-42](specs/i42-commander-variants-duel-cedh-pauper.md) as an owner question, and the night kinds to [I-41](specs/i41-store-commander-nights.md).
- **MTG Arena.** The announcement of 12 October 2026 bans Yuriko, the Tiger's Shadow, Spider-Man 2099 and Light-Paws, Emperor's Voice as commanders in Competitive Brawl, and moves Ajani, Nacatl Pariah, Nadu, Winged Wisdom, Oko, Thief of Crowns, Old Stickfingers and Ragavan, Nimble Pilferer to banned as commander only ([announcement](https://magic.wizards.com/en/news/mtg-arena/announcements-october-12-2026)). I-42 already maps Scryfall's `restricted` to "banned as commander" in `competitivebrawl`. Patch notes 2026.62.0, which a search summary says extend banned-as-commander to Brawl and Standard Brawl, answered HTTP 403, so that claim is not repeated as fact.
- **Banned and restricted.** A search found no Commander announcement after the fifteenth pass. The 30 November 2026 date printed on the 12 October announcement still stands; I-48 gains no rules version.
- **Changelogs.** EDHREC's changelog category still ends on 6 November 2026; the same page links set pages for Star Trek (13 November) and Mystery Booster Commander Edition (19 October). Scryfall's blog still ends on 14 October 2026. Archidekt's news index still leads with the development update of 12 November, then the November deckbuilding contest. Searches found no November note for Moxfield, ManaBox, Commander Spellbook or SpellTable. TopDeck.gg's tournament operations redesign of 24 July 2026 (search summary) is organiser tooling beside I-41.
- **r/Moxfield since 2026-10-01**, highest first: "Visual grid" (38 points, 24 comments), already I-13; a Firefox extension, "Lemfield", with deck targets, printing selection and a 300 DPI proxy sheet (7 points, 2026-11-12), the jobs of I-76, I-57 and I-80; a default to the original printing (7 points), I-57; "see what cards you play the most across decks" to pin printings (5 points, 5 comments, 2026-11-05), I-60's cards used most with I-57's pins; "sort public decks by amount of cards available" from a collection (4 points, 2026-11-01), I-16 and I-75; card scanning into a collection (4 points, 9 comments), I-40.
- **r/EDH since 2026-11-14:** "Friend refuses to play because of removal" (245 points, 262 comments, 2026-11-16), a school pod of upgraded precons. The talk before the game is I-15 and I-88, and the count of answers on the sheet is I-78. A booster-box question (97 points, 112 comments) is not a tool job.
- **r/magicTCG since 2026-11-13:** a complaint about premium Commander product tiers in 2027 (268 points, 178 comments, 2026-11-15) is not a product job; I-17 already owns the precon catalogue.
- **The under-covered areas named in the brief**, each already owned: accessibility (I-24, I-49), offline and installable use (I-19, I-40, I-87, I-93), store tooling (I-41), Discord and SpellTable (I-46, I-50), exports to Cockatrice, Forge, XMage, MTGO and Arena (I-10, I-50), account data portability (I-38), a public developer API (I-95), teaching new players (I-27, I-64), and Oathbreaker, Pauper Commander, Duel Commander and Canadian Highlander (I-42).

### Where the new initiatives sit

The sixteenth pass adds no initiative number. Every finding has an owner. No glance row was added and no hard dependency changed: I-73's row and I-102's query read I-03's exception table when it exists, and neither waits for it.

### Folded back into an existing initiative

| Finding                                                                                                | Where it went                                                 |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Rulebreaker commanders (CR 903.5e, 113.6n): exceptions to colour identity, basic lands and deck size   | I-03, beside commander and partner mechanics                  |
| A release-day list of new cards that modify deck construction, products outside numbered sets included | I-73's playbook                                               |
| Seluma's Angels and Valko's Phyrexians in an on-theme search                                           | I-102 slice 4's query                                         |
| Commander Sealed, the Commander Box League deck                                                        | I-42, as an open question against its casual-variant non-goal |
| Two-Headed Giant Commander Night teams, and one sealed deck across a Prerelease week                   | I-41                                                          |
| Competitive Brawl's banned-as-commander list                                                           | Already I-42                                                  |
| The 2026-10-19 and 2026-11-06 rules editions                                                           | Already I-47 and I-73                                         |
| Drafting Mystery Booster Commander Edition (Scryfall set type `draft_innovation`); Commander Draft     | Not promoted: the draft non-goal stands                       |

## 18. A seventeenth pass: a feature matrix, player demand and the platform (2026-11-19)

Read on 19 November 2026, on `dev` at `a394d03d`, in two research angles: a competitor feature matrix with ranked player demand, and the platform (paid tier, growth, integrations, mobile, accessibility, law and operations). Pages were fetched with the User-Agent `MagicAIBuilder/1.0 (+https://magic-ai-builder.vercel.app)`. Reddit was read through the Arctic Shift archive, whose scores are snapshots and can differ from live Reddit; on the platform angle the archive refused every query, so that angle has no Reddit figures. "Search summary" marks a page known only from a search engine's summary. Refused or unreadable that day: `moxfield.nolt.io`, `aetherhub.com`, `commanderpowermeter.com`, `mythichub.com/blog`, `patreon.com/moxfield` and `mtggoldfish.com/premium` (HTTP 403), `eur-lex.europa.eu` (HTTP 202 with no body) and `legifrance.gouv.fr` (HTTP 403).

The full matrix, 60 features across 21 products, is a separate page: [`competitor-feature-matrix.md`](competitor-feature-matrix.md).

### What was checked

- **EDHcheck shipped an AI builder and an AI rules judge on 17 November 2026**, both sold by credits and both "checked before you see it" ([announcement](https://edhcheck.com/updates/edhcheck-ai/)). The builder starts from cards legal in the commander's identity and within the bracket, lets the model pick from a scored shortlist, re-runs EDHcheck's own bracket, power and combo analysis, and "takes out a card that pushes it up and checks again" when the result reads above the requested bracket; a failed build refunds its credits. The judge answers from the rules effective 6 November 2026 and shows an answer only if every rule number it cites exists and was among the rules it was given, and every card it names was looked up. The same post adds card and commander statistics "from more than 136,000 decks analysed on EDHcheck", never "a number from fewer than 10 decks", with a per-account opt-out.
- **EDHcheck's paid tier** ([pricing](https://edhcheck.com/pricing)): Premium at "$5.83/month, billed $35 every 6 months", with 75 AI credits a month, the full Turn Clock ("win curve, typical game, card impact, Deep Draw"), Deck Compare and Pod Checker, a 10,000-card collection and "No ads, ever". Free keeps the bracket, the Turn Clock headline, a 2,500-card collection, three rules questions a day and pod lobbies. Its iOS app is version 1.0.0 of 11 November 2026, with Premium sold in the app (iTunes Search API).
- **Playgroup.gg** now ships a deck builder that needs no account, with staples ordered by win-rate delta from "790,000+ tracked games", a no-account tester for Moxfield and Archidekt links, and a card scanner inside the web page: "point the camera at a fan of cards … Scanning is free while it is in beta", and "Once it's out of beta it will be part of the supporter plans" ([deck builder](https://playgroup.gg/commander/deck-builder)).
- **ManaBox 4.4.0** (16 November 2026) improves its scanner and adds saved filters for PRO; Sync became generally available to Pro users only on 16 June 2026, and the team named proxy support, sealed product and a desktop app "three of the most requested features" on 8 July 2026. Its subscriptions guide says a lapsed plan deletes no data.
- **Untapped.gg** marks new Historic Brawl Commanders, Mana Base and Combos pages on its Premium page, still 7.99 USD a month, and lists CSV export and two years of history as Premium.
- **MTG Agents** advertises that "every card clears a deterministic legality gate before it can be proposed". With EDHcheck, two vendors now sell the verification posture this roadmap was built on.
- **Desktop clients** moved: Cockatrice 3.2.0-beta.3 (10 November), Forge 2.0.16 (11 November), XMage 1.4.63V2 (17 November).
- **Player demand**, 2025-01-01 to 2026-11-19, ranked by Arctic Shift points: 42 rows across r/EDH, r/Moxfield, r/magicTCG, r/CompetitiveEDH, r/mtgfinance, r/ManaBoxApp, r/archidekt and r/mtgproxies. The condensed ranking is below.
- **Platform:** paid-tier pages (Untapped, ManaBox, Scryfall, Archidekt and EDHREC FAQs), creator and referral programmes, the TCGplayer WPN filter, TopDeck.gg's Discord bot and Convoke's partner page, store app versions, EN 301 549 v4.1.1, France's décret 2026-816, the AI Act Omnibus and the marking Code of Practice, the data Omnibus, the DSA transparency template, Vercel's rate-limit and deployment-check docs, the Next.js CSP guide, Prisma's drift exit codes, flaky-test quarantine practice, and GitHub's withdrawn Dependabot alerts.

### Where the product is missing or behind

Condensed from the matrix to the rows where a competitor ships and the product does not, or does less.

| Id       | Feature                                   | Who ships it                                                                                 | Ours after this pass                                                    |
| -------- | ----------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| F16      | Simulated speed: the turn the deck wins   | EDHcheck Turn Clock (headline free, full Premium); Deckstats first-turn analysis (paid)      | Scope line on I-31: a speed variant for a declared route only           |
| F38      | Several decks on one goldfish board       | XMage (up to 10 players), Forge (automated); players open tabs at Moxfield and Archidekt     | Evidence for D-35 option (d) on I-07                                    |
| F52      | Native or installable app                 | ManaBox, EDHcheck, Playgroup, TopDeck.gg, TCGplayer; none from Moxfield, Archidekt or EDHREC | I-40; slices 1–5 proposed for Next                                      |
| F54      | Camera scanning                           | ManaBox, TCGplayer, DeckCheck; Playgroup in the browser, in beta                             | Non-goal pending D-34; evidence that a browser can do it                |
| F25      | Collection import from another app's file | Moxfield, Archidekt, ManaBox, EDHcheck (free to 2,500 cards)                                 | I-26 Later, I-62; ManaBox and Moxfield presets proposed earlier on I-62 |
| F05      | Search by a non-English card name         | ManaBox (seven languages), Scryfall `lang:`                                                  | Scope line on I-11, after I-67 slice 14                                 |
| F33, F55 | Price history and alerts                  | MTGGoldfish (free alerts), MythicHub (50 alerts), Grimoria                                   | I-59 Later; the paid line is a count of watches, not the first one      |
| F32      | Several vendors and currencies            | Archidekt (four vendors), ManaBox (four markets, converts), EDHREC (Cardmarket for the EU)   | I-96 labels EUR beside USD and converts nothing, by design              |
| F04, F53 | Offline search and use                    | ManaBox; XMage on its own server                                                             | I-19 caches one deck to read, by design                                 |
| F02      | Function tags while building              | Archidekt (Oracle tags as categories), a Moxfield extension                                  | I-37 4.6, waits on I-67 slice 7                                         |
| F46      | Pods                                      | EDHcheck lobbies (free) and Pod Checker (paid), Playgroup, TopDeck.gg leagues                | I-15, I-23, D-40; a third precedent for I-30's pod pass                 |
| F22      | Rules answers                             | EDHcheck Rules Judge (credits), Mana Grove, ManaBox's rule book                              | I-47 verbatim answers; D-39 gains EDHcheck's citation check as the bar  |
| F40      | Game tracking                             | TopDeck.gg, Playgroup (790,000 games), Untapped (paid)                                       | Playtest records; I-35, I-60                                            |
| F12      | Co-authors                                | Moxfield, Archidekt                                                                          | I-20 (D-36, D-91), unchanged                                            |
| F28, F30 | Binders and trades                        | ManaBox, Moxfield binders, Cardsphere                                                        | I-43, I-44, unchanged                                                   |

Where the product is level or ahead: legality, bracket floors, combos, draw odds, snapshots, comparison, packages, imports and exports, a documented public read API, and no advertising. No competitor read documents screen-reader support, a DSA contact, a full account export, or an outcome figure with its interval.

### Player demand, condensed

Ranked by Arctic Shift points; scores are snapshots read on 19 November 2026.

| Request or complaint                                                       | Points / comments   | Date                   | Owner or verdict                                       |
| -------------------------------------------------------------------------- | ------------------- | ---------------------- | ------------------------------------------------------ |
| r/EDH, "Can we ban AI-slop, vibe-coded apps from bring solicited on here?" | 1,840 / 336         | 2026-04-03             | A positioning risk: roadmap risks table, I-02 and I-30 |
| r/EDH, "Scryfall cheat sheet …"                                            | 909 / 181           | 2025-04-16             | I-14: demand for learning the syntax                   |
| r/EDH, "Nuh Uh! Manabox Says It's A 3!"                                    | 797 / 687           | 2025-03-05             | I-77, I-22                                             |
| r/EDH, BlueprintMTG, a solo builder                                        | 742 and 585 / 439   | 2026-07, 2026-08-27    | Landscape §10                                          |
| r/magicTCG, Moxfield's bracket identifier changes after feedback           | 609 / 98            | 2025-02-13             | I-77                                                   |
| r/EDH, five Tarkir precons playtested against each other                   | 452 / 85            | 2025-03-27             | D-35 option (d), I-07                                  |
| r/EDH, EDHREC's combo section                                              | 407 / 383           | 2026-08-18             | I-09 reads Commander Spellbook; I-77                   |
| r/EDH, a free multiplayer goldfish app                                     | 305 / 75            | 2026-01-18             | D-35 option (d), I-07                                  |
| r/magicTCG, EDHREC's redesign ("The ad scripts crashed Chrome")            | 291 / 219           | 2026-10-13             | No ads; I-04                                           |
| r/EDH, "What is the deal with decks on moxfield?"                          | 275 / 183           | 2026-04-15             | I-75 slice 6's price filter                            |
| r/EDH, "Seriously Rogue ads on EDHREC"                                     | 250 / 71            | 2025-07-02             | No ads                                                 |
| r/Moxfield, "Regarding Recent Problematic Ads"                             | 244 / 31            | 2025-12-16             | No ads; I-30's pricing page                            |
| r/EDH, "EDHREC should really add a nonbo tag"                              | 228 / 262           | 2026-02-26             | I-100                                                  |
| r/mtgfinance, a decklist cart optimiser                                    | 221 / 124           | 2026-08-20             | Declined by I-32 6.2                                   |
| r/EDH, a price check across 190+ Canadian stores                           | 177 / 49            | 2026-08-31             | Declined by I-32 6.2                                   |
| r/EDH, "EDHLAB released a mobile Commander app"                            | 120 / 55            | 2026-11-03             | I-40, I-62                                             |
| r/EDH, "Shortfall: Your (non-AI) helper to track missing cards"            | 98 / 28             | 2026-03-05             | I-16, I-76; a non-AI label as positioning              |
| r/EDH, "AI-generated primers?"                                             | 97 / 34             | 2026-02-14             | I-34 and I-29: generated decks excluded                |
| r/CompetitiveEDH, per-card cEDH win rates                                  | 95 / 11 and 93 / 31 | 2025-08-12, 2026-01-05 | Context on I-98; not promoted                          |
| r/EDH, MoxTags, Scryfall tags in Moxfield                                  | 84 / 14             | 2026-06-03             | I-37 4.6, already cited                                |
| r/EDH, "Ads make Archidekt annoying and unusable"                          | 47 / 56             | 2025-08-05             | No ads; I-30                                           |

The loudest signal is hostility to AI tools on r/EDH, and the second is distrust of automatic bracket verdicts. The demand a product can act on is narrower: play several decks against each other, affordable public decks, tags while building, a phone app that imports what players already have, and no ads.

### Verified facts and corrections

Each load-bearing fact was fetched once more on 19 November 2026 with the User-Agent above.

- **DSA transparency template.** The citation flagged as possibly wrong is right: Commission Implementing Regulation (EU) 2024/2835 of 4 November 2024 "laying down templates concerning the transparency reporting obligations of providers of intermediary services and of providers of online platforms", published in the Official Journal on 5 November 2024. EUR-Lex answered HTTP 202, so the title and dates come from the Publications Office's metadata for CELEX 32024R2835.
- **AI Act Omnibus.** Regulation (EU) 2026/1744 of 8 July 2026, "Digital Omnibus on AI", published in the Official Journal (L series) on 24 July 2026 and in force on 27 July 2026, from the same metadata for CELEX 32026R1744. The new Art. 111(4) and the rewritten Art. 4 rest on secondary sources.
- **Marking Code of Practice.** The Commission's page reads "Publication 10 June 2026" and "the final Code of Practice on marking and labelling of AI-generated content".
- **EN 301 549 v4.1.1.** ETSI's delivery server lists the published folder `04.01.01_60`, dated 2 September 2026. That it rests on WCAG 2.2 and awaits an Official Journal citation is reported by Deque and DWT.
- **Décret 2026-816.** Landot avocats (26 August 2026): "décret n° 2026-816 du 24 août 2026 modifiant le décret n° 2019-768 du 24 juillet 2019 relatif à l'accessibilité aux personnes handicapées des services de communication au public en ligne", in force the day after publication. Légifrance answered HTTP 403; the date in the Journal officiel is not confirmed.
- **EDHcheck's Pod Checker and Turn Clock**, confirmed on its pricing page.
- **Playgroup's browser scanner**, confirmed on its deck-builder page, including the beta and the move to supporter plans.
- **r/EDH's anti-AI thread**: 1,840 points and 336 comments, posted 3 April 2026, from Arctic Shift's record for post `1sba53j`.
- **Corrections.** I-31's "no willingness-to-pay data exists for probability analytics" now has a price anchor (EDHcheck Premium). The specs README's "Generation is commoditised; verification is not" is contested by two vendors; the remaining difference is the verdict per claim and a published check (I-22). L-40's "they disagree on whether the Omnibus text is formally adopted" is superseded.

### Where the new initiatives sit

The seventeenth pass adds no initiative number. Every finding has an owner, including the two engineering lines that had none in the research notes: migrations applied by the deploy after a drift check and synthetic journeys went to I-71, and a strict script policy, the shared limiter's registry, an advisory policy and a flaky-test quarantine question went to I-05. No glance row was added and no hard dependency changed.

### Folded back into an existing initiative

| Finding                                                                                              | Where it went                            |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| A speed variant for a declared route, with seed, n and interval; EDHcheck's price as an anchor       | I-31                                     |
| Several decks on one board; precon against precon first                                              | D-35 option (d), I-07                    |
| A generated deck re-assessed against the bracket floors before it is shown                           | I-02, with I-77                          |
| A failed AI call never costs the player                                                              | Already I-30 4.4; evidence added         |
| A citation check as the bar for any model-worded rules answer                                        | D-39, I-47                               |
| "Verification is not commoditised" contested                                                         | I-22                                     |
| Installable app slices 1–5 proposed for Next                                                         | I-40                                     |
| Browser scanning, and version picking still unsolved for near-identical reprints                     | D-34, I-40                               |
| ManaBox and Moxfield collection files earlier                                                        | I-62, with I-26                          |
| An opt-out from aggregate statistics                                                                 | I-34, I-29                               |
| Generated decks kept out of every aggregate                                                          | I-34, I-29                               |
| Which page families rank for "<commander> deck"                                                      | I-34, with I-92                          |
| Search by a French card name                                                                         | I-11, after I-67 slice 14                |
| Price alerts free within a cap elsewhere                                                             | I-59                                     |
| Pod Checker, refunds, lapse, export and no ads                                                       | I-30                                     |
| The reader's own view on another player's public deck                                                | I-37                                     |
| A 275-point thread about unaffordable public decks                                                   | I-75                                     |
| Per-card cEDH win rates                                                                              | Context on I-98                          |
| The nonbo thread                                                                                     | I-100                                    |
| A WPN-store filter on a TCGplayer handoff; cross-store carts                                         | I-32                                     |
| A game-night table link for SpellTable or Convoke                                                    | I-46                                     |
| Convoke's public partner page                                                                        | I-50                                     |
| A creator-programme eligibility bar and perks that cost no cash                                      | I-72                                     |
| An accessibility statement that names EN 301 549 v4.1.1                                              | I-49, L-36                               |
| Neither large builder documents a public API                                                         | I-95                                     |
| AI Act Omnibus adopted, the Code of Practice final, Art. 4 rewritten                                 | L-40, I-02                               |
| The data Omnibus is a Council mandate, not law                                                       | L-13                                     |
| The DSA transparency template                                                                        | L-37                                     |
| Migrations applied by the deploy after a drift check; synthetic journeys                             | I-71                                     |
| A strict script policy; the limiter's registry; an advisory policy; a flaky-test quarantine question | I-05                                     |
| Hostility to AI tools on r/EDH                                                                       | The roadmap's risks table, I-02 and I-30 |

The candidates read and not promoted are listed in the roadmap's [seventeenth-pass section](roadmap.md#what-the-seventeenth-pass-checked-and-did-not-promote).

---

## 19. An eighteenth pass: leagues, creator content, precon choice and formats (2026-11-19)

Read on 19 November 2026, on `dev` at `045f4992` (#1578), in three angles: at the table and around the game; learning, content and the release calendar; formats and variants, card and commander pages, budget building and deck heuristics. The owner asked for "roadmap v2": a distinct subject gets a roadmap line and its own spec file. The pass did not sign in to any site. Reddit scores are Arctic Shift snapshots; "search summary" marks a page known only from a search engine's summary. Pages that refused tools on the day (Patreon, Wargamer and MTGGoldfish articles with HTTP 403; two store league pages and DeckCheck's precon search with HTTP 404) were not used for any claim; Moxfield and Archidekt were not fetched, by rule.

### What was checked

- **Leagues with a change allowance.** Commander's Herald's precon league allows "$5 in upgrades and … up to 5 different cards" a week, basics exempt, with money "rolled over" if tracked "on the Miro board by Monday" ([article](https://commandersherald.com/why-you-should-consider-starting-a-precon-league/), 2024-01-15). r/EDH threads describe budget, precon, modified-precon and sealed leagues (9 to 103 points), and a 149-point thread rejects a store league's scoring ("You'd spend more time bookkeeping than playing commander"). Castlog's Liga-Builder sells "budget rules" among eight modules beside ELO or points; Playgroup's leagues group games and check no deck. That became [I-104](specs/i104-league-decks-and-the-change-allowance-between-rounds.md).
- **The table around the game.** Playgroup's public API records a post-game `deck_matched_bracket` endorsement; its pre-registered seat-order trial stood at "648 of 3,000 games collected"; a 714-point r/EDH thread describes an overtime rule after the first elimination. Wizards' bracket update of 9 February 2026 calls the brackets "a tool to guide pregame conversations—not an ultimate arbiter". Wizards' player profiles show event history since February 2026, and Draftsim reports players finding stores that "allegedly added them to Commander events they never attended". SpellBot 24.1.6 (18 November 2026) lists Convoke, Girudo, Playgroup Live and EDHLAB, and no longer SpellTable. PRISM sells a sleeve-marking scheme for one copy shared by many decks.
- **Content about a commander or a precon.** EDHREC's articles feed titles deck techs with the commander's name first; The Command Zone published four Star Trek precon upgrade guides between 29 October and 13 November 2026; EDHREC's commander page lists only EDHREC's own articles; Library of Leng indexes "237,891 articles" with no commander organisation. YouTube's API policies require stored data to be refreshed or deleted after 30 days and forbid aggregating API data across channels. No r/EDH request for a per-commander content list was found. That became [I-105](specs/i105-creator-content-linked-to-commanders-and-precons.md).
- **Choosing a precon.** "Which precon should I buy?" threads reach 115 points and 133 comments. Wizards' Reality Fracture buyer's guide (8 September 2026) names a target player per deck and no complexity or bracket. Draftsim's database covers 186 decks across 50 sets and says every precon is Bracket 2. That became [I-106](specs/i106-choosing-a-precon-one-product-lines-decks-side-by-side.md).
- **A simulated kill turn.** EDHcheck's Premium plays a deck "1,500 times" for a turn-by-turn win curve. The seventeenth pass wrote the same job as a variant of I-31; this pass promoted it to [I-107](specs/i107-the-turn-a-goldfish-completes-its-route.md).
- **Releases and rules.** Wizards announced the Dune Secret Lair superdrop on 18 November 2026 for 30 November, with eight new legendary creatures; Scryfall files them inside the 2019 `sld` set, Commander `not_legal` until release. Grimoria shows previews with a wishlist. The judges' "Name the Rule" blog publishes an unofficial bulletin because official Oracle sections omit changes.
- **Formats.** Duel Commander created "Banned as Companion Only" on 30 March 2026, which Scryfall cannot express, and makes Mystery Booster Commander Edition legal on 1 January 2027; PDH Home Base runs dated "Break the Rules" months; Oathbreaker's committee refuses Game Changers; Canadian Highlander dates each points update and names the next; Tiny Leaders Reborn publishes a dated watchlist; Scryfall has a `predh` key.
- **Card pages.** EDHcheck shipped card pages on 17 November 2026 from its own analysed decks, with commanders that run a card and cards "played in its decks far more than their popularity in the same colours predicts".

### Verified facts and corrections

One load-bearing fact per new initiative was fetched once more on 19 November 2026 with the User-Agent `MagicAIBuilder/1.0 (+https://magic-ai-builder.vercel.app)`:

- **I-104.** Castlog's Liga-Builder metadata: "Start free with ELO or points, then add skill trees, quests and budget rules. 8 optional modules." The research note's "live Cardmarket price validation" was not in the part read, so I-104 writes it as reported.
- **I-105.** EDHREC's feed carried "Jurati, Cordial Queen | Artifact Tokens Aggro" and "Jace, Multiverse Architect | A $50 Upgrade for Multiverse Reforged", both dated 19 November 2026. The feed's categories were not visible in the part read and are written as reported.
- **I-106.** Draftsim: "186 decks across 50 sets", "Prices updated November 6, 2026", and "Every precon is Bracket 2 (Core) out of the box".
- **I-107.** EDHcheck's pricing: "Full Turn Clock: we play your deck 1,500 times: the turn-by-turn win curve, how it wins and which combos close games".

Corrections recorded where they belong:

- **Section 8, SpellBot.** It no longer pairs games for SpellTable: version 24.1.6 of 18 November 2026 calls itself "The Discord bot for Convoke" and lists Convoke, Girudo, Playgroup Live and EDHLAB ([PyPI](https://pypi.org/project/spellbot/)). The line is on I-46.
- **Playgroup's corpus** now has three published figures: "620,000+" in `llms.txt` (updated August 2026), "770,000+" (About, 9 November) and "790,000+" (deck builder, 19 November). I-35's market row and Castlog's ("Private statistics only") are corrected on I-35.
- **I-17's market sentence** "None of them is a _reversible operation on your own list_" is out of date: Grimoria and Nerd Leagues act on a precon list. Neither keeps a dated baseline with a revert.
- **I-42's Moxfield row** ("No Pauper EDH in this list") is contradicted by Moxfield's 2026 production bundle, which lists 41 formats including Pauper EDH and PreDH.
- **The sixteenth pass's "I-48 carries Oracle changes"** is wrong: I-48 covers the banned list, Game Changers and bracket definitions. Oracle changes go to I-47 with I-67.
- **Draftsim's "Every precon is Bracket 2"** conflicts with Wizards' update of 21 October 2025, which I-48 and I-77 record as withdrawing that sentence. I-106 never shows it.

### Where the new initiatives sit

I-106 is Next after the numbered Next band; its first slice waits for I-17 slice 1 and I-77 slice 1. I-104, I-105 and I-107 are Later: I-104's first slice is a pure function, and the league waits for D-101; I-105 waits for I-29 slice 0, L-53 and D-102; I-107 waits for I-31's engine, I-65's route map and D-103. None is a score, a tournament manager or a paid check of one's own deck.

### Folded back into an existing initiative

| Finding                                                                                                                                                      | Where it went          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| A deck-level bracket answer from the table; a season as a date window; slice 10's import sources; Playgroup's and Castlog's corrected rows                   | I-35                   |
| Overtime and seat compensation as named house rules                                                                                                          | I-15                   |
| Wizards' 2026-02-09 framing; one authored question about a game lost and enjoyed                                                                             | I-88                   |
| An attendance export of checked-in accounts; night kinds; a waitlist with a go or cancel deadline                                                            | I-41                   |
| A sleeve-marking guide; tokens no card prints; Convoke and Playgroup Live table links; Playgroup's playtest link                                             | I-43, I-19, I-46, I-50 |
| Castlog's pod pass and five-deck cap; EDHTracker's pod review (search summary)                                                                               | I-30                   |
| A `stockPrecon` rule type; a pod recap every member opts into                                                                                                | I-53, I-60             |
| Creators as bundle authors; a corrected market sentence                                                                                                      | I-17                   |
| The Foundations Commander decks as the first sample decks                                                                                                    | I-39                   |
| Secret Lair drops keyed by printing date; release status per format                                                                                          | I-73                   |
| Grimoria's preview wishlist, as evidence for D-81                                                                                                            | I-18                   |
| Oracle changes in the rules watch; the CR glossary's keyword reminders                                                                                       | I-47                   |
| Convoke's Twitch extension and MTGGoldfish's popout; a Twitch extension as an owner question                                                                 | I-36                   |
| Duel Commander's companion-only ban; PDH's dated options; Oathbreaker eligibility; Canadian Highlander dates; Tiny Leaders evidence; PreDH; the Moxfield row | I-42                   |
| A stored pre-game colour choice (CR 903.4b)                                                                                                                  | I-03                   |
| The card page's shape; a card preset of the deck search                                                                                                      | I-34, I-75             |

The candidates read and not promoted, and the seventeenth pass's lines kept as refinements, are listed in the roadmap's [eighteenth-pass section](roadmap.md#what-the-eighteenth-pass-checked-and-did-not-promote).

## 20. A nineteenth pass: the shelf of decks, gifts, cubes and pools, and signings (2026-11-20)

Read on 20 November 2026, on `dev` at `c88bdc7d` (#1631), on the owner's request to "add 10 more features to the roadmap" in the "roadmap v2" format, in six angles over two waves: collaboration, groups and the social graph; cube, draft and the value of sealed product; AI, capture and integrations; homebrew, custom content, Rule 0 and lore; money, time and deck lifecycles; regional markets, real-world events and physical play. Eight subjects held under the ownership test, I-108 to I-115. Ten were asked for; two are missing, and none was padded or split.

### What was checked

- **Decks for someone else.** r/EDH has 24 "for my girlfriend" and 32 "for my wife" titles since 2025-01-01, and r/BudgetBrews runs a recurring $30–$50 Secret Santa in which each member builds "a complete, ready-to-play Commander deck for a fellow community member". Archidekt clones and shares; TableCommander limits collaborators to friends; no handover of a private deck to a named account was found. Volunteer threads ("Let Me Build You a Commander Deck?", 192 points, 523 comments) carry the same four fields in every request: an anchor, a theme, a budget and a bracket.
- **Cube and draft.** Archidekt's top open request is large lists (507 points, cubes being one use). CubeCobra holds 2,201 public Commander-category cubes; its deckbuilder builds to 23 and 17 with no commander slot. Playgroup now runs free Commander cube drafts and sealed in the browser, with curators checking identity, partners, Game Changers and combos by hand. CR 903.13f (2026-11-06) and Wizards' Box League page set construction rules that no tool checks against a player's own pool.
- **Sealed product.** A 300-point r/EDH thread's top comment (141) asked for "%chance of finding a card"; Wizards publishes per-slot percentages; MTGJSON publishes per-card weights from an upstream that declares no licence; Grimoria and others give per-set rates and expected values. None starts from a deck's missing cards.
- **AI, capture and integrations.** Every job researched has an owner; the strongest outside signal is negative ("Boo AI", 24 points, under an AI tool's 0-point launch). Scryfall now documents Tagger tags as an API object with stable ids and weights. Six small free scanner apps launched in 2025–2026. Commander Spellbook and Playgroup publish client policies; Playgroup's API can open a live table.
- **Homebrew and Rule 0.** The old Commander Rules Committee's "Silver-Bordered Project" (2024-08-14) kept silver-border and acorn cards illegal and sorted them into three categories; a 140-point thread asks about Rule 0 commanders; Archidekt's "Custom" format switches legality off. Custom-card demand inside deckbuilding is thin, and Wizards' Fan Content Policy is unchanged since 2017-11-15.
- **The shelf of decks.** 74 r/EDH "32 deck" titles since 2025-01-01, up to 338 points, tracked in spreadsheets, PDFs and a fake Archidekt deck; a 319-point "too many decks" thread, a yearly review column and an archived Archidekt request to mark decks "not papered". The product commits every deck's copies and asks for every deck's missing cards forever.
- **Events and physical play.** MagicCon artist alleys of 50 to 63 artists, 16 CommandFests in 2026; Archidekt's Artist Finder for four MagicCons and MTG Burrow's Artist Search with binder and deck tags (2026-10-26). Hareruya publishes casual store results by bracket; Scryfall's card coverage runs from 96% in German, French and Japanese to 39% in Korean.

### Verified facts and corrections

One load-bearing fact per new initiative was fetched once more on 20 November 2026 with the User-Agent `MagicAIBuilder/1.0 (+https://magic-ai-builder.vercel.app)`:

- **I-108.** r/BudgetBrews' 2026 exchange post (Arctic Shift): "brew a complete, ready-to-play Commander deck for a fellow community member" and "between $30 and $50 USD (excluding basi[c lands and shipping])". Its title is "The Secrets of Strixhaven Secret Santa: Flashback Edition! ($50 Budget Commander Exchange)", 10 points.
- **I-109.** "Let Me Build You a Commander Deck? (Back to School Edition)": 192 points, 523 comments (Arctic Shift snapshot).
- **I-110.** Playgroup's cube page: "everyone builds a 60-card Commander deck from what they got, and you play those decks on Playgroup Live".
- **I-111.** CR 903.13f in the Comprehensive Rules of 2026-11-06, verbatim, with its three exceptions.
- **I-112.** Wizards' "Collecting Star Trek": "mythic rare (12.4%)" and "Collector Booster: $37.99".
- **I-113.** "As a new player, I took on the 32 deck challenge…": 338 points, 100 comments (Arctic Shift snapshot).
- **I-114.** "I had too many decks, and it was stressing me out ...": 319 points, 182 comments (Arctic Shift snapshot).
- **I-115.** MTG Burrow's changelog: "Binder and deck tags in Artist Search."

Corrections recorded where they belong:

- **I-20 and the specs README.** "Propose-and-accept exists nowhere" is out of date: TappedOut offered it per card in 2012–2013 (forum testimony, current state not verified).
- **The user guide's "Total Value".** It says "estimated value based on purchase prices entered", but the product stores Scryfall's USD price at the moment of adding; recorded on I-06, with the guide edit left as a follow-up.
- **Two counts of the same challenge.** The R4 note counted 74 r/EDH titles with "32 deck" and the R5 note 68 with "32 deck challenge", both since 2025-01-01; both filters are named where they are cited.
- **Mystery Booster Commander's new commanders.** Scryfall marks one such printing `booster: false` while MTGJSON places it on a booster sheet; I-112 names its source wherever they disagree.

### Where the new initiatives sit

I-113 and I-114 are Next after the numbered Next band: I-113's first slice reads I-60's shipped identity rule, and I-114's first slice is pure, with its second waiting for D-107. I-108, I-109, I-111 and I-115 are Later: I-111 and I-115 each have a pure first slice a person may build now. I-110 is Blocked on D-104, which would narrow the cube non-goal for a checked list only, and I-112 on D-106 and L-54. None is paid. I-111 promotes I-42's sixteenth-pass open question; I-113 merges two notes that proposed the same subject; I-109 stays apart from I-108 because it is public content addressed to strangers.

### Folded back into an existing initiative

| Finding                                                                                                                       | Where it went                |
| ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Rule 0 exceptions the editor understands; a token-commander house rule; a player-level sheet; durable groups as D-40 evidence | I-15                         |
| A library filter inside the owner's own decks                                                                                 | I-01                         |
| Commander Limited as data; Duel Commander's schedule and a French source; Commander 1v1                                       | I-42                         |
| An exchange draw; "Draw a brief"; an event's entry rules across my decks                                                      | I-53                         |
| A deck-help session; options in a feedback question                                                                           | I-08                         |
| A propose-and-accept correction; credit without a score; who may be invited                                                   | I-20                         |
| A Collector's Edition as an edition; a Secret Lair drop's cost; Wizards' MSRP                                                 | I-17, I-106                  |
| A 300-entry fixture; a note on a history batch; Tagger roles by id                                                            | I-37, I-65, I-54             |
| Scanner evidence; photo-to-list; `share_target`                                                                               | I-40                         |
| "Hide AI tools"; "Did you mean …?"; an MCP read of one's own decks; a typed client and policy; Discord sign-in                | I-02, I-10, I-22, I-36, I-23 |
| JSONL bulk and the card manifest; Spellbook's client rules; Hareruya in the register                                          | I-67, I-09, I-29             |
| "Total Value" corrected; paid by month; a deck's paid figure                                                                  | I-06, I-59                   |
| Night policies from Hareruya; Commander Party dates                                                                           | I-41                         |
| Double-faced substitutes; one bring list for several decks; an event's proxy rule; Oracle slips                               | I-19, I-80, I-93             |
| A character handle; a collector-number handle; theme feasibility per commander                                                | I-102, I-54                  |
| Story links; French feeds                                                                                                     | I-105                        |
| Flavour descriptions in the regression set                                                                                    | I-14                         |
| A sticker-sheet set                                                                                                           | I-103                        |
| A grandmaster set; Collectors' Lists as evidence                                                                              | I-101                        |
| Locale coverage; a language rule's reach; a list-only handoff to a seller with no Scryfall price                              | I-25, I-57, I-32             |
| Avoid lists and graduated restrictions; an age page and k-ID                                                                  | I-38                         |
| "Who in my pod has this card"; product provenance; CardNexus's list filter                                                    | I-44, I-26, I-33             |
| "Not papered"; convention box labels; notices that skip retired decks; a first deck for a child; a year of games kept by hand | I-43, I-18, I-73, I-99, I-35 |
| EDHcheck's Discord bot; Playgroup's session API; "in N of your other decks"; "why is this card here?" from roles              | I-46, I-50, I-76, I-91       |

The candidates read and not promoted, and the two promotions tested and declined (Rule 0 exceptions on I-15, a private library filter on I-01), are listed in the roadmap's [nineteenth-pass section](roadmap.md#what-the-nineteenth-pass-checked-and-did-not-promote). Legal questions L-54 and L-55 and owner decisions D-104 to D-108 were added.

## 21. A twentieth pass: Moxfield's new deck editor (2026-11-21)

Read on 21 November 2026, on `dev` at `59208d5c` (#1657), on the owner's request after Moxfield released its new deck editor to everyone on 2026-11-20: "it has changed, there are many new features, we need the same" (translated). Moxfield's own pages refuse automated requests, so the sources are its public Bluesky posts, read through Bluesky's public API, and its YouTube announcement. What the videos show is described as shown, and no more.

### What was checked

About 60 features of the new editor were mapped to the code and to roadmap ids. Ten are being built in a batch of their own and are named "in progress" below; the rest went to one new initiative, dated lines in their owners, or the roadmap's [twentieth-pass rejects](roadmap.md#what-the-twentieth-pass-checked-and-did-not-promote).

| Moxfield's new deck editor (2026-11-20)                                                                                                                      | Us today                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| A deck summary bar: count, format and bracket, price, card types                                                                                             | Merged on `dev` (#1656)                                                                                                   |
| A card dragged or pasted from other sites                                                                                                                    | Scryfall and EDHREC links merged on `dev` (#1657); Archidekt and Moxfield links, images and touch paste are I-37 slice 25 |
| The curve split into permanents and spells, with a median and a total; a mana value lists its cards                                                          | In progress (I-37)                                                                                                        |
| A price subtotal per group, and a total without basic lands                                                                                                  | In progress (I-32)                                                                                                        |
| Import from a file                                                                                                                                           | In progress (I-62 slice 1: `.txt`, `.dek`, `.csv`)                                                                        |
| A row's card to the collection or another deck                                                                                                               | In progress (I-37)                                                                                                        |
| Created and last-updated dates                                                                                                                               | In progress (I-92)                                                                                                        |
| Delete the deck from the editor                                                                                                                              | In progress (I-01)                                                                                                        |
| Average lands in an opening hand                                                                                                                             | In progress (I-97)                                                                                                        |
| Owned and buy badges switched on or off (Paper)                                                                                                              | In progress (I-37); MTGO and Arena not promoted                                                                           |
| View options with a live preview; more view styles and group keys; the set symbol                                                                            | I-37 slices 2, 5 and 8 (new line)                                                                                         |
| Legality in every format in the card panel                                                                                                                   | I-37 slice 4 (new line)                                                                                                   |
| A paged history with board and action filters, session summaries and a 90-day heatmap                                                                        | I-37 slices 10 and 11 (new line)                                                                                          |
| Shortcuts and quantity controls in the card menu                                                                                                             | I-37 slice 3 (new line)                                                                                                   |
| Prevent drag and drop on touch screens                                                                                                                       | I-37 (new line)                                                                                                           |
| Camera card scanning                                                                                                                                         | I-40 slices 6 to 12, gated by D-34 (evidence line)                                                                        |
| A card set as the deck image                                                                                                                                 | I-36 slice 14 (new)                                                                                                       |
| Public lists of decks                                                                                                                                        | [I-116](specs/i116-public-deck-lists-a-curated-set-of-public-decks-anyone-can-read.md) (new), behind D-109                |
| Likes on comments                                                                                                                                            | I-08 (new line; a model change)                                                                                           |
| Commander Brackets switched off                                                                                                                              | I-77 (new line)                                                                                                           |
| "N% blinged out"                                                                                                                                             | I-57 (open question)                                                                                                      |
| Every printing updated at once                                                                                                                               | I-57 slice 9 (evidence line)                                                                                              |
| Seller buttons in the card preview; a choice of affiliate seller                                                                                             | I-32 (new line)                                                                                                           |
| An assembly checklist                                                                                                                                        | I-43 (new line)                                                                                                           |
| "Discover more" on the deck page                                                                                                                             | I-75 (new line)                                                                                                           |
| "N% chance to play these on curve"                                                                                                                           | I-31 slice 5 (evidence line)                                                                                              |
| Cards in the collection by an event's attending artists                                                                                                      | I-115 (evidence line)                                                                                                     |
| Bulk edit, packages, playtest, primer, share, export, compare, snapshots, recommendations, proxies, the registration sheet, odds, colour analysis, the theme | Shipped                                                                                                                   |
| Co-authors, a whole deck to the wish list, card tags, quick add, the default Scryfall query, public themes, views, profile links                             | On the roadmap (I-20, I-56, I-37, I-57, I-75, I-36)                                                                       |
| MTGO tix price and deck rental, Arena wildcards, mature content, event QR badges, "laser eyes", a new-editor toggle                                          | Not promoted                                                                                                              |

### Verified facts and corrections

Each fact was read once more on 21 November 2026:

- **The release.** Moxfield's post of 2026-11-20: "our new Deck Editor is now live for everyone on Moxfield!", with a video (80 likes, 18 reposts, 11 quotes at reading). Under it, a reply "A scanner! Siiiick" drew Moxfield's "You know it!", and another reads "I see you added a heat map but still can't check out a previous version, revert, restore, fork etc."
- **The preview.** 2026-09-28: "We've been working on a update to the deck editor on Moxfield and today we wanted to share a sneak peak with you!" (114 likes).
- **Dropping cards.** 2026-10-29: "There are now three sites you can drag and drop cards from directly in to your decks on Moxfield." (29 likes).
- **Event artists.** 2026-11-02 and 2026-11-04 link the cards in a player's collection "from artists attending" MagicCon Atlanta.
- **Public lists.** 2026-11-15: "We have the deck lists live on Moxfield for everyone to check out", linking `moxfield.com/lists/ZKX3N-top-8-world-championship-32`.
- **The video.** YouTube's oEmbed endpoint returns the title "New Moxfield Deck Editor is now live!" and the author "Moxfield".
- **Our code.** Deck grouping offers none, type, mana value and colour, and colour folds every multicolour card into one group (`src/lib/deck/sort.ts`); `DeckComment` has no like field and `Deck` no cover field (`prisma/schema.prisma`).
- **Correction.** I-37's line on cards dragged from other sites cited slice 24, which is the primer's card-link completion; it is now slice 25.

### Where the new initiative sits

[I-116](specs/i116-public-deck-lists-a-curated-set-of-public-decks-anyone-can-read.md) is Later. Its slices 1 to 3 hold only the curator's own public decks and need nothing that is not on `dev`; other players' decks wait for owner decision D-109, and reports on lists for I-38's report slices.

---

## Sources

Primary pages and announcements:

- EDHREC redesign, 13 October 2026: <https://edhrec.com/articles/changelog-edhrec-redesign>
- EDHREC redesign follow-up, 22 October 2026: <https://edhrec.com/articles/changelog-redesign-follow-up>
- EDHREC performance and filters, 6 November 2026: <https://edhrec.com/articles/changelog-big-performance-upgrades>
- EDHREC Lift, 1 October 2026: <https://edhrec.com/articles/changelog-replacing-synergy-with-lift-on-edhrecs-card-pages>
- EDHREC guide: <https://edhrec.com/guides/how-to-use-edhrec>
- EDHREC FAQ: <https://edhrec.com/faq>
- EDHREC home: <https://edhrec.com/>
- EDHREC Recs: <https://edhrec.com/recs>
- EDHREC on optimization: <https://edhrec.com/articles/is-optimization-ruining-commander-deck-building>
- Moxfield features: <https://github.com/moxfield/moxfield-public/wiki/Features>
- Moxfield Patreon: <https://www.patreon.com/moxfield/membership>
- Archidekt guide: <https://edhrec.com/guides/how-to-use-archidekt-the-mtg-deckbuilding-site>
- Archidekt FAQ: <https://archidekt.com/faq>
- Archidekt interaction simulator: <https://archidekt.com/news/26104256>
- ManaBox: <https://manabox.app/>
- ManaBox on the US App Store: <https://apps.apple.com/us/app/manabox-mtg/id1460407674>
- Deckstats Premium: <https://deckstats.net/premium>
- Deckstats FAQ: <https://deckstats.net/help-articles/faq>
- TappedOut level up: <https://tappedout.net/help-desk/level-up/>
- MTGGoldfish Premium: <https://www.mtggoldfish.com/premium>
- Scryfall syntax: <https://scryfall.com/docs/syntax>
- Scryfall API: <https://scryfall.com/docs/api>
- Commander Spellbook Find My Combos: <https://commanderspellbook.com/find-my-combos/>
- Commander Spellbook about: <https://commanderspellbook.com/about/>
- Commander Spellbook Patreon: <https://www.patreon.com/commanderspellbook/about>
- DeckCheck: <https://deckcheck.co/>
- DeckCheck support: <https://deckcheck.co/support>
- DeckCheck pricing: <https://deckcheck.co/get-more>
- Farseek: <https://farseek.ai/>
- Farseek terms: <https://farseek.ai/terms>
- CommanderSalt: <https://www.commandersalt.com/>
- CommanderSalt support: <https://buymeacoffee.com/commandersalt.com?l=en>
- Mana For Cards comparison: <https://www.manaforcards.com/mana-for-cards-vs-manabox.html>

Dated player threads:

- March 2025, Archidekt or Moxfield: <https://www.reddit.com/r/EDH/comments/1jlvdik/archidekt_or_moxfield_or/>
- April 2025, deck-builder apps: <https://www.reddit.com/r/EDH/comments/1k49c28/which_deck_builder_app_do_you_use_and_why/>
- August 2025, Archidekt ads: <https://www.reddit.com/r/EDH/comments/1mifciq/ads_make_archidekt_annoying_and_unusable/>
- April 2025, power-level calculators: <https://www.reddit.com/r/EDH/comments/1js7a1o/how_useful_are_online_power_level_calculators/>
- January 2025, DeckCheck: <https://www.reddit.com/r/EDH/comments/1i01xfu/anyone_else_used_deckcheckco_really_enjoying_it/>
- May 2026, CommanderSalt: <https://www.reddit.com/r/EDH/comments/1toxzcy/how_reliable_is_commandersalt/>
- 2018, Deckstats and TappedOut: <https://www.reddit.com/r/EDH/comments/9r0ujz/should_i_be_using_tappedout_instead_of_deckstats/>
- 2024, SuperBrew Commander: <https://www.reddit.com/r/magicTCG/comments/1abc3no/mtggoldfish_superbrew_does_not_work_with/>

### Added 9 November 2026

Read on 9 November 2026 unless another date is given. "Search summary" marks a page that refused automated reads and is known only from a search engine's summary.

Traffic estimates (Semrush, September 2026 data, pages updated 11–14 October 2026; Similarweb, October 2026 data):

- Semrush, scryfall.com: <https://www.semrush.com/website/scryfall.com/overview/>
- Semrush, moxfield.com: <https://www.semrush.com/website/moxfield.com/overview/>
- Semrush, edhrec.com: <https://www.semrush.com/website/edhrec.com/overview/>
- Semrush, archidekt.com: <https://www.semrush.com/website/archidekt.com/overview/>
- Semrush, mtggoldfish.com: <https://www.semrush.com/website/mtggoldfish.com/overview/>
- Semrush, tappedout.net: <https://www.semrush.com/website/tappedout.net/overview/>
- Semrush, edhtop16.com: <https://www.semrush.com/website/edhtop16.com/overview/>
- Similarweb, Moxfield against EDHREC: <https://www.similarweb.com/website/moxfield.com/vs/edhrec.com>
- Similarweb, Archidekt competitors: <https://www.similarweb.com/website/archidekt.com/competitors>

Growth history and citable data:

- EDHREC About: <https://edhrec.com/about-us>
- EDHREC, interview with Don Miner, 16 October 2025: <https://edhrec.com/articles/edhrec-founder-don-miner-to-speak-at-mv-con-2025>
- EDHREC, 10 million unique decks, 14 September 2026: <https://edhrec.com/articles/edhrec-hits-10-million-unique-decks-from-past-two-years>
- EDHREC and Archidekt partnership, 8 April 2019 (date from a search summary): <https://edhrec.com/articles/archidekt-and-edhrec-announce-partnership>
- EDHREC salt vote results, 16 October 2026: <https://edhrec.com/articles/salt-vote-results-2026>
- EDHREC, a statistical look at 2025, 26 November 2025: <https://edhrec.com/articles/a-statistical-look-at-almost-a-year-in-commander-2025>
- StarCityGames, Moxfield's social platform announcement, 14 November 2022: <https://articles.starcitygames.com/magic-the-gathering/moxfield-announces-social-media-platform-dedicated-to-magic-the-gathering/>
- TappedOut forum, "Is TappedOut dying?", 19–23 November 2020: <https://tappedout.net/mtg-forum/tappedout/is-tappedout-dying>
- Google Search spam policies: <https://developers.google.com/search/docs/essentials/spam-policies>
- Inked Gaming, Moxfield artist feature, on the July 2019 launch (search summary): <https://www.inkedgaming.com/blogs/news/inked-gaming-artist-feature-moxfield>
- mtg.wiki, Scryfall's October 2016 launch (search summary): <https://mtg.wiki/page/Scryfall>
- EDHREC, "Top 10 cEDH Decks of 2025", citing EDHTop16 conversion rates: <https://edhrec.com/articles/the-top-10-cedh-decks-of-2025>
- 17lands public datasets, tutorial of 31 December 2023: <https://joelnitta-home.pages.dev/posts/2023-12-31_17lands-intro>

New competitors and facts:

- DeckFlow mana base analyzer: <https://www.deckflow.gg/manabase>
- EDHTuner methodology: <https://edhtuner.com/methodology>
- EDHTuner FAQ: <https://edhtuner.com/faq>
- EDHTuner land study (land test dated 23 October 2026): <https://edhtuner.com/how-many-lands-commander-deck>
- Fetch analyser: <https://www.fetch-mtg.com/analyse>
- Playgroup.gg About (updated 9 November 2026): <https://playgroup.gg/about>
- Playgroup.gg Research: <https://playgroup.gg/research>
- Playgroup.gg Turn Order: <https://playgroup.gg/commander/turn-order>
- Playgroup.gg seat-parity experiment, 9 September 2026: <https://playgroup.gg/posts/100-playgroup-experiments-testing-a-fix-for-going-first>
- Playgroup.gg tier list: <https://playgroup.gg/commanders/tier-list>
- Playgroup.gg deck template: <https://playgroup.gg/commander/deck-template>
- Playgroup.gg privacy policy, updated 3 November 2026: <https://playgroup.gg/privacy>
- Playgroup.gg supporter tiers (search summary): <https://playgroup.gg/premium>
- mtgcommander.ai: <https://mtgcommander.ai/>
- mtgcommander.ai on Patreon: <https://www.patreon.com/MTGCommanderAI>
- ManaForge comparison page: <https://manaforge.tools/en/blog/manaforge-vs-moxfield-vs-archidekt>
- mtg-mcp-server on Glama: <https://glama.ai/mcp/servers/Cladios34/mtg-mcp-server/tools/simulate_opening_hands>
- BlueprintMTG launch post, July 2026: <https://www.reddit.com/r/EDH/comments/1uqynon/>
- BlueprintMTG launch post, August 2026: <https://www.reddit.com/r/EDH/comments/1vzwh0m/>
- Moxfield editor preview, 28 September 2026: <https://www.reddit.com/r/Moxfield/comments/1wsnch7/>

Corrections:

- ManaTap pricing: <https://www.manatap.ai/pricing>
- Farseek blog, published 2 April 2026, updated 11 October 2026: <https://farseek.ai/blog/chatgpt-fails-commander-deckbuilding>
- MTG Master search result, Product Hunt: <https://www.producthunt.com/@edlimir>
- EDHTop16 `llms.txt`, last updated 3 January 2025: <https://edhtop16.com/llms.txt>
- EDHTop16 GraphQL endpoint, queried 9 November 2026: <https://edhtop16.com/api/graphql>
- TopDeck.gg Developer Terms, effective 27 October 2026: <https://topdeck.gg/developer-terms>
- TopDeck.gg tournaments API v2: <https://topdeck.gg/docs/tournaments-v2>
- Archidekt interaction simulator, about September 2026: <https://archidekt.com/news/26104256>

Monetization and constraints:

- Untapped.gg Premium: <https://mtga.untapped.gg/premium>
- TopDecked on the US App Store: <https://apps.apple.com/us/app/topdecked/id1173388234>
- TopDecked Powered features: <https://topdecked.com/articles/powered-features>
- Deckbox Premium: <https://deckbox.org/premium>
- ManaBox subscriptions guide: <https://manabox.app/guides/general/subscriptions/>
- ManaBox US App Store review feed, 250 most recent reviews (13 November 2024 to 6 November 2026): <https://itunes.apple.com/us/rss/customerreviews/page=1/id=1460407674/sortby=mostrecent/json>
- Draftsim Premium, 19 February 2026: <https://draftsim.com/?p=269684>
- EDHREC terms, effective 6 August 2024: <https://edhrec.com/terms>
- Wizards Fan Content Policy, last updated 15 November 2017: <https://company.wizards.com/en/legal/fancontentpolicy>
- Paddle pricing: <https://www.paddle.com/pricing>
- Lemon Squeezy pricing: <https://www.lemonsqueezy.com/pricing>
- Stripe Tax pricing: <https://stripe.com/tax/pricing>

Affiliate programmes and seller hand-offs:

- Mana Pool affiliates: <https://manapool.com/affiliates>
- Mana Pool seller fees and timeline: <https://manapool.com/seller-info>
- Mana Pool mass entry and integrations: <https://manapool.com/mass-entry-info>
- Mana Pool, Moxfield integration, 30 May 2025: <https://manapool.com/library/platform/2025/05/30/moxfield-manapool-integration.html>
- Moxfield affiliate disclosures (search summary): <https://sorcery.moxfield.com/help/disclosures>
- TCGplayer affiliate programme: <https://docs.tcgplayer.com/docs/tcgplayer-affiliate-program>
- TCGplayer affiliate programme, docs v1.38.0: <https://docs.tcgplayer.com/v1.38.0/docs/tcgplayer-affiliate-program>
- TCGplayer developer docs: <https://docs.tcgplayer.com/docs>
- TCGplayer fees (search summary): <https://help.tcgplayer.com/hc/en-us/articles/201357836-Fees>
- EDHREC and Card Kingdom, 5 May 2017: <https://edhrec.com/articles/announcing-edhrec-and-card-kingdom-partnership>
- Cardmarket API help: <https://help.cardmarket.com/en/cardmarket-api>
- Cardmarket affiliate programme (returned 404; search summary): <https://help.cardmarket.com/en/AffiliateProgram>
- EDHREC and Cardmarket, 10 February 2026: <https://edhrec.com/articles/introducing-the-cardmarket-x-edhrec-partnership-for-eu-users/>
- Archidekt FAQ: <https://archidekt.com/faq>

Archidekt editor updates (each post's edited date):

- 20 November 2025: <https://archidekt.com/news/17621845>
- 21 January 2026: <https://archidekt.com/news/19248512>
- 6 March 2026: <https://archidekt.com/news/20605672>
- 15 May 2026: <https://archidekt.com/news/22633051>
- 27 July 2026: <https://archidekt.com/news/24799503>

Player threads (Arctic Shift archive scores, queried 9 November 2026):

- March 2025, "Nuh Uh! Manabox Says It's A 3!": <https://www.reddit.com/r/EDH/comments/1j3r30v/>
- August 2026, EDHREC's combo section: <https://www.reddit.com/r/EDH/comments/1vrt8ww/>
- November 2025, two-card infinites that need a third card: <https://www.reddit.com/r/EDH/comments/1oxuhqy/>
- April 2025, Scryfall cheat sheet: <https://www.reddit.com/r/EDH/comments/1k0ih2q/>
- June 2025, Scryfall Tagger PSA: <https://www.reddit.com/r/EDH/comments/1lc7cu9/>
- October 2026, Scryfall tags to find similar cards: <https://www.reddit.com/r/EDH/comments/1wxxui2/>
- January 2026, OffMeta: <https://www.reddit.com/r/EDH/comments/1q8czkc/>
- March 2026, EDHREC suggestions with a grain of salt: <https://www.reddit.com/r/EDH/comments/1rl9bfa/>
- 31 December 2025, "Do not use AI": <https://www.reddit.com/r/EDH/comments/1q0epg2/>
- October 2026, a builder that "doesn't use AI": <https://www.reddit.com/r/EDH/comments/1x7wicf/>
- October 2026, "New EDHREC Design": <https://www.reddit.com/r/EDH/comments/1x7v653/>
- October 2026, EDHREC redesign on r/magicTCG: <https://www.reddit.com/r/magicTCG/comments/1x56apg/>
- August 2026, Moxfield mobile ads: <https://www.reddit.com/r/EDH/comments/1vhlzqj/>
- October 2026, which site players use: <https://www.reddit.com/r/EDH/comments/1wv8mf7/>

AI unit economics and the marketplace path:

- Anthropic pricing: <https://platform.claude.com/docs/en/about-claude/pricing>
- Anthropic prompt caching: <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- OMR on Cardmarket, 16 March 2021: <https://omr.com/en/daily/cardmarket-trading-card-platform>
- eBay Form 10-Q on the TCGplayer acquisition: <https://www.sec.gov/Archives/edgar/data/1065088/000106508822000030/ebay-20220930.htm>
- Digital Services Act, Articles 29 and 30 (transcription; EUR-Lex refused automated reads): <https://www.eu-digital-services-act.com/Digital_Services_Act_Article_30.html>
- Cardmarket DAC7 information, 1 November 2023: <https://news.cardmarket.com/en/Magic/DAC7-information>
- Herbert Smith Freehills Kramer on the Omnibus Directive and marketplaces: <https://www.hsfkramer.com/notes/tmt/2020-07/omnibus-directive-a-new-deal-for-eu-consumers-part-3>
- INC on platform information duties in France since 1 January 2018: <https://www.inc-conso.fr/node/10164>
- Service-Public, the 14-day withdrawal right (verified 1 January 2026): <https://www.service-public.gouv.fr/particuliers/vosdroits/F10485>
- EBA Single Rulebook Q&A 2020_5354: <https://www.eba.europa.eu/single-rule-book-qa/qna/view/publicId/2020_5354>
- Paytechlaw on the commercial-agent exemption: <https://paytechlaw.com/en/commercial-agent-exemption-zag/>
- Osborne Clarke on GPSR duties for online marketplaces: <https://www.osborneclarke.com/insights/navigating-eus-new-gpsr-obligations-are-introduced-online-marketplaces>

### Added 11 November 2026

Read on 10 and 11 November 2026 unless another date is given. "Search summary" marks a page known only from a search engine's summary, and "fan source" a community site rather than the publisher.

Corrections to sections 1, 8 and 10:

- Scryfall FAQ, deck limits: <https://scryfall.com/docs/faqs/about-scryfall-deck-limits-15>
- Scryfall FAQ, printing cards: <https://scryfall.com/docs/faqs/how-do-i-print-cards-11>
- Scryfall FAQ, the deck tray: <https://scryfall.com/docs/faqs/where-did-the-deck-tray-or-add-to-deck-button-go-19>
- Moxfield production JavaScript, referenced by the 14 May 2026 capture: <https://assets.moxfield.net/assets/assets/moxfield.cef6c321948dbc3a893f.js>
- Wayback capture of Moxfield's packages help page, 14 May 2026: <https://web.archive.org/web/20260514164209/https://moxfield.com/help/help-articles/what-are-packages>
- r/Moxfield, the Visual Grid change, 24 October 2026: <https://www.reddit.com/r/Moxfield/comments/1xdtnlo/>
- Wizards, Commander Brackets Beta Update, 22 April 2025: <https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-april-22-2025>
- MTG DeckForge AI on the App Store, 10 April 2026: <https://apps.apple.com/app/id6761282679>
- Untap AI on the App Store, released 26 May 2026: <https://apps.apple.com/app/id6768833564>
- iTunes lookup, Mythic Tools MTG: <https://itunes.apple.com/lookup?id=1669698500&country=us>
- Mythic Tools MTG on the US App Store: <https://apps.apple.com/us/app/mythic-tools-mtg/id1669698500>
- Mythic Tools MTG US review feed, 169 reviews (20 July 2024 to 9 November 2026): <https://itunes.apple.com/us/rss/customerreviews/page=1/id=1669698500/sortby=mostrecent/json>
- EDHREC, introducing FABREC, 16 November 2022: <https://edhrec.com/articles/introducing-fabrec-the-best-deckbuilding-tool-for-flesh-and-blood-tcg>

Section 12, Hearthstone and Marvel Snap:

- Hearthstone, Smart Deck Builder, 28 March 2019: <https://hearthstone.blizzard.com/en-us/news/22938500/developer-insights-smart-deck-builder>
- Hearthstone, Deck Recipes and Suggest a Card, 8 March 2016: <https://hearthstone.blizzard.com/en-us/blog/20056279>
- Hearthstone, deck importing, 1 June 2017: <https://hearthstone.blizzard.com/en-us/blog/20811880>
- Hearthstone 32.2 patch notes, 24 April 2025: <https://hearthstone.blizzard.com/en-us/news/24198086>
- Hearthstone 33.6 patch notes, 29 September 2025: <https://hearthstone.blizzard.com/en-us/news/24232759/33-6-patch-notes>
- Hearthstone 35.0 patch notes, 9 March 2026: <https://hearthstone.blizzard.com/news/24267727/35-0-patch-notes>
- Hearthstone Top Decks, loaner decks, 24 March 2025 (fan source): <https://www.hearthstonetopdecks.com/free-new-returning-decks-6-loaner-decks-to-choose-from>
- HSReplay, card mulligan data, 23 July 2020: <https://articles.hsreplay.net/2020/07/23/card-mulligan-data/>
- Firestone wiki, Premium features, edited 10 April 2026: <https://github.com/Zero-to-Heroes/firestone/wiki/Premium-features>
- Marvel Snap patch notes, 5 December 2023: <https://marvelsnap.com/?p=31>
- Marvel Snap patch notes, 6 January 2026: <https://marvelsnap.com/?p=91750>
- r/MarvelSnap, "The auto deck builder is the best addition to the game in months", 17 January 2024: <https://www.reddit.com/r/MarvelSnap/comments/1997muq/>
- Snap.fan, Data Analysis Guide, 27 April 2024: <https://snap.fan/guides/data-analysis-guide/>
- Marvel Snap Zone, tier list, 27 July 2026 (search summary): <https://marvelsnapzone.com/?p=137301>

Section 12, Yu-Gi-Oh!, Pokémon, Shadowverse, Gwent and Legends of Runeterra:

- Game8, Master Duel 2.1.0, updated 7 November 2024 (fan source): <https://game8.co/games/Yu-Gi-Oh-Master-Duel/archives/483223>
- YGOrganization, Master Duel 2.1.0, 31 October 2024 (fan source): <https://ygorganization.com/master-duel-2-1-0-version-update/>
- Master Duel Meta, 2.3.0, 7 May 2025 (fan source): <https://www.masterduelmeta.com/articles/news/may-7-2025/master-duel-leaks/>
- Master Duel Meta, WCS team rules, 29 July 2025: <https://www.masterduelmeta.com/articles/quick-news/july-29-2025/wcs-rules/>
- Master Duel Meta, card usage update, 5 August 2026 (search summary): <https://www.masterduelmeta.com/articles/news/august-05-2026/card-usage-update/>
- Master Duel Meta, tier list (search summary): <https://masterduelmeta.com/tier-list>
- Konami, Genesys point caps, 30 September 2025: <https://yugiohblog.konami.com/2025/genesys/different-point-caps-what-to-expect/>
- Yu-Gi-Oh! Genesys event page, event of 22 September 2025: <https://www.yugioh-card.com/eu/event/yu-gi-oh-genesys/>
- YGOPRODeck banlist (search summary): <https://ygoprodeck.com/banlist/>
- Duel Deck Studio (`ygo-ai-bench`), created 30 April 2026: <https://github.com/maskdotdev/ygo-ai-bench>
- Serebii, Pokémon TCG Pocket decks (fan source): <https://serebii.net/tcgpocket/themedecks.shtml>
- Serebii, Pocket 2D share codes, 29 July 2026 (fan source): <https://www.serebii.net/news/2026/29-July-2026.shtml>
- GameWith, Pocket auto-build (fan source, search summary): <https://gamewith.net/pokemon-tcg-pocket/48497>
- Untapped.gg, Pocket tier list (search summary): <https://pocket.untapped.gg/en/tier-list>
- Pokémon TCG Live known-issues tracker, edited 1 October 2026: <https://community.pokemon.com/en-us/discussion/23664/pokemon-tcg-live-known-issues-tracker-updated-04-24-26>
- Limitless tools: <https://www.limitlesstcg.com/tools>
- Limitless decklist page with "Open in Builder" (search summary): <https://www.limitlesstcg.com/decks/list/4160>
- Play Limitless, decklist submission: <https://docs.limitlesstcg.com/player/decklists>
- Limitless developer documentation: <https://docs.limitlesstcg.com/developer>
- Limitless Labs, event 0070 matchups, 12 to 14 June 2026: <https://labs.limitlesstcg.com/0070/decks/other/matchups>
- DeckSense on the App Store, 1.0.10, 5 September 2026: <https://apps.apple.com/app/id6759741802>
- Pokémon TCG AI Battle Challenge: <https://ptcg-abc.pokemon.co.jp/?lang=en>
- Shadowverse: Worlds Beyond, deck system page: <https://shadowverse-wb.com/en/system/cardbattle/deck/>
- Shadowverse: Worlds Beyond, Deck Portal: <https://shadowverse-wb.com/en/deck/beginner/build/>
- Shadowverse: Worlds Beyond, deck-type quiz, 29 December 2025 to 13 January 2026: <https://collaboration.shadowverse-wb.com/frieren/en/deck_shindan/result01>
- CD PROJEKT RED, Gwent provisions, 4 February 2022: <https://www.playgwent.com/en/news/41252/gwents-design-01-provision>
- Riot Games, LoRDeckCodes: <https://github.com/RiotGames/LoRDeckCodes>
- Riot Games, Path of Champions, 16 December 2022: <https://support.riotgames.com/ar-ae/legends-of-runeterra/gameplay/guide-to-the-path-of-champions>

Section 12, MTG Arena and Magic analytics:

- MTG Arena FAQ: <https://magic.wizards.com/en/mtgarena/faq>
- Arena patch notes 2026.57.50 (search-index text): <https://mtgarena-support.wizards.com/hc/en-us/articles/47748861568916-Patch-Notes-2026-57-50>
- Arena patch notes 2025.46.20 (search-index text): <https://mtgarena-support.wizards.com/hc/en-us/articles/35805365023124-Patch-Notes-2025-46-20>
- Draftsim, Arena Brawl precon, updated 19 May 2025 (search summary): <https://draftsim.com/mtg-arena-brawl-precon/>
- Draftsim, Arena Brawl weight, updated 11 October 2025: <https://draftsim.com/mtg-arena-brawl-weight/>
- Wizards, MTG Arena announcements, Brawl matchmaking updated 20 May 2026: <https://magic.wizards.com/en/news/mtg-arena/announcements-may-18-2026>
- TopDecked on the US App Store (version history): <https://apps.apple.com/us/app/topdecked-mtg/id1173388234>
- StarCityGames on 17lands, 25 March 2021 (search summary): <https://articles.starcitygames.com/2021/03/25/using-17lands-com-as-a-resource-to-improve-at-limited/>
- cedhstats, About: <https://cedhstats.org/about>
- ScrollVault, how the bracket calculator works, 7 April 2026: <https://scrollvault.net/posts/how-scrollvault-bracket-calculator-works.html>
- SpellRack, accuracy, "Public benchmark · 2026-11-10": <https://spellrack.com/accuracy>
- Nerd Leagues, Commander bracket calculator, updated 10 August 2026: <https://www.nerdleagues.com/how-it-works/commander-bracket-calculator>
- r/mtg, a Commander generator, snapshot of 18 February 2026 of a post from about May 2025: <https://reddit.sentinel-team.org/posts/1r7ab6i/snapshots/2026-02-18T03%3A20%3A00.59355Z>

Section 12, community tools and official rules for other games:

- arkham.build releases, v1.6.3 (15 September 2024) to v4.3.0 (30 October 2026): <https://api.github.com/repos/arkham-build/arkham.build/releases>
- arkham.build v2.10.2, 19 January 2025: <https://github.com/arkham-build/arkham.build/releases/tag/v2.10.2>
- arkham.build v3.1.0, 30 June 2025: <https://github.com/arkham-build/arkham.build/releases/tag/v3.1.0>
- arkham.build v3.5.0, 22 August 2025: <https://github.com/arkham-build/arkham.build/releases/tag/v3.5.0>
- arkham.build v3.6.0, 21 October 2025: <https://github.com/arkham-build/arkham.build/releases/tag/v3.6.0>
- arkham.build v3.8.0, 9 January 2026: <https://github.com/arkham-build/arkham.build/releases/tag/v3.8.0>
- Arkham Cards on the US App Store, v6.3.7: <https://apps.apple.com/us/app/arkham-cards/id1424000351>
- RingsDB fellowships, 4 December 2017 and 15 August 2023, and the listing: <https://ringsdb.com/fellowship/view/3786/our-fellowship-for-attack-on-dol-guldur>, <https://ringsdb.com/fellowship/view/10404/thering-maker>, <https://ringsdb.com/fellowships>
- NetrunnerDB API v3, snapshots, formats and restrictions: <https://api.netrunnerdb.com/api/v3/public/snapshots>, <https://api.netrunnerdb.com/api/v3/public/formats>, <https://api.netrunnerdb.com/api/v3/public/restrictions>
- NetrunnerDB decklist, published 5 July 2018: <https://netrunnerdb.com/en/decklist/6092a490-4d1a-4f83-b9eb-440e7d07c657>
- Decks of KeyForge, About SAS, and the bundle holding its release notes (the file name changes on each deploy): <https://decksofkeyforge.com/about/sas>, <https://decksofkeyforge.com/static/js/main.b8088841.js>
- Decks of KeyForge README, last push 31 October 2026: <https://github.com/CorayThan/decks-of-keyforge>
- SW-Unlimited-DB, website update, 21 May 2026: <https://sw-unlimited-db.com/community/website-update-31-may-2026/>
- Karabast PR #2390, merged 22 September 2026: <https://github.com/SWU-Karabast/forceteki/pull/2390>
- Star Wars: Unlimited, "Twin Suns 101", 28 May 2026: <https://starwarsunlimited.com/articles/twin-suns-101>
- Piltover Archive update, 22 June 2025: <https://piltoverarchive.com/news/piltover-archive-update-whats-new>
- riftbound.gg getting started, updated 5 July 2025: <https://riftbound.gg/?p=393>
- Riftbound Companion feedback board: <https://riftboundcompanion.featurebase.app/>
- Riftbound core rules patch notes, 24 October 2025: <https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-patch-notes/>
- Flesh and Blood Tournament Rules and Policy §9: <https://rules.fabtcg.com/en/trp/09-special-formats/>
- Flesh and Blood, GEM Deck Builder (search summary): <https://legacy.fabtcg.com/en/articles/introducing-gem-deck-builder/>
- games.gg, Lorcana Coconut rules, 29 July 2026: <https://games.gg/news/disney-lorcana-coconut-format-official-rules/>
- inkDecks event page (search summary): <https://inkdecks.com/lorcana-tournaments/into-the-inklands-championship-tournament-decks-626>
- Inkborn Forge, Deck Insights, 13 August 2026: <https://inkbornforge.substack.com/p/supporter-feature-deck-insights>
- lorcana.gg tier list (search summary): <https://lorcana.gg/tier-list>
- onepiece.gg meta report and an OPTCG database (search summaries): <https://onepiece.gg/ranked-optcg-meta-report-op08-week-5-best-ladder-decks/>, <https://optcg-cloudflare.pages.dev/>
- One Piece Card Game rules, 2-on-2, 3-on-3 and comprehensive (search summaries): <https://en.onepiece-cardgame.com/pdf/rule_2on2.pdf>, <https://en.onepiece-cardgame.com/pdf/rule_3on3.pdf>, <https://en.onepiece-cardgame.com/pdf/rule_comprehensive.pdf>
- Sorcery TCG news, Curiosa.io and the Codex, 5 December 2025: <https://sorcerytcg.com/news/gothic-descends-curiosa-io-updated-codex-refreshed-and-a-12-hour-livestream-awaits>
- altered.gg digital services Q&A (search summary): <https://www.altered.gg/en-us/qa/qa-digital-services>
- GamingTrend, Altered returns via print-on-demand, 12 September 2026: <https://gamingtrend.com/news/the-altered-tcg-returns-via-print-on-demand/>

### Added 12 November 2026

Read on 12 November 2026 unless another date is given. "Search summary" marks a page known only from a search engine's summary; "403" or "404" marks a page that refused or lacked an automated read.

Section 14, piloting (I-99):

- Wizards of the Coast, Introducing Commander Brackets Beta, 11 February 2025: <https://magic.wizards.com/en/news/announcements/introducing-commander-brackets-beta>
- Wizards of the Coast, Commander Brackets Beta Update, 21 October 2025: <https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025>
- EDHREC, Mike Carrozza, "Am I the Bolas? – Big Turn for Me, but Not for Thee", 9 September 2026: <https://edhrec.com/articles/am-i-the-bolas-big-turn-for-me-but-not-for-thee/>
- EDHREC, Mike Carrozza, "Am I the Bolas? – Slowing Games Down", 1 October 2025: <https://edhrec.com/articles/am-i-the-bolas-slowing-games-down>
- EDHREC, Cas Hinds, "The Top 5 Most Annoying Cards/Mechanics to Track in Commander", 22 December 2025: <https://edhrec.com/articles/the-top-5-most-annoying-cards-mechanics-to-track-in-commander>
- Commander's Herald, Amanda Stevens, "Beyond Rule Zero: You're Not Going to Like Every Game of Commander", 16 January 2023: <https://commandersherald.com/beyond-rule-zero-youre-not-going-to-like-every-game-of-commander/>
- Commander's Herald, Elliot Raff, "The Trouble With Triggers", 10 December 2022: <https://commandersherald.com/the-trouble-with-triggers/>
- Magic Judges, Teenage Mutant Ninja Turtles Missed Triggers Guide, 8 March 2026: <https://blogs.magicjudges.org/rules/2026/03/08/magic-the-gathering-teenage-mutant-ninja-turtles-missed-triggers-guide/>
- TappedOut forum, "Keeping track of the stack", 1 August 2020: <https://tappedout.net/mtg-forum/commander/keeping-track-of-the-stack>
- BoardGameGeek wiki, Weight (search summary; 403): <https://boardgamegeek.com/wiki/page/weight>
- Rate My Decks (© 2025): <https://ratemydecks.com/en>
- ScryCheck (© 2026): <https://scrycheck.com/>
- EDHTuner, v0.250.0, 11 November 2026: <https://edhtuner.com/>
- r/EDH, chess clock after an 11-hour match, 28 May 2025 (593 points): <https://www.reddit.com/r/EDH/comments/1kxnwe4/>
- r/EDH, lifetap turn timer PSA, 24 March 2025 (530 points): <https://www.reddit.com/r/EDH/comments/1jikepx/>
- r/EDH, commanders that aren't too complex, 6 April 2025 (36 points, 98 comments): <https://www.reddit.com/r/EDH/comments/1jss7qe/>
- r/EDH, steep learning curve and complexity, 4 August 2026 (48 comments): <https://www.reddit.com/r/EDH/comments/1vfcl01/>
- r/EDH, rules for a turn timer, 2 January 2025 (69 comments): <https://www.reddit.com/r/EDH/comments/1hrt48t/>
- r/EDH, precon complexity, 3 September 2026: <https://www.reddit.com/r/EDH/comments/1w69p38/>
- Arctic Shift, the Reddit archive used for title searches (several searches timed out on 12 November 2026): <https://arctic-shift.photon-reddit.com/>

Section 14, coherence (I-100):

- MTG EDH, Card Synergies: <https://mtgedh.com/card-synergies/>
- MTG EDH, home page (posts dated to 10 November 2026): <https://mtgedh.com/>
- EDHREC, Julia Maddalena, "From Synergy to Lift: The Math Behind EDHREC's New Era of Recommendations", 15 December 2025: <https://edhrec.com/articles/from-synergy-to-lift-the-math-behind-edhrecs-new-era>
- Decks of KeyForge, About SAS (read 11 November 2026 by the eleventh pass): <https://decksofkeyforge.com/about/sas>
- EDHREC, "How Much Information Should Be Shared During Rule Zero", 11 June 2026 (cited by I-65): <https://edhrec.com/articles/how-much-information-should-be-shared-during-rule-zero>

Section 14, collecting (I-101) and the folded findings:

- ManaBox, Collector mode guide (undated): <https://manabox.app/guides/collection/collector-mode/>
- ManaBox, Import and export the collection (undated): <https://manabox.app/guides/collection/import-export/>
- Mana Pool support, ManaBox CSV import: <https://support.manapool.com/hc/en-us/articles/21894301054487>
- EchoMTG blog, Pokémon set pages and CSV round-trips (search summary): <https://www.echomtg.com/blog/1086/pok-mon-set-pages-csv-round-trips-and-multi-game-color-filters/>
- mkmcsv, a Cardmarket CSV tool (README): <https://github.com/demogorgon1/mkmcsv>
- Grimoria, Purchase checker help: <https://grimoria.app/help/collection/purchase-checker>
- Cardmarket news, "Changes to Exportable Sales Data", 25 July 2022: <https://news.cardmarket.com/en/Vanguard/Changes-To-Exportable-Order-Data>
- Unity League, a National Duel Commander decklist PDF, December 2025: <https://unityleague.gg/decklists/91701bb5-a8a1-4ed4-b0fb-02c8a47e429a/pdf>
- The Casual Planeswalker, Top 200 Most Reprinted MTG Cards (2026), read to about a third of its length: <https://casualplaneswalker.com/reprints/most-reprinted/>
- mtg.wiki, Collector (search summary; 403): <https://mtg.wiki/page/Collector>
- r/magicTCG, "This guy completed every single regularly printed…", 16 January 2025 (mirror): <https://www.reddit.com/r/magicTCG/comments/1i2ql3h/>
- r/magicTCG comment of February 2026 on three versions per card (mirror snapshot, search summary): <https://reddit.sentinel-team.org/posts/1r270dt/snapshots/2026-02-11T22%3A51%3A55.624387Z>
- TCG Collector (search summary): <https://tcgcollector.com/>
- PSA/DNA Set Registry rules (search summary): <https://www.psacard.com/dnasetregistry/rules>
- Scryfall API documentation (card search, sets), read with a named User-Agent: <https://scryfall.com/docs/api>

### Added 14 November 2026

Read on 14 November 2026 unless another date is given. Section 15 is the review. A page already cited by an earlier pass is not repeated here.

- Archidekt, "Development Update - Collection completion & more", created 2026-11-12T21:34:18Z: <https://archidekt.com/news/28409148>
- EDHREC, changelog category (newest entry still 6 November 2026): <https://edhrec.com/articles/category/changelog>
- Scryfall blog index (newest post still 14 October 2026): <https://scryfall.com/blog>
- Wizards of the Coast, announcements archive: <https://magic.wizards.com/en/news/announcements>
- Moxfield feedback, first screen: <https://moxfield.nolt.io/>
- Moxfield feedback 2749, type and subtype counts, Tobes: <https://moxfield.nolt.io/2749>
- Moxfield feedback 2748, printing and foil on the first menu, IdesHatred: <https://moxfield.nolt.io/2748>
- Mana Grove, home: <https://themanagrove.com/>
- Mana Grove, pricing: <https://themanagrove.com/pricing>
- Mana Grove, Grover, updated 2026-11-11: <https://themanagrove.com/ai-deck-builder>
- PeerPush, Mana Grove listing, published 14 November 2026: <https://peerpush.com/p/mana-grove>
- EDHcheck, updates index: <https://edhcheck.com/updates/>
- EDHcheck, "Budget Alternatives", 8 November 2026: <https://edhcheck.com/updates/budget-alternatives/>
- EDHcheck, "Double-Faced Lands, Bounce Lands, Selvala and Deck Builder Fixes", 8 November 2026: <https://edhcheck.com/updates/double-faced-lands-and-deck-builder-fixes/>
- r/EDH, "Is this bracket 3?", 7 points, 46 comments, 2026-11-14, via Arctic Shift: <https://www.reddit.com/r/EDH/comments/1xw8r3w/is_this_bracket_3/>
- r/EDH, kitchen-table 1v1, 1 point, 2026-11-14, via Arctic Shift: <https://www.reddit.com/r/EDH/comments/1xway85/for_1v1_games_do_you_have_specific_decks_or_use_a/>
- r/CompetitiveEDH, "B4 to Fringe cEDH to cEDH", 76 points, 149 comments, 2026-11-12, via Arctic Shift: <https://www.reddit.com/r/CompetitiveEDH/comments/1xu3orb/b4_to_fringe_cedh_to_cedh/>
- r/CompetitiveEDH, reserved-list mana rocks, 33 points, 76 comments, 2026-11-09, via Arctic Shift: <https://www.reddit.com/r/CompetitiveEDH/comments/1xs48i9/how_needed_are_the_reserved_list_mana_rockslands/>
- Commander Spellbook, home (title and preview image only): <https://commanderspellbook.com/>

### Added 15 November 2026

Read on 15 November 2026 unless another date is given.

Section 16, themes (I-102):

- Wizards of the Coast, Commander Brackets Beta Update, 21 October 2025: <https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025>
- Wizards of the Coast, Introducing Commander Brackets Beta, 11 February 2025: <https://magic.wizards.com/en/news/announcements/introducing-commander-brackets-beta>
- EDHREC, Jeff Girten, "Adapting Your Decks to the Exhibition Bracket (1)", 12 May 2025: <https://edhrec.com/articles/adapting-your-decks-to-the-exhibition-bracket-1>
- EDHREC, Nicholas Lucchesi, "5 Fun Ideas for Building a Bracket 1 Deck", 27 August 2025: <https://edhrec.com/articles/5-fun-ideas-for-building-a-bracket-1-deck>
- EDHREC, Christopher Russell, "NEWS — New EDHREC Feature! Themes!", 10 September 2017: <https://edhrec.com/articles/news-new-edhrec-feature-themes>
- r/EDH, "Is it really that bad not to build your deck around a theme?", 21 January 2026 (171 points, 173 comments): <https://www.reddit.com/r/EDH/comments/1qj2tim/>
- r/EDH, "How much do you care about a deck's theme or aesthetic?", 1 September 2026 (72 points, 157 comments): <https://www.reddit.com/r/EDH/comments/1w4u0yd/>
- r/EDH, "Card ideas needed for Bracket 1/2 deck around an insult theme", 29 October 2026 (30 points, 83 comments): <https://www.reddit.com/r/EDH/comments/1xikh9f/>
- Scryfall syntax guide (the operators each handle uses): <https://scryfall.com/docs/syntax>

Section 16, side decks (I-103):

- Wizards of the Coast, Comprehensive Rules (rules 717, 901, 904): <https://magic.wizards.com/en/rules>
- Archidekt forum, "Planechase Deck Option": <https://archidekt.com/forum/thread/4264342>
- Moxfield, public planar decks (search summaries): <https://moxfield.com/decks/83V1aPoY602YgyE0Mp-F7A>, <https://moxfield.com/decks/ZtPgc8poZEC52JfHnOp9EA>
- r/EDH, "Why is planechase so overpriced", 12 June 2025 (110 points, 92 comments): <https://www.reddit.com/r/EDH/comments/1l9zs13/>
- r/EDH, "Would it be weird to bring planechase cards to a casual commander meeting?", 15 August 2026 (13 points, 22 comments): <https://www.reddit.com/r/EDH/comments/1vp8xt3/>
- r/EDH, "What planes/phenomena and schemes would you recommend for my deck when playing Planechase/…", 14 March 2026: <https://www.reddit.com/r/EDH/comments/1rt4beu/>
- Sportskeeda, March of the Machine Commander decks and their Planechase cards (search summary): <https://sportskeeda.com/esports/news-magic-the-gathering-s-march-machine-commander-decks-contain-new-classic-planechase-cards>
- MTGNexus, a Commander deck built on $20 a month (search summary): <https://www.mtgnexus.com/viewtopic.php?p=96138>

### Added 16 November 2026

Read on 16 November 2026 unless another date is given. Section 17 is the review. A page already cited by an earlier pass is not repeated here.

Rules and products:

- Wizards of the Coast, Eric Levine, "Mystery Booster Commander Edition Update Bulletin", 19 October 2026: <https://magic.wizards.com/en/news/announcements/mystery-booster-commander-edition-update-bulletin>
- Wizards of the Coast, Eric Levine, "Magic: The Gathering | Star Trek Update Bulletin", 6 November 2026: <https://magic.wizards.com/en/news/announcements/star-trek-update-bulletin>
- Wizards of the Coast, Comprehensive Rules effective 6 November 2026 (rules 113.6n, 207.2c, 903.5a–f), the TXT linked from the rules page: <https://media.wizards.com/2026/downloads/MagicCompRules%2020261106.txt>
- Scryfall API, sets list (`mbc`, released 2026-10-19, 80 cards) and card search (`e:mbc f:commander` 70; `o:rulebreaker` 8), read with a named User-Agent: <https://api.scryfall.com/sets>
- Wizards of the Coast, MTG Arena Announcements, 12 October 2026 (Competitive Brawl bans): <https://magic.wizards.com/en/news/mtg-arena/announcements-october-12-2026>
- MTG Arena, Patch Notes 2026.62.0 (HTTP 403; search summary only): <https://mtgarena-support.wizards.com/hc/en-us/articles/52601349064852-Patch-Notes-2026-62-0>

Store events:

- Wizards of the Coast, Commander Limited format page (Commander Draft, Commander Box League): <https://magic.wizards.com/en/formats/commander-limited>
- Wizards of the Coast, "Announcing Commander Play Events: Featuring Sealed and Two-Headed Giant!", 20 June 2025: <https://magic.wizards.com/en/news/announcements/commander-play-featuring-sealed-and-two-headed-giant>
- Wizards Play Network, "Get Ready for Two New Ways to Play Commander", 20 June 2025: <https://wpn.wizards.com/en/news/get-ready-for-two-new-ways-to-play-commander>
- Wizards Play Network, Commander Box League, Teenage Mutant Ninja Turtles: <https://wpn.wizards.com/event/commander-box-league-teenage-mutant-ninja-turtles>
- Wizards Play Network, Commander Box League, Lorwyn Eclipsed (16–22 January 2026): <https://wpn.wizards.com/en/event/commander-box-league-lorwyn-eclipsed>
- Wizards Play Network, Commander Party, Star Trek (search summary): <https://wpn.wizards.com/en/event/commander-party-star-trek>
- TopDeck.gg, "Tournament operations workspace redesign", 24 July 2026 (search summary): <https://topdeck.gg/blog/tournament-operations-workspace-redesign-20260724>

Player threads, via Arctic Shift:

- r/magicTCG, "[MBC] Whtz, the Bibliophile", 2026-08-03, 5,535 points, 643 comments: <https://www.reddit.com/r/magicTCG/comments/1veg2fj/>
- r/EDH, "Full Mystery Booster Commander Edition new Cards are out! Thoughts on Potential Commanders?", 2026-08-03, 199 points, 177 comments: <https://www.reddit.com/r/EDH/comments/1vegsq3/>
- r/EDH, "Speculation/Prediction of Other Cards with Rulebreaker", 2026-07-17, 101 points, 95 comments: <https://www.reddit.com/r/EDH/comments/1uz7rjp/>
- r/EDH, "Who's building a Rulebreaker deck?", 2026-08-28, 13 points, 90 comments: <https://www.reddit.com/r/EDH/comments/1w0qfvx/>
- r/EDH, "Thoughts on Rulebreaker vs '5 color mush'?", 2026-09-16, 38 points, 63 comments: <https://www.reddit.com/r/EDH/comments/1whzaex/>
- r/EDH, "Commander sealed booster box league", 2020-09-24, 20 points, 16 comments: <https://www.reddit.com/r/EDH/comments/iz0my3/>
- r/EDH, "Friend refuses to play because of removal", 2026-11-16, 245 points, 262 comments: <https://www.reddit.com/r/EDH/comments/1xxf50b/>
- r/Moxfield, "Visual grid", 2026-10-23, 38 points, 24 comments: <https://www.reddit.com/r/Moxfield/comments/1xdtnlo/>
- r/Moxfield, "Lemfield - An extension for Moxfield Deckbuilding", 2026-11-12, 7 points: <https://www.reddit.com/r/Moxfield/comments/1xulmim/>
- r/Moxfield, "feature suggestion" (original printing by default), 2026-11-01, 7 points: <https://www.reddit.com/r/Moxfield/comments/1xks3i7/>
- r/Moxfield, "Is there a way to see what cards you play the most across decks", 2026-11-05, 5 points, 5 comments: <https://www.reddit.com/r/Moxfield/comments/1xo89pf/>
- r/Moxfield, "Feature suggestion around public decks", 2026-11-01, 4 points, 5 comments: <https://www.reddit.com/r/Moxfield/comments/1xl4te2/>
- r/Moxfield, "Card scanning tools?", 2026-11-06, 4 points, 9 comments: <https://www.reddit.com/r/Moxfield/comments/1xpjfz1/>
- r/magicTCG, "Why isn't there more outrage about the Shrinkflation happening in 2027?", 2026-11-15, 268 points, 178 comments: <https://www.reddit.com/r/magicTCG/comments/1xwvbo2/>
- Arctic Shift, the Reddit archive used for every thread above (`reddit.com` itself was not fetched): <https://arctic-shift.photon-reddit.com/>

### Added 19 November 2026

Read on 19 November 2026 unless another date is given. Section 18 is the review and [`competitor-feature-matrix.md`](competitor-feature-matrix.md) the matrix. A page already cited by an earlier pass is not repeated here.

Competitors and their products:

- EDHcheck, "EDHcheck AI" (AI deck builder, Rules Judge, card statistics), 17 November 2026: <https://edhcheck.com/updates/edhcheck-ai/>
- EDHcheck, pricing (Premium, Pod Checker, Turn Clock): <https://edhcheck.com/pricing>
- Playgroup.gg, Commander deck builder (no account, scanner in beta): <https://playgroup.gg/commander/deck-builder>
- Playgroup.gg, playtest: <https://playgroup.gg/playtest>
- MTG Agents, Commander deck builder: <https://mtg-agents.com/commander-deck-builder>
- r/ManaBoxApp, the team's Sync post, 2026-06-16, 77 points: <https://www.reddit.com/r/ManaBoxApp/comments/1u7n0vo/>
- r/ManaBoxApp, "three of the most requested features", 2026-07-08, 97 points: <https://www.reddit.com/r/ManaBoxApp/comments/1uquzau/>
- Archidekt, app page ("no plans" for a native app): <https://archidekt.com/app>
- Archidekt forum, the read API (search summary): <https://archidekt.com/forum/thread/40353>
- Moxfield public issues (#102, #143): <https://github.com/moxfield/moxfield-public/issues>
- moxfield-api, an unofficial client: <https://github.com/MarioMH8/moxfield-api>
- Card Kingdom, "Deck Builder: Craft Your Next Deck", 2025-02-07, updated 2025-08-21: <https://blog.cardkingdom.com/deck-builder-craft-your-next-deck/>
- Cockatrice, importing decks (search summary): <https://cockatrice.github.io/docs/db/d91/importing_decks.html>
- Forge README (release 2.0.16, 2026-11-11): <https://github.com/Card-Forge/forge>
- XMage README (release 1.4.63V2, 2026-11-17): <https://github.com/magefree/mage>
- MythicHub, price alerts help (search summary): <https://mythichub.com/help/price-alerts>
- Scryfall, donate: <https://scryfall.com/donate>

Integrations and growth:

- TopDeck.gg, Convoke support in the Discord bot, 4 April 2026: <https://topdeck.gg/blog/convoke-support-discord-bot-20260404>
- Convoke, partners: <https://convoke.games/en/partners>
- Mana Pool, sponsored creators: <https://manapool.com/sponsored-creators>
- AetherHub, content creators (search summary): <https://aetherhub.com/home/contentcreators>
- MTGO, Creator Program 2025 (search summary): <https://mtgo.com/news/mtgo-creator-program-04012025>
- Wizards Play Network, TCGplayer as Preferred Marketplace Partner, 12 November 2025 (search summary): <https://wpn.wizards.com/news/tcgplayer-preferred-marketplace-partner-wpn>
- TCGplayer help, Certified Hobby Shop (search summary): <https://help.tcgplayer.com/hc/en-us/articles/31800035963671>

Player threads, via Arctic Shift (scores are snapshots):

- r/EDH, "Can we ban AI-slop, vibe-coded apps from bring solicited on here?", 2026-04-03, 1,840 points, 336 comments: <https://www.reddit.com/r/EDH/comments/1sba53j/>
- r/EDH, "Shortfall: Your (non-AI) helper to track missing cards", 2026-03-05, 98 points: <https://www.reddit.com/r/EDH/comments/1rls7tx/>
- r/EDH, "Firemind - an AI powered EDH deck analysis tool", 2026-11-07: <https://www.reddit.com/r/EDH/comments/1xqhire/>
- r/magicTCG, "Changes to Moxfield's Bracket Identifier", 2025-02-13, 609 points: <https://www.reddit.com/r/magicTCG/comments/1iolvus/>
- r/EDH, "Playtested the 5 tarkir precons against eachother on moxfield", 2025-03-27, 452 points: <https://www.reddit.com/r/EDH/comments/1jktvj5/>
- r/magicTCG, "AI Deck-builder Won't Stop Adding Counterplay for Carpenter Bees", 2026-09-17, 427 points: <https://www.reddit.com/r/magicTCG/comments/1wj0vvq/>
- r/EDH, "I got tired of multiple Archidekt/Moxfield tabs and made a free multiplayer playtest/goldfishing app", 2026-01-18, 305 points: <https://www.reddit.com/r/EDH/comments/1qgadl8/>
- r/EDH, "What is the deal with decks on moxfield?", 2026-04-15, 275 points: <https://www.reddit.com/r/EDH/comments/1sm7vwh/>
- r/EDH, "Seriously Rogue ads on EDHREC", 2025-07-02, 250 points: <https://www.reddit.com/r/EDH/comments/1lq06ea/>
- r/Moxfield, "Regarding Recent Problematic Ads", 2025-12-16, 244 points: <https://www.reddit.com/r/Moxfield/comments/1pofucy/>
- r/EDH, "EDHREC should really add a nonbo tag (PSA about Zada)", 2026-02-26, 228 points: <https://www.reddit.com/r/EDH/comments/1rfc8x7/>
- r/mtgfinance, "After sharing my $1.7M buylisting tool, I fixed decklist cart optimizers.", 2026-08-20, 221 points: <https://www.reddit.com/r/mtgfinance/comments/1vtlydu/>
- r/EDH, a price check across 190+ Canadian stores, 2026-08-31, 177 points: <https://www.reddit.com/r/EDH/comments/1w3u0gb/>
- r/EDH, "EDHLAB released a mobile Commander app", 2026-11-03, 120 points: <https://www.reddit.com/r/EDH/comments/1xmsp8o/>
- r/EDH, "AI-generated primers?", 2026-02-14, 97 points: <https://www.reddit.com/r/EDH/comments/1r4vk61/>
- r/CompetitiveEDH, a free cEDH analytics tool, 2025-08-12, 95 points: <https://www.reddit.com/r/CompetitiveEDH/comments/1mof66n/>
- r/CompetitiveEDH, "I couldn't find the cEDH deckbuilding tool I wanted, so I built it", 2026-01-05, 93 points: <https://www.reddit.com/r/CompetitiveEDH/comments/1q4pc3i/>
- r/EDH, "Archidekt or Moxfield? Which is better?", 2025-04-02, 140 points, 307 comments: <https://www.reddit.com/r/EDH/comments/1jpnurr/>
- r/EDH, "Non-Moxfield/Archidekt users: what's your pick, and why?", 2026-07-05, 21 points: <https://www.reddit.com/r/EDH/comments/1uo72kh/>
- r/Moxfield, a Moxfield app, 2026-05-31, 9 points: <https://www.reddit.com/r/Moxfield/comments/1tssuoc/>
- r/Moxfield, filter decks by collection, 2026-05-21, 10 points: <https://www.reddit.com/r/Moxfield/comments/1tjblso/>

Accessibility and law (research, not legal advice):

- Publications Office of the EU, Regulation (EU) 2026/1744 (Digital Omnibus on AI), metadata for CELEX 32026R1744: <http://data.europa.eu/eli/reg/2026/1744/oj>
- Publications Office of the EU, Commission Implementing Regulation (EU) 2024/2835 (DSA transparency templates), metadata for CELEX 32024R2835: <http://data.europa.eu/eli/reg_impl/2024/2835/oj>
- Publications Office of the EU, SPARQL endpoint used for both records: <https://publications.europa.eu/webapi/rdf/sparql>
- NicFab, the Digital Omnibus on AI in the Official Journal: <https://www.nicfab.eu/en/posts/digital-omnibus-ai-official-journal/>
- Cuatrecasas, "Digital Omnibus on AI has been published": <https://www.cuatrecasas.com/en/spain/intellectual-property/art/digital-omnibus-ai-has-been-published>
- European Commission, "Commission publishes Code of Practice on marking and labelling AI-generated content", 10 June 2026: <https://digital-strategy.ec.europa.eu/en/news/commission-publishes-code-practice-marking-and-labelling-ai-generated-content>
- Jones Day, on the final Code of Practice, June 2026 (search summary): <https://www.jonesday.com/en/insights/2026/06/european-commission-publishes-final-code-of-practice-on-marking-and-labelling-aigenerated-content>
- PPC Land, the Council's mandate on the data Omnibus (search summary): <https://ppc.land/eu-council-agrees-4-month-cookie-re-ask-wait-for-digital-omnibus-talks/>
- IAPP, member states' negotiating stance (search summary): <https://iapp.org/news/a/eu-member-states-finalize-digital-omnibus-negotiating-stance>
- ETSI, EN 301 549 v4.1.1, published folder dated 2 September 2026: <https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/>
- Deque, on EN 301 549 v4.1.1 (search summary): <https://www.deque.com/fr/blog/en-301-549-v4-1-1-is-final-what-changed-what-it-means-and-what-you-should-do/>
- DWT, European Accessibility Act ICT standards update, September 2026 (search summary): <https://www.dwt.com/insights/2026/09/european-accessibility-act-ict-standards-update>
- Landot avocats, décret n° 2026-816, 26 August 2026: <https://blog.landot-avocats.net/2026/08/26/evolution-des-regles-daccessibilite-des-personnes-en-situation-de-handicap-aux-services-de-communication-au-public-en-ligne/>
- CCPC (Ireland), European Accessibility Act guidelines for microenterprises: <https://www.ccpc.ie/business/enforcement/accessibility/european-accessibility-act-guidelines-for-microenterprises/>

Engineering and operations:

- Prisma, `migrate diff`: <https://docs.prisma.io/docs/cli/migrate/diff>
- Vercel, Deployment Checks: <https://vercel.com/docs/deployment-checks>
- Vercel changelog, blocking promotions with GitHub Actions: <https://vercel.com/changelog/block-vercel-deployment-promotions-with-github-actions>
- Vercel, firewall rate limiting (search summary): <https://vercel.com/docs/security/vercel-waf/rate-limiting>
- Next.js, Content Security Policy guide: <https://nextjs.org/docs/app/guides/content-security-policy>
- Martin Fowler, "Eradicating Non-Determinism in Tests": <https://www.martinfowler.com/articles/nonDeterminism.html>
- Arkency, "Weekly quarantine": <https://blog.arkency.com/weekly-quarantine/>
- GitHub changelog, improved detection for withdrawn Dependabot alerts, 13 October 2026: <https://github.blog/changelog/2026-10-13-improved-detection-for-withdrawn-dependabot-alerts>
- GitHub Docs, controlling the dependencies updated (search summary): <https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/controlling-dependencies-updated>
- Costbench, Checkly's free plan (search summary): <https://costbench.com/software/browser-testing/checkly/free-plan/>

### Added 19 November 2026 (eighteenth pass)

Read on 19 November 2026 unless another date is given, for section 19. A page already cited by an earlier pass is not repeated here (EDHcheck's pricing and announcement, WPN's Commander Party page, Duel Commander's home page and Moxfield's bundle). Reddit scores are Arctic Shift snapshots.

Leagues and the table:

- Commander's Herald, "Why You Should Consider Starting A Precon League", 15 January 2024: <https://commandersherald.com/why-you-should-consider-starting-a-precon-league/>
- r/EDH, "'Anything in stock' sealed league", 13 April 2025: <https://www.reddit.com/r/EDH/comments/1jy8cmo/>
- r/EDH, "Precon Upgrade League Advice", 3 February 2025: <https://www.reddit.com/r/EDH/comments/1ignn57/>
- r/EDH, "Has your LGS / group done any kind of league?", 9 November 2026: <https://www.reddit.com/r/EDH/comments/1xs6vj5/>
- r/EDH, "I am joining a Precon League … What Precon to go with?", 7 September 2026: <https://www.reddit.com/r/EDH/comments/1wa54gu/>
- r/EDH, "…until I saw the scoring system", 6 January 2026: <https://www.reddit.com/r/EDH/comments/1q59xa3/>
- cedhstats, mirror of TopDeck.gg's "Commander Precon League Week 9", 1 June 2026: <https://cedhstats.org/tournaments/commander-precon-league-week-9>
- Castlog, home and FAQ: <https://castlog.gg/>
- Castlog, Liga-Builder: <https://castlog.gg/features/liga-builder>
- Playgroup, "Rewind 2025, Playgroup Leagues and more", 2 December 2025: <https://playgroup.gg/posts/96-rewind-2025-playgroup-leagues-and-more>
- Playgroup, public API (OpenAPI): <https://playgroup.gg/.well-known/openapi.yaml>
- Playgroup, `llms.txt` (updated August 2026): <https://playgroup.gg/llms.txt>
- Playgroup, Playscore: <https://playgroup.gg/playscore>
- Playgroup, turn-order experiment (updated 19 November 2026): <https://playgroup.gg/commander/turn-order/experiment>
- r/EDH, Playgroup's "Help us test a fix for the going-first advantage", 9 September 2026: <https://www.reddit.com/r/EDH/comments/1wbly08/>
- Nerd Leagues, "Commander pod league" (updated 2 August 2026): <https://www.nerdleagues.com/how-it-works/commander-pod-league>
- WPN, "Commander Nights: The Lord of the Rings: Tales of Middle-earth" (2023): <https://wpn.wizards.com/en/event/commander-nights-the-lord-of-the-rings-tales-of-middle-earth>
- r/EDH, "A rule 0 change that has vastly improved my group's play experience", 20 November 2025: <https://www.reddit.com/r/EDH/comments/1p20rmj/>
- r/EDH, "We asked everyone to describe a game they LOST but still loved", 26 October 2026: <https://www.reddit.com/r/EDH/comments/1xg23fe/>
- Wizards, "Commander Brackets Beta Update – February 9, 2026": <https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-february-9-2026>
- Wizards, "Companion App Update: Magic Player Profiles", 11 February 2026: <https://magic.wizards.com/en/news/announcements/companion-app-update-magic-player-profiles>
- Draftsim, "Companion app exposes alleged LGS fraud", 20 February 2026: <https://draftsim.com/companion-app-exposes-alleged-lgs-fraud/>
- PRISM (undated): <https://prismmtg.netlify.app>
- MythicHub, "Deckbuilder stacks, collection status, proxies", 8 December 2025: <https://mythichub.com/blog/deckbuilder-stacks-collection-status-proxies>
- r/EDH, "How should I represent tokens have never been printed?", 7 May 2026: <https://www.reddit.com/r/EDH/comments/1t5yhvn/>
- SpellBot 24.1.6 on PyPI, 18 November 2026: <https://pypi.org/project/spellbot/>
- SpellBot, features: <https://raw.githubusercontent.com/lexicalunit/spellbot/main/FEATURES.md>
- r/EDH, "Still use spelltable? Time to move over to convoke!", 2 November 2026: <https://www.reddit.com/r/EDH/comments/1xlxcko/>

Content, learning and releases:

- EDHREC, articles feed: <https://edhrec.com/articles/feed>
- EDHREC, commander JSON for Atraxa, Praetors' Voice: <https://json.edhrec.com/pages/commanders/atraxa-praetors-voice.json>
- EDHREC, precons: <https://edhrec.com/precon>
- Draftsim, feed: <https://draftsim.com/feed/>
- The Command Zone, podcast feed: <https://feeds.megaphone.fm/STU7163382979>
- Library of Leng: <https://library-of-leng.com/>
- metagame.info, Commander: <https://metagame.info/en-us/mtg/commander>
- Google, YouTube API Services Developer Policies: <https://developers.google.com/youtube/terms/developer-policies>
- r/EDH, "[PRIMER] Dragonhawk …", 15 October 2026: <https://www.reddit.com/r/EDH/comments/1x6kdfv/>
- r/EDH, "What deck have you written a primer for?", 22 September 2026: <https://www.reddit.com/r/EDH/comments/1wner45/>
- r/EDH, "Which precon should I buy for playing without upgrades?", 26 March 2026: <https://www.reddit.com/r/EDH/comments/1s3vs14/>
- Wizards, "Reality Fracture Buyer's Guide for Commander", 8 September 2026: <https://magic.wizards.com/en/news/feature/reality-fracture-buyers-guide-for-commander>
- Wizards, "Foundations Commander Decklists", 18 September 2026: <https://magic.wizards.com/en/news/announcements/foundations-commander-decklists>
- Draftsim, MTG Commander Precons (prices updated 6 November 2026): <https://draftsim.com/commander-precons/>
- Grimoria, Precon Upgrades (v2.5.6): <https://www.grimoria.app/help/deckbuilder/precon-upgrades>
- Grimoria, spoiler cards (v2.5.6): <https://grimoria.app/help/discovery/spoiler-cards>
- Nerd Leagues, importing a precon (updated 2 August 2026): <https://www.nerdleagues.com/how-it-works/import-precon>
- Wizards, "Secret Lair: My Arrakis! My Superdrop", 18 November 2026: <https://magic.wizards.com/en/news/announcements/secret-lair-my-arrakis-my-superdrop>
- MTG Judges, "Name the Rule", Unofficial Update Bulletin, TMNT edition, 19 March 2026: <https://blogs.magicjudges.org/nametherule/uub-tmt/>
- Convoke, Twitch extension: <https://convoke.games/en/twitch-extension>

Formats and card pages:

- Duel Commander, announcements: <https://www.duelcommander.org/announcements/>
- Duel Commander, Mystery Booster Commander Edition statement, 28 September 2026: <https://www.duelcommander.org/announcements/2026/09/28/>
- Scryfall API, Lutri, the Spellchaser: <https://api.scryfall.com/cards/named?exact=Lutri,%20the%20Spellchaser>
- Scryfall API, Whtz, the Bibliophile: <https://api.scryfall.com/cards/named?exact=Whtz,%20the%20Bibliophile>
- PDH Home Base, Rule Break Month 4: <https://pdhhomebase.com/rule-break-month-4/>
- PDH Home Base, Rule Break Month 5, 8 November 2026: <https://pdhhomebase.com/rule-break-month-5/>
- PDH Home Base, removing 1v1 rules, 22 May 2025: <https://pdhhomebase.com/removing-1v1-rules-from-the-website/>
- Oathbreaker Rules Committee, February 2026 update: <https://oathbreakermtg.org/oathbreaker-banlist-update-february-2026/>
- Oathbreaker Rules Committee, "Oathbreaker not utilizing Game Changers": <https://oathbreakermtg.org/oathbreaker-not-utilizing-game-changers/>
- Wizards, Oathbreaker format page: <https://magic.wizards.com/en/formats/oathbreaker>
- Canadian Highlander, "Fall 2026 Points Update", 31 August 2026: <https://canadianhighlander.ca/2026/08/31/fall-2026-points-update/>
- Tiny Leaders Reborn, blog: <https://tiny-leaders-reborn.blogspot.com/>
- Draftsim, "PreDH", 27 March 2026: <https://draftsim.com/predh-mtg/>
- EDHcheck, Smothering Tithe card page: <https://edhcheck.com/cards/smothering-tithe/>
- Scryfall, Smothering Tithe: <https://scryfall.com/card/rna/22/smothering-tithe>

### Added 20 November 2026 (nineteenth pass)

All read on 20 November 2026 unless dated otherwise. Reddit scores are Arctic Shift snapshots. Search summaries are marked.

Decks for someone else and build requests:

- r/BudgetBrews, "The Secrets of Strixhaven Secret Santa: Flashback Edition! ($50 Budget Commander Exchange)", 16 June 2026: <https://www.reddit.com/r/BudgetBrews/comments/1u72wm4/>
- r/EDH, "Help me build a gift deck for my girlfriend", 22 October 2026: <https://www.reddit.com/r/EDH/comments/1xck0v3/>
- r/EDH, a playgroup's $50 exchange, 25 August 2024: <https://www.reddit.com/r/EDH/comments/1f12dsj/>
- r/EDH, "Let Me Build You a Commander Deck? (Back to School Edition)", 15 August 2026: <https://www.reddit.com/r/EDH/comments/1vpcysz/>
- r/EDH, "Let me build a deck for you!", 27 October 2026: <https://www.reddit.com/r/EDH/comments/1xgikli/>
- TableCommander, social docs: <https://tablecommander.com/docs/social>
- Archidekt, "Deck help requests", 27 July 2026: <https://archidekt.com/news/24799503>
- TappedOut, "Level up": <https://tappedout.net/help-desk/level-up/>
- TappedOut forum, card suggestions, 22 October 2013: <https://tappedout.net/mtg-forum/tappedout/how-do-you-get-a-good-card-suggestion/>
- Playgroup, "The new Playgroup app and everything else since July", 4 November 2026: <https://playgroup.gg/posts/101-the-new-playgroup-app-and-everything-else-since-july>

Cube, draft and sealed product:

- Archidekt, feature board and "[Builder] Cube/large deck support": <https://archidekt.com/features>, <https://archidekt.com/forum/thread/2377567>
- CubeCobra, search `category:Commander`: <https://cubecobra.com/search?q=category%3ACommander&order=pop>
- CubeCobra wiki, cube page: <https://github.com/dekkerglen/CubeCobra/tree/master/packages/server/content/wiki/cube-page>
- Playgroup, cube draft and Classic Commander: <https://playgroup.gg/cube-draft>, <https://playgroup.gg/cubes/classic-commander>
- MTGO, "Introducing Commander Cube", May 2025 (search summary): <https://www.mtgo.com/news/introducing-commander-cube>
- Wizards, Comprehensive Rules, 6 November 2026: <https://media.wizards.com/2026/downloads/MagicCompRules%2020261106.txt>
- Wizards, Commander Limited and Commander Box League: <https://magic.wizards.com/en/formats/commander-limited>, <https://magic.wizards.com/en/play-events/commander-box-league>
- Draftsim, "Mystery Booster Commander Edition", updated 29 August 2026: <https://draftsim.com/mtg-mystery-booster-commander-edition/>
- r/EDH, "I made a website to match Decks with Boosters", 9 March 2025: <https://www.reddit.com/r/EDH/comments/1j7cnol/>
- Wizards, "Collecting Magic: The Gathering | Star Trek", 20 October 2026: <https://magic.wizards.com/en/news/feature/collecting-star-trek>
- MTGJSON, Booster Sheet model: <https://mtgjson.com/data-models/booster/booster-sheet/>
- Grimoria, Booster Pull Rates (2.5.8) and Collectors' Lists: <https://grimoria.app/help/discovery/pull-rates>, <https://grimoria.app/help/discovery/collectors-lists>
- Draftsim, "MTG Value Report: The Dune Secret Lair", updated 18 November 2026: <https://draftsim.com/mtg-value-report-dune-secret-lair/>
- CardNexus changelog, 5 February and 16 July 2026: <https://feedback.cardnexus.com/changelog/freshly-sleeved-12-from-sealed-mtg-to-cyberpunk-and-curios>, <https://feedback.cardnexus.com/changelog/freshly-sleeved-21-complete-my-lists-gundam-tcg-and-public>

AI, capture and integrations:

- Scryfall, Tags, bulk data, card manifest and fuzzy names: <https://scryfall.com/docs/api/tags>, <https://scryfall.com/docs/api/bulk-data>, <https://scryfall.com/docs/api/cards/manifest>, <https://scryfall.com/docs/api/cards/named>
- Commander Spellbook, API schema (v7.4.4): <https://backend.commanderspellbook.com/schema/>
- Playgroup, OpenAPI and `llms.txt`: <https://playgroup.gg/.well-known/openapi.yaml>, <https://playgroup.gg/llms.txt>
- EDHcheck, "EDHcheck Comes to Discord", 30 June 2026: <https://edhcheck.com/updates/discord-bot/>
- TableCommander, getting started: <https://tablecommander.com/getting-started>
- iTunes lookup of scanner apps: <https://itunes.apple.com/lookup?id=1546754798,6759303500,6763615089,6817541736,6751768626,6740892169,6746699358,1460407674,1247645833,1460657155,6504142186&country=us>
- SnapDrafter, App Store: <https://apps.apple.com/ca/app/snapdrafter/id6746699358>
- MDN, `share_target`, and WebKit bug 194593: <https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target>, <https://bugs.webkit.org/show_bug.cgi?id=194593>
- PyPI, `mtg-mcp-server`: <https://pypi.org/pypi/mtg-mcp-server/json>
- r/EDH, "What deckbuilding website do you use and why?", 1 October 2026: <https://www.reddit.com/r/EDH/comments/1wv8mf7/>

Homebrew, Rule 0 and lore (research, not legal advice):

- Wizards, Fan Content Policy (last updated 15 November 2017): <https://company.wizards.com/en/legal/fancontentpolicy>
- Commander Rules Committee, "The Silver-Bordered Project", 14 August 2024: <https://mtgcommander.net/index.php/2024/08/14/the-silver-bordered-project/>
- r/EDH, Rule 0 commanders, 21 March 2026: <https://www.reddit.com/r/EDH/comments/1rzz0b2/>
- Archidekt, formats API: <https://archidekt.com/api/decks/formats/>
- Scryfall, search syntax: <https://scryfall.com/docs/syntax>
- MTG Wiki, Copyrights: <https://mtg.wiki/page/MTG_Wiki:Copyrights>
- Wizards, Magic Story: <https://magic.wizards.com/en/story>
- Commander's Herald, "Proxy wars", 19 November 2022 (fetch summary): <https://commandersherald.com/proxy-wars-hasbro-strikes-back-against-their-fans/>
- r/EDH, "Meet the… 6-7 deck", 27 January 2026: <https://www.reddit.com/r/EDH/comments/1qofupw/>
- Stephen Tavener, Artist Commander Resources, generated 14 November 2026: <http://mrraow.com/uploads/mtgartists/artist_commander.html>

Money, time and deck lifecycles:

- r/EDH, "As a new player, I took on the 32 deck challenge…", 9 July 2026: <https://www.reddit.com/r/EDH/comments/1urgi9u/>
- r/EDH, "32 Deck Challenge & Deck Theme Tracker", 2 December 2025: <https://www.reddit.com/r/EDH/comments/1pcbqia/>
- Archidekt, deck "32 Deck Challenge": <https://archidekt.com/decks/5244386/32_deck_challenge>
- r/EDH, "I had too many decks, and it was stressing me out ...", 11 October 2026: <https://www.reddit.com/r/EDH/comments/1x2um80/>
- r/EDH, "Deck of the Month Challenge made me happier with my decks", 26 December 2025: <https://www.reddit.com/r/EDH/comments/1pw44ce/>
- Card Kingdom, "Commander Class of 2025", 16 December 2025: <https://blog.cardkingdom.com/commander-class-of-2025/>
- EDHREC, "When To Dismantle Your Commander Deck", 28 January 2026: <https://edhrec.com/articles/when-to-dismantle-your-commander-deck>
- Archidekt forum, "[Collection] Mark decks as not part of Collection": <https://archidekt.com/forum/thread/2320932>
- EDHREC, "What I Learned in 2025 After 311 Commander Games", 12 January 2026: <https://edhrec.com/articles/what-i-learned-in-2025-after-311-commander-games>
- Wizards, k-ID parental consent FAQ, updated 9 February 2026: <https://secretlair-support.wizards.com/hc/en-us/articles/44174734111252-Wizards-k-ID-Parental-Consent-FAQ>
- EchoMTG, age suitability: <https://www.echomtg.com/legal/age-suitability>

Regional markets, events and physical play:

- MTG Festivals, "Meet the Artists of Magic": <https://www.mtgfestivals.com/global/en-us/magiccon-news/meet-the-artists-of-magic.html>
- EDHREC, Archidekt's MagicCon artist finder, 6 June 2025 and 8 July 2026: <https://edhrec.com/articles/archidekt-announces-new-magiccon-feature-for-searching-artists>, <https://edhrec.com/articles/archidekt-art-finder-returns-for-magiccon-amsterdam>
- MTG Burrow, changelog: <https://mtgburrow.com/changelog>
- magic.gg, "Announcing 2026's CommandFest lineup", 10 March 2026: <https://magic.gg/news/announcing-2026s-commandfest-lineup>
- MagicCon Atlanta, on-demand events: <https://mcatlanta.mtgfestivals.com/en-us/magic-play/on-demand-events.html>
- Hareruya, Omiya Commander gathering, 23 August 2026, a deck page and `robots.txt`: <https://www.hareruyamtg.com/en/events/599795/detail>, <https://www.hareruyamtg.com/en/deck/1309432/show/>, <https://www.hareruyamtg.com/robots.txt>
- TopDeck, The Quest for a Cause: <https://topdeck.gg/event/the-quest-part-1>
- Card Kingdom, "What Should You Bring to CommandFest?", 7 July 2022: <https://blog.cardkingdom.com/what-should-you-bring-to-commandfest/>
- duelcommander.org: <https://duelcommander.org/>
- Wizards, Commander 1v1: <https://magic.wizards.com/en/formats/commander-1v1>
- Cardmarket, "What's new", September 2026: <https://www.cardmarket.com/en/Insight/Articles/whats-new-at-cardmarket-9-2026>

Section 21, Moxfield's new deck editor (read 21 November 2026; posts through Bluesky's public API):

- Moxfield on Bluesky: <https://bsky.app/profile/moxfield.com>
- Moxfield, "our new Deck Editor is now live for everyone", 20 November 2026, with a video: <https://bsky.app/profile/moxfield.com/post/3n2rkohc2oc2j>
- Moxfield, the deck editor preview, 28 September 2026: <https://bsky.app/profile/moxfield.com/post/3mwlx5e4z7s2m>
- Moxfield, "three sites you can drag and drop cards from", 29 October 2026: <https://bsky.app/profile/moxfield.com/post/3myzzp3xe2c2r>
- Moxfield, cards in your collection by artists attending MagicCon Atlanta, 15 October, 2 and 4 November 2026: <https://bsky.app/profile/moxfield.com/post/3mxwrevjkv22s>, <https://bsky.app/profile/moxfield.com/post/3mzdowrwjsw2s>, <https://bsky.app/profile/moxfield.com/post/3mzizvxbgyk2w>
- Moxfield, the 2026 World Championship Top 8 as a public list, 15 November 2026: <https://bsky.app/profile/moxfield.com/post/3n2cpmndt4s2z>, <https://bsky.app/profile/moxfield.com/post/3n2eqssujbk2s>
- Moxfield, MagicCon Atlanta account badges, 9 and 11 November 2026: <https://bsky.app/profile/moxfield.com/post/3mzvppw2ss72a>, <https://bsky.app/profile/moxfield.com/post/3n22xb2pfud22>
- Moxfield, "laser eyes", 23 October 2026: <https://bsky.app/profile/moxfield.com/post/3mykm3ftx5x26>
- YouTube, "New Moxfield Deck Editor is now live!" (Moxfield): <https://www.youtube.com/watch?v=7c1O84R6n3o>
- Moxfield, Commander Brackets page (linked, not fetched): <https://moxfield.com/commanderbrackets>

## 22. A twenty-first pass: builders that start from a collection (2026-12-14)

The owner captured a sponsored Instagram post by Commandarium. This pass read that product and its neighbours.

**Limits of the reading.** commandarium.app and deckloom.app answer HTTP 403 to automated reads, so their facts come from search summaries of their pages and of the Google Play listing. The commanderbracket.app home page was read in full. These are vendor claims; no product was tested.

| Product              | Starts from owned cards                                                                                         | Controls seen                                                                                           | Free and paid                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Commandarium**     | "A legal 100-card deck built mostly from your own cards"; what is missing goes to a priced shopping list [1][2] | Advert: commander search, colours, binders, bracket, "My cards first", budget, "Only the commander" [3] | Building, scanner and import free without an account; Plus adds 20 AI upgrades a month [1] |
| **CommanderBracket** | "Build a 100-card deck from a commander and the cards you own" [4]                                              | Not described on the page                                                                               | "Free. No login required."; signing in adds sync and Deck Chat [4]                         |
| **ManaTap**          | "Build from Collection", for Commander and four other formats [5]                                               | Not established                                                                                         | A free account and one saved collection are needed [5]                                     |
| **Farseek**          | "Brew from collection", an AI mode switched on in a deck's menu [6]                                             | Not established                                                                                         | Not established                                                                            |

Command Forge (commandforge.app) redirects to commandarium.app, so it is counted once.

**What it means here.**

1. "Start from my cards" is now the headline of several products, and at two of them it is free. MagicAIBuilder's wizard never reads the collection.
2. The whole answer is [I-76](specs/i76-complete-this-deck-from-my-collection.md): open slots filled from owned cards, with a reason on every line. Its proposal (slice 5) and everything built on it wait for the owner's decision D-88. This pass recommends answering D-88 first.
3. Two parts need no decision and go to [I-54](specs/i54-find-your-next-commander.md): the commanders a player owns in the wizard's commander step (slice 17), and a deck started with only its commander (slice 18).
4. No change of priority for binders (I-43) or the scanner (I-40): the pass confirms demand and brings no new requirement.
5. Wording and branding are not copied.

**The Commander update.** A Reddit headline the owner captured says Gavin Verhey announced a Commander update of "over 9,000 words" for the next day. The article was not found on 2026-12-14, so nothing about its content is recorded. When it is out, [I-48](specs/i48-official-changes-reach-every-deck.md) owns the check of the ban list, the Game Changers list and the bracket rules against it.

### Sources of this pass

1. Commandarium, Google Play listing, search summary: <https://play.google.com/store/apps/details?id=app.commandarium>
2. Commandarium, home page, search summary (HTTP 403): <https://commandarium.app/>
3. Sponsored Instagram post by commandarium_mtg, owner's screenshot.
4. CommanderBracket, home page, read in full: <https://commanderbracket.app/>
5. ManaTap, search summary: <https://www.manatap.ai/build-from-collection>
6. Farseek, search summary: <https://farseek.ai/build-from-collection>
