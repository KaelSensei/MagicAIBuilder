# Format rules

> **Kind:** core. **Glossary:** [CONTEXT.md, Format rules](../../../CONTEXT.md#format-rules).
> **Decisions:** [ADR 0001](../../../docs/adr/0001-modular-monolith-by-bounded-context.md),
> [ADR 0002](../../../docs/adr/0002-module-entry-points-index-server-client.md),
> [ADR 0009](../../../docs/adr/0009-legality-is-a-report-and-the-server-owns-rules.md).

## Responsibilities

- The construction checks of a side deck: the planar, scheme or Attraction deck a player brings
  beside a Commander deck ([I-103](../../../docs/product/specs/i103-planar-scheme-and-attraction-decks-beside-the-commander-deck.md),
  requirement 3).
- The rulebreaker table: the commanders whose ability changes how their deck is built, keyed by
  Oracle id, with the typed exceptions each grants (CR 903.5e, 113.6n;
  [I-03](../../../docs/product/specs/i03-trustworthy-deck-feedback.md), the 2026-11-16 scope line).
- The deck size rule: the minimum and maximum a deck is held to, and where a count stands.
- A league round's change allowance: swaps, money in one market and a declared pool,
  reported and never stored here
  ([I-104](../../../docs/product/specs/i104-league-decks-and-the-change-allowance-between-rounds.md)
  slice 1).
- Every rule is a pure function that cites its Comprehensive Rules number and reports; it never
  refuses an edit (ADR 0009).

Not owned here yet: the Commander deck's own rules (colour identity, copy limits, pairing,
companion, banlist, Game Changers, brackets) still live under `src/lib/deck/` and
`src/lib/constants/brackets.ts`; [architecture.md](../../../docs/engineering/architecture.md)
lists their move. The side zones belong to `deck-building` (I-103 slice 1).

## Public API

