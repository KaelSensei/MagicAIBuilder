# Commander brackets, for deck analysis

Rules of 2026-12-14, still in beta. This page is a summary. The sources in the repository are:

- [the bracket guide](../../../../docs/product/guides/commander-deckbuilding-by-bracket.md): the official table, what each bracket expects, the target composition per bracket, and the evidence behind every figure;
- [the Game Changers list](../../../../docs/references/game-changers.md): the 59 cards by category, with the history;
- [the banned list](../../../../docs/references/banlists.md);
- `src/lib/constants/brackets.ts` and `src/lib/deck/role-targets.ts`: the same limits and targets as the app applies them.

## The official limits

| Bracket         | Game Changers                              | Two-card combos | Mass land denial | Extra turns                     | Turns of setup before losing |
| --------------- | ------------------------------------------ | --------------- | ---------------- | ------------------------------- | ---------------------------- |
| 1 Exhibition    | None                                       | None            | None             | No intent to take more than one | About 9                      |
| 2 Battlecruiser | None                                       | None            | None             | No intent to take more than one | About 8                      |
| 3 Clash         | Up to 3, none of them Permanent Fast Mana  | None            | None             | No intent to take more than one | About 7                      |
| 4 High-Power    | Up to 6, at most 3 of them Permanent Fast Mana | Allowed     | None             | Allowed                         | About 5                      |
| 5 Unlimited     | No limit                                   | Allowed         | Allowed          | Allowed                         | Not stated                   |

Former names, until 2026-12-14: Core (2), Upgraded (3), Optimized (4) and cEDH (5). The new Bracket 5 combines the former 4 and 5; it includes cEDH and is not limited to it. Tutors are not restricted by themselves since 2025-10-21.

## How to use them in an analysis

1. **Check the limits first.** Each is a floor: one card over a limit puts the deck in a higher bracket. Name the card and the limit.
2. **Then the intent.** The limits are the least important layer for Wizards: a deck can meet them all and still play above its bracket. Compare the speed and the plan with what the bracket expects.
3. **Compare the composition** with the "Target composition" table of the bracket in the guide. Give the range and its evidence label, never a single score.
4. **Check each card by name.** The Game Changers and banned lists change several times a year. Read the two reference files, or Scryfall's `is:gamechanger` and `banned:commander`, instead of relying on memory. Sol Ring is not a Game Changer.
