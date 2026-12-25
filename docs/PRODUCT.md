# Product principles

What MagicAIBuilder is, who it is for and which rules decide a product choice. Every statement links the decision it comes from. A choice this page does not cover is either in a spec under [`product/specs/`](product/specs/README.md) or is open: see [Open](#open).

## Purpose

Help a Commander player go from an idea to a legal, explainable, testable and enjoyable deck ([roadmap, north star](product/roadmap.md)). The product builds, analyses, tests and improves decks with reliable card data and focused AI assistance ([root PRODUCT.md, #966](https://github.com/KaelSensei/MagicAIBuilder/pull/966)).

## Who it is for

- Magic: The Gathering players who build, organise, analyse and playtest decks through an international web interface ([root PRODUCT.md, #966](https://github.com/KaelSensei/MagicAIBuilder/pull/966)).
- Five personas, which overlap: the casual pod player, the bracket-focused player, the cEDH player, the collector and budget player, and the content creator ([roadmap, Personas](product/roadmap.md#personas)).
- A phone is a primary device: players build and check decks at the table and in the store ([I-117, Overview](product/specs/i117-responsive-layout.md#overview)).

## What the product is

The jobs a Commander player has, as the roadmap groups them ([roadmap, Themes](product/roadmap.md#themes)):

- Build and edit a deck: search, the editor, statistics, bracket scoring, Game Changers and banlist checks, combos, the maybeboard, printings, import and export, snapshots ([project spec, Objective](product/project-spec.md#objective)).
- Check it: legality is a report on the deck, never a refused edit, and the server owns the rules ([ADR 0009](adr/0009-legality-is-a-report-and-the-server-owns-rules.md#decision-outcome)).
- AI coaching whose claims can be checked ([specs README, What the sweep concluded](product/specs/README.md#what-the-sweep-concluded)).
- Playtesting and goldfish; budget, price and proxies; collection and import; sharing, creators and search; game night and pods; phone, offline and reading ([roadmap, Themes](product/roadmap.md#themes)).

The domain words (deck, commander, bracket, legality, collection and the rest) are defined once in [CONTEXT.md](../CONTEXT.md). Use them as spelled there.

## What the product is not

Non-goals in force. Each one stands until the owner decides otherwise.

- Not a generic card database: Scryfall owns that job ([strategic boundaries](product/specs/roadmap-context.md#strategic-boundaries)).
- No draft simulator, cube platform (Commander cubes included), venue directory or full card-trading marketplace ([deliberate non-goals](product/specs/roadmap-context.md#deliberate-non-goals-from-the-benchmark)). The product never handles a sale, money or a shipment; it hands a list to a seller ([same section](product/specs/roadmap-context.md#deliberate-non-goals-from-the-benchmark), [sweep for 2027](product/specs/README.md#what-the-sweep-ruled-out-for-2027)).
- No table companion (life totals, commander damage, timers) ([sweep for 2027](product/specs/README.md#what-the-sweep-ruled-out-for-2027)); the life counter waits for the far major version of [I-118](product/specs/i118-play-together-a-far-major-version.md) ([roadmap, Themes](product/roadmap.md#themes)).
- No tournament manager, custom-card creator or MTG Arena wildcard optimisation ([deliberate non-goals](product/specs/roadmap-context.md#deliberate-non-goals-from-the-benchmark)). Camera scanning left this list on 2026-11-22, under I-40's benchmark and gates ([D-34](product/owner-decisions.md#decided-on-2026-11-22)).
- No AI opponent and no full Magic rules engine ([deliberate non-goals](product/specs/roadmap-context.md#deliberate-non-goals-from-the-benchmark)).
- No paid deck promotion, deck-cycling mechanics or engagement loops that rank visibility by spend ([deliberate non-goals](product/specs/roadmap-context.md#deliberate-non-goals-from-the-benchmark)).
- No competition on generation volume or free-tier generosity: a wrong deck produced instantly is the failure this product exists to avoid ([deliberate non-goals](product/specs/roadmap-context.md#deliberate-non-goals-from-the-benchmark)).
- No native app, store build or separate mobile site: one responsive site ([I-117, Non-goals](product/specs/i117-responsive-layout.md#non-goals)).

## Product principles

1. **Rules are code, not a model.** No LLM call for deterministic legality, colour identity, quantities or bracket rules ([strategic boundaries](product/specs/roadmap-context.md#strategic-boundaries)). Completing a deck from a collection runs on fixed rules, with no AI, for free ([D-88, decided 2026-12-14](product/owner-decisions.md#decided-on-2026-12-14)).
2. **A player may hold an illegal deck.** An edit is never refused for breaking a Commander rule; the deck reports it ([ADR 0009](adr/0009-legality-is-a-report-and-the-server-owns-rules.md#decision-outcome)).
3. **Popularity is not advice.** Do not copy EDHREC's rankings as advice, and do not treat inclusion or Lift as a win rate ([strategic boundaries](product/specs/roadmap-context.md#strategic-boundaries)).
4. **Show what was checked.** A natural-language search shows the Scryfall query it runs ([strategic boundaries](product/specs/roadmap-context.md#strategic-boundaries)). The product's opening is saying which claims were checked against card data and which are model reasoning, and giving a number with its seed, interval and sample size ([What the sweep concluded](product/specs/README.md#what-the-sweep-concluded)).
5. **No dark patterns.** A decline has the weight of its accept; no confirmshaming, pre-ticked box, countdown or scarcity claim; at most one sign-up prompt; no control for a feature that does not exist; no streaks, points, re-engagement email or push notification ([I-39, 7](product/specs/i39-first-run-activation-and-measurement.md#7-no-dark-patterns)).
6. **No account to start.** Building, checking, playtesting and exporting never require an account; no product tour in a modal; no third-party trackers, session replay or data sale ([I-39, Non-goals](product/specs/i39-first-run-activation-and-measurement.md#non-goals)).
7. **Evidence stays free.** Card data, fan content and the evidence the product shows are never paywalled; a paid tier sells usage and personal tools, after the legal review in I-30 ([strategic boundaries](product/specs/roadmap-context.md#strategic-boundaries)).
8. **A legal fan site.** Unofficial fan content under Wizards' Fan Content Policy, not affiliated with Wizards of the Coast or Scryfall; card data and images come from Scryfall ([LEGAL.md](../LEGAL.md), [project spec, Legal & Compliance](product/project-spec.md#legal--compliance)). A card is shown whole, with its artist and copyright lines ([design system, Cards](design/design-system.md#cards)).
9. **Grow only as fast as the tests.** Do not expand formats, languages or integrations faster than their tests and data contracts support; add no external service without a user-visible problem and an exit path ([strategic boundaries](product/specs/roadmap-context.md#strategic-boundaries)).
10. **International.** Ten locales ship under `src/messages/`; `en` and `fr` are written, the others carry English until translated ([design system, Copy](design/design-system.md#copy)). Code and docs are English only ([ADR 0008](adr/0008-english-only.md)).

## How decisions are made

- **The owner decides scope.** Every open owner decision is one entry, `D-nn`, in [owner-decisions.md](product/owner-decisions.md); a decided one says so with its date. Questions for a lawyer are `L-nn` in [legal-questions.md](product/legal-questions.md) ([owner-decisions, header](product/owner-decisions.md)).
- **The roadmap is the index.** One row per initiative `I-nn`, its state and priority ([roadmap, At a glance](product/roadmap.md#roadmap-at-a-glance)). A row changes status only when its feature file's acceptance scenarios are true in the product ([roadmap, Delivery rules](product/roadmap.md#delivery-rules)).
- **A spec is the contract.** Each initiative has a file in [`product/specs/`](product/specs/README.md), from [`_TEMPLATE.md`](product/specs/_TEMPLATE.md), with its requirements, non-goals, delivery slices, open questions and Given/When/Then acceptance criteria. There is no `docs/specs/` directory.
- **Architecture decisions** are ADRs in [`adr/`](adr/README.md).

## Open

The pending decisions that bear most on product choices. Until each is decided, build to the current state its entry names.

- **D-110:** what a target or manual bracket saved before Wizards' 2026-12-14 bracket change becomes ([owner-decisions, Decide this week](product/owner-decisions.md#decide-this-week)).
- **D-01:** the AI allowance numbers ([D-01](product/owner-decisions.md#d-01-ai-allowance-numbers)).
- **D-51:** what counts as activation ([product scope](product/owner-decisions.md#product-scope-and-non-goals)).
- **D-78:** a getting-started email, against I-39 7.4 ([product scope](product/owner-decisions.md#product-scope-and-non-goals)).
- **D-83:** the commander page's default order, under "popularity is not advice" ([product scope](product/owner-decisions.md#product-scope-and-non-goals)).
- **D-39:** whether a model ever touches rules or help answers ([product scope](product/owner-decisions.md#product-scope-and-non-goals)).
- **D-104:** narrowing the cube non-goal to a checked cube list ([product scope](product/owner-decisions.md#product-scope-and-non-goals)).
- **D-33:** where the marketplace ladder stops ([product scope](product/owner-decisions.md#product-scope-and-non-goals)).
