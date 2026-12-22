/**
 * When putting found library cards into play or into the hand changes nothing today: no card
 * named, one named twice, or one that is not in the library.
 *
 * Context: playtest, the engine's guard table; the guards of the transition in
 * `put-from-library.ts`, composed with the other concerns' tables by `command-guards.ts`.
 * Rules: only a card in the searched zone can be found (CR 701.23a).
 * Not responsible for: the move and the shuffle (`put-from-library.ts`).
 *
 * @module playtest/engine/guards/put-from-library-guards
 */

import {
  guard,
  whileChoosingBottom,
  zoneCards,
  type PlaytestGuardTable,
} from "@/lib/playtest/engine/guards/shared";
import { namesACardTwice } from "@/lib/playtest/engine/put-from-library";

/** The guards of `putFromLibrary`. */
export const PUT_FROM_LIBRARY_GUARDS: PlaytestGuardTable<"putFromLibrary"> = {
  putFromLibrary: [
    whileChoosingBottom,
    guard(
      "putFromLibrary",
      "no-card-chosen",
      (_state, { cardIds }) => cardIds.length === 0
    ),
    guard("putFromLibrary", "card-chosen-twice", (_state, find) =>
      namesACardTwice(find)
    ),
    // CR 701.23a: a search finds cards in the zone searched, and only there.
    guard("putFromLibrary", "not-in-zone", (state, { cardIds }) => {
      const inLibrary = new Set(
        zoneCards(state, "library").map((card) => card.id)
      );
      return cardIds.some((id) => !inLibrary.has(id));
    }),
  ],
};