| Export                                                                 | Entry      | Purpose                                                                                       | Used by                                                                                                                                                  |
| ---------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COMMANDER_ANNOUNCEMENTS`, `commanderRulesOn`, `currentCommanderRules` | `index.ts` | The banned list, the companion ban and the Game Changers as dated versions (I-48)             | `rules-reference/ui/CommanderChangesView.tsx`                                                                                                            |
| `withCurrentCommanderStatus`                                           | `index.ts` | A stored deck with each card's Game Changer and banned status as the rules stand today (I-48) | `GET /api/decks/[id]`, `lib/deck/deck-for-viewer.ts`, `lib/deck/shared-deck-lookup.ts`, `lib/deck/deck-listing-read.ts`, `lib/deck/player-stats-rows.ts` |
| `withPreviousCommanderStatus`                                          | `index.ts` | The same deck, as the rules stood just before the newest announcement (I-48)                  | `lib/deck/player-stats-rows.ts`                                                                                                                          |
| `checkSideDeck`                                                        | `index.ts` | Checks one side deck against every rule of its kind                                           | Nothing yet                                                                                                                                              |
| `SideDeck`, `SideDeckReport`…                                          | `index.ts` | The side deck, its option, and the report's rule lines                                        | Nothing yet                                                                                                                                              |
| `RULEBREAKERS`, `RULEBREAKERS_VERSION`, `RULEBREAKERS_SOURCE`          | `index.ts` | The rulebreaker table, its version and where it was read                                      | Tests                                                                                                                                                    |
| `deckConstructionExceptions`                                           | `index.ts` | The exceptions a command zone's rulebreakers grant                                            | `lib/deck/color-identity.ts`, `lib/ai/generated-deck-construction.ts`                                                                                    |
| `isIdentityExempt`, `liftsMaximumDeckSize`                             | `index.ts` | Whether an exception admits a card, or lifts the maximum size                                 | The same, `deckSizeRule`, and `deckCopyLimit` (`lib/deck/multiples`)                                                                                     |
| `rulebreakerAdmission`, `RulebreakerAdmission`                         | `index.ts` | Which rulebreaker admits a card, and through which exception                                  | `admittedByRulebreaker` (`lib/deck/color-identity.ts`), the editor                                                                                       |
| `RulebreakerException`, `RulebreakerCardTest`                          | `index.ts` | The exceptions' shapes                                                                        | `lib/search/rulebreaker-scope.ts` (the search's identity clause)                                                                                         |
| `hasChangeling`                                                        | `index.ts` | Whether a face's Oracle text gives the card changeling (CR 702.73a)                           | `domain/every-creature-type.ts`, `lib/deck/theme-match.ts`                                                                                               |
| `hasCreatureType`                                                      | `index.ts` | Whether a type line names a creature type, on any face (CR 205.3)                             | `lib/deck/commander-rules-check.ts`                                                                                                                      |
| `isEveryCreatureType`                                                  | `index.ts` | Whether a face's Oracle text makes the card every creature type (CR 604.3)                    | The table's `creature-type` test, `lib/deck/theme-match.ts`, `lib/deck/commander-rules-check.ts`                                                         |

The table's `creature-type` test and theme coverage (I-102) read `isEveryCreatureType`: changeling,
or a card's own line such as Mistform Ultimus's, makes a card every creature type (CR 604.3).

Every colour-identity reader (the deck's violations and companion, the AI deck check, the AI
suggestion evidence, the card package preview) asks one question, `isOutsideDeckIdentity` in
`lib/deck/color-identity.ts`, which reads these exceptions.
| `deckSizeRule`, `deckSizeStatus` | `index.ts` | A deck's size rule, and whether a count is short, legal or over | `lib/deck/deck-size.ts`, `DeckStats`, the AI deck check |
| `checkRoundAllowance` | `index.ts` | A league list against the round's swap, money and pool allowance | Nothing yet; registration is I-104 slice 3 |

## Invariants

| Rule                                                                                                   | Source                 | Test                                                                                |
| ------------------------------------------------------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------- |
| A planar deck: ten or more planes and phenomena, two phenomena at most, no repeats                     | CR 901.3               | `domain/side-decks.test.ts`                                                         |
| A single communal planar deck: 40 or ten per player, two phenomena per player at most                  | CR 901.15a             | `domain/side-decks.test.ts`                                                         |
| A scheme deck: twenty or more schemes, two copies of a name at most, for any option                    | CR 904.3, 904.12–13    | `domain/side-decks.test.ts`                                                         |
| An Attraction deck: ten or more Attractions, no repeats, each legal in Commander                       | CR 718.2a, 100.7       | `domain/side-decks.test.ts`                                                         |
| A card that does not fit the kind fails the type rule and counts toward nothing                        | I-103 1.2              | `domain/side-decks.test.ts`                                                         |
| Planeswalkers are not planes: the type line is read at its long dash                                   | CR 205.1a              | `domain/side-decks.test.ts`                                                         |
| A rulebreaker's exceptions apply only from the command zone, never from the 99                         | CR 903.5e              | `lib/deck/rulebreaker-commanders.test.ts`                                           |
| Every table entry matches its recorded Oracle text (basic lands, lands, size, identity)                | CR 903.5e              | `domain/rulebreakers.test.ts`                                                       |
| A new announcement is one entry at the end of `COMMANDER_ANNOUNCEMENTS`; every version derives from it | Wizards' announcements | `domain/commander-rules-versions.test.ts`                                           |
| A stored status changes only for a card an announcement moved; every other card keeps it               | I-48 2.2               | `domain/commander-card-status.test.ts`                                              |
| No exception changes legality or banned status                                                         | CR 113.6n              | `lib/deck/rulebreaker-commanders.test.ts`, `lib/ai/generated-deck-legality.test.ts` |
| A deck with no maximum size keeps its minimum                                                          | CR 903.5a, 903.5e      | `domain/deck-size.test.ts`                                                          |
| No maximum size lifts the 99 cap on basics and "any number" cards, never the singleton                 | CR 903.5b, 903.5e      | `lib/deck/rulebreaker-copy-limit.test.ts`                                           |
| A changeling is every creature type: Seluma and Valko admit it, Aura and Equipment tests do not        | CR 702.73a, 205.3m     | `domain/rulebreaker-changeling.test.ts`, `lib/deck/rulebreaker-commanders.test.ts`  |
| Only a keyword line gives changeling; a line giving it to other creatures does not                     | CR 702.73a             | `domain/rulebreaker-changeling.test.ts`                                             |
| A card whose own line makes it every creature type is one too, as Mistform Ultimus under Seluma        | CR 604.3, 113.6a       | `domain/rulebreaker-every-creature-type.test.ts`                                    |
| An Aura's or Omo's line making another creature every creature type admits no card                     | CR 604.3a              | `domain/rulebreaker-every-creature-type.test.ts`                                    |
| Mistform Ultimus is on every creature-type theme, citing its own line; Arachnoform is not              | CR 604.3, 604.3a       | `lib/deck/theme-match.test.ts`                                                      |
| The described search's identity clause admits what the commander admits, changelings aside             | CR 903.5e              | `lib/search/rulebreaker-search-scope.test.ts`                                       |
| An admission names the rulebreaker only for an off-identity card that it exempts                       | CR 903.5c, 903.5e      | `domain/rulebreaker-admission.test.ts`, `lib/deck/rulebreaker-admission.test.ts`    |
| Six swaps against a cap of five fail and name the six pairs                                            | I-104 3.2              | `domain/league-allowance.test.ts`                                                   |
| A basic-for-basic swap is exempt only when the host says so                                            | I-104 3.2              | `domain/league-allowance.test.ts`                                                   |
| An added card with no price makes the money part unknown, never a pass                                 | I-104 3.4              | `domain/league-allowance.test.ts`                                                   |

## Persistence and providers

None. The checks read the card lines they are given; the Commander status of an Attraction is
Scryfall's, stored by the caller.

## Testing

Solitary tests for each rule in `domain/side-decks.test.ts`; `entry-points.test.ts` pins the
public API.

## Known gaps

- Nothing calls `checkSideDeck` yet: the side zones (I-103 slice 1) and the route that runs the
  check on the server come first.
- A stored `DeckCard` has no Oracle id, so `lib/deck` finds a commander in the rulebreaker table by
  its exact Oracle name until the column exists.
- Tolabow, Loch Rascal's chosen colour for instants and sorceries is recorded
  (`chosen-colour-for`) but never applied: a deck stores no such choice.
- The search's `t:` term reads the type line only, so an off-colour changeling or Mistform
  Ultimus that Seluma or Valko admits (CR 702.73a, 604.3) stays out of the deck-scoped search. A
  `kw:changeling` term changes the query that `fixtures/rulebreaker-search-v1.ts` recorded
  Scryfall's answer to, so it waits for a new recording.
- The AI copilot's readers (`scryfallIdentityCard`) read Scryfall's top-level Oracle text, which
  a card with faces lacks, so a changeling front face is seen in the deck but not there.
- The search's `t:` term matches either face of a double-faced card, where the table reads the
  front face (CR 712.6a): a card whose back face alone is an Angel can show under Seluma and then
  be reported by the deck.
