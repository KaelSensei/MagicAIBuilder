# I-118: Play Together: A Far Major Version

> **Initiative:** I-118, on the [roadmap](../roadmap.md) · **Status:** Later, in a far major version · **Priority:** Parked, by the owner's request of 2026-12-23 · **Depth:** Light · **Written 2026-12-23**
> **Do not start.** The owner asked for these play features to be on the roadmap "dans une version majeure lointaine" (in a far major version) and added "Ne surtout pas le faire là" (by no means now). No slice may start, by a person or by an unattended run, before the owner opens this version in writing.
> **Owns:** the wish to play and to follow real games in the product. **Does not own:** the solo playtest ([I-07](i07-playtest-and-iteration.md)), the game log ([I-35](i35-pod-game-log.md)) and the exports to other tables ([I-50](i50-play-this-deck-online.md)), which go on as planned.

## Summary and problem

A player builds a deck here, then plays it somewhere else. The owner sent Playgroup Live as an example of what a Commander player can want next to a deck builder. Its French page, read on 2026-12-23, describes Commander tables for 2 to 6 players in the browser and on phones, with voice and text chat, and claims "33 541 parties jouées sur Playgroup Live en novembre 2026" [1]. That is the vendor's own figure. The product was not tested.

This entry keeps the ideas in one place, so that they are neither lost nor started by accident.

## What this version could hold

| Part                                            | What the player would get                                                                                                                                      | What it touches today                                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A. Online tables                                | A Commander game for several players in the browser, with a private or an open table, a bracket for the table, hidden zones kept by the server, voice and chat | A roadmap non-goal ("Online play, a rules engine, AI opponents"); I-50 owns the exports to other tables |
| B. Paper decks on camera                        | A paper deck shown by a webcam at the same table as virtual cards                                                                                              | A non-goal, with part A                                                                                 |
| C. Life counter and pod statistics              | Life, commander damage and turns on one phone in the middle of the table, then results per deck and per pod                                                    | A roadmap non-goal ("A life counter, a timer and turn tracking"); I-35 owns the game log                |
| D. A phantom opponent in the solo playtest      | A simulated answer to the player's spells, with a chosen strength and a reason each time                                                                       | A non-goal ("AI opponents"); I-07 owns the playtest                                                     |
| E. Replay of a finished game                    | A game read again, one action at a time                                                                                                                        | Nothing today; the playtest keeps an undo history, and a saved game leaves it out                       |
| F. Try a precon in one press, signed out        | A visitor plays a precon's first turns without an account                                                                                                      | [I-17](i17-precon-path-and-tiered-upgrades.md) owns the precon pages                                    |
| G. Cards in each player's language at the table | Printed French cards during a game                                                                                                                             | [I-11](i11-localization-and-regional-experience.md) owns localized cards                                |

Parts D to G do not need several players. The owner may later move one of them to an earlier version; until then they wait here with the others.

## Goals

- When the owner opens this version, the first decision is which part comes first, from this list.

## Non-goals

- Nothing here changes a non-goal today. Online play, a rules engine, AI opponents and a life counter stay out of every version before this one.
- No code, text, image or statistic of another product is copied. A phantom opponent would use rules and rates of our own.

## Before any work

1. The owner opens the version and names the first part.
2. Part A or B: a costed proposal for real-time servers, voice, moderation and abuse reports, since the product runs on serverless functions today, with the owner's yes for the monthly cost.
3. Parts A to C: a check of the Wizards Fan Content Policy, and of what is stored about a player and for how long.
4. A BDD workshop writes the scenarios. The acceptance criteria below only hold the door shut.

## Acceptance criteria

#### AC-118-01 Nothing starts early

Given this entry is Parked
When a person or an unattended run looks for the next slice
Then the glance row names none, and this file says that the owner has to open the version first

## Delivery slices

None. They are written once the owner opens the version.

## Sources

1. Playgroup, "Jouer à MTG Commander en ligne, gratuit", read 2026-12-23: <https://playgroup.gg/fr/playgroup-live>
