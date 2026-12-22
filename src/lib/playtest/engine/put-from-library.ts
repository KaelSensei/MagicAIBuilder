/**
 * Searching the library for cards and putting them onto the battlefield, as a fetch land does, or
 * into the hand, as most tutors do.
 *
 * Context: playtest, the engine. The library list (`components/playtest/LibraryPicker.tsx`)
 * sends the `putFromLibrary` command (`commands.ts`), which lands here. The new order of a
 * shuffled library comes from the `RandomSource` port, so a seeded game replays it.
 * Rules (MagicCompRules-20261106.txt): to search a library is to look at all its cards and find
 * some (CR 701.23a); the found cards are not part of the shuffle that may follow (CR 701.24b).
 * Product: the library is shuffled only when the player asks, since not every search ends with a
 * shuffle and an unasked one loses the order the player was testing (I-07, US-07-14-01).
 * Not responsible for: moving one card between any two zones (`zones.ts`), the player's own
 * shuffle (`shuffle-library.ts`), or how the library is listed (`library-list.ts`).
 *
 * @module playtest/engine/put-from-library
 */

import type { DeckCard } from "@/lib/deck/types";
import { pushHistory } from "./history";
import { isChoosingBottom } from "./mulligan";
import { defaultPlaytestDeps, type PlaytestDeps } from "./ports";
import { shuffleCards } from "./shuffle";
import type {
  LibraryFindDestination,
  PlaytestEngine,
  PlaytestEnginePatch,
} from "./types";
import { toBattlefieldCard } from "./zones";

/**
 * What the player found in the library, where it goes, and whether the library is shuffled
 * afterwards.
 */
export interface LibraryFind {
  /** The found cards, by id, in the order they enter their new zone. */
  readonly cardIds: readonly string[];
  readonly to: LibraryFindDestination;
  readonly shuffle: boolean;
}

/** True when the find names the same card more than once: one card can be found only once. */
export function namesACardTwice({
  cardIds,
}: Pick<LibraryFind, "cardIds">): boolean {
  return new Set(cardIds).size !== cardIds.length;
}

/**
 * Moves the found cards from the library to the battlefield, untapped and without counters, or to
 * the hand, then shuffles what is left when asked: one undo step and one log line that names the
 * cards. Each of them counts as a card seen, never as a card drawn (CR 121.5).
 *
 * All or nothing: returns the same state when no card is named, one is named twice or one is not
 * in the library, and while a bottom choice is pending (CR 103.5).
 *
 * @param deps - `random` orders the library when it is shuffled; `clock` stamps the undo entry
 */
export function applyPutFromLibrary(
  state: PlaytestEngine,
  find: LibraryFind,
  deps: PlaytestDeps = defaultPlaytestDeps
): PlaytestEngine {
  const { cardIds, to, shuffle } = find;
  if (isChoosingBottom(state) || cardIds.length === 0 || namesACardTwice(find))
    return state;

  const found = cardsOf(state.library, cardIds);
  if (found.length !== cardIds.length) return state;

  const foundIds = new Set(cardIds);
  const left = state.library.filter((card) => !foundIds.has(card.id));

  return pushHistory(state, deps.clock, {
    patch: {
      library: shuffle ? shuffleCards(left, deps.random) : left,
      ...arrival(state, found, to),
    },
    message: {
      key: shuffle ? "putFromLibraryAndShuffled" : "putFromLibrary",
      params: { cards: found.map((card) => card.name), to },
    },
    evidence: { kind: "cardSeen", amount: found.length },
  });
}

/** The zone the found cards enter, with them after the cards already there. */
function arrival(
  state: PlaytestEngine,
  found: readonly DeckCard[],
  to: LibraryFindDestination
): PlaytestEnginePatch {
  switch (to) {
    case "battlefield":
      return {
        battlefield: [...state.battlefield, ...found.map(toBattlefieldCard)],
      };
    case "hand":
      return { hand: [...state.hand, ...found] };
    default: {
      const exhaustive: never = to;
      return exhaustive;
    }
  }
}

/** The library's cards with these ids, in the ids' order; an id it does not hold is left out. */
function cardsOf(
  library: readonly DeckCard[],
  cardIds: readonly string[]
): readonly DeckCard[] {
  const byId = new Map(library.map((card) => [card.id, card]));
  return cardIds.flatMap((id) => byId.get(id) ?? []);
}
