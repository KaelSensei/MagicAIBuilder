/**
 * When a group action on the battlefield changes nothing today: no permanent named, one named
 * twice, one that is not there, or a tap or untap that would turn none of them.
 *
 * Context: playtest, the engine's guard table; the guards of the transitions in
 * `permanent-group.ts`, composed with the other concerns' tables by `command-guards.ts`.
 * Rules: only untapped permanents can be tapped and only tapped ones untapped (CR 701.26a,
 * 701.26b).
 * Not responsible for: applying the group actions (`permanent-group.ts`).
 *
 * @module playtest/engine/guards/permanent-group-guards
 */

import {
  namesACardTwice,
  type ChosenCards,
} from "@/lib/playtest/engine/chosen-cards";
import {
  guard,
  onBattlefield,
  whileChoosingBottom,
  type PlaytestGuardTable,
} from "@/lib/playtest/engine/guards/shared";
import type { PlaytestEngine } from "@/lib/playtest/engine/types";

const namesNone = (_state: PlaytestEngine, { cardIds }: ChosenCards): boolean =>
  cardIds.length === 0;

const namesOneTwice = (_state: PlaytestEngine, choice: ChosenCards): boolean =>
  namesACardTwice(choice);

const namesOneElsewhere = (
  state: PlaytestEngine,
  { cardIds }: ChosenCards
): boolean => cardIds.some((id) => !onBattlefield(state, id));

/** The guards of `setTapped` and `movePermanents`. */
export const PERMANENT_GROUP_GUARDS: PlaytestGuardTable<
  "setTapped" | "movePermanents"
> = {
  setTapped: [
    whileChoosingBottom,
    guard("setTapped", "no-card-chosen", namesNone),
    guard("setTapped", "card-chosen-twice", namesOneTwice),
    guard("setTapped", "not-on-battlefield", namesOneElsewhere),
    // CR 701.26a, 701.26b: a permanent already turned that way cannot turn again.
    guard("setTapped", "already-turned", (state, { cardIds, tapped }) => {
      const chosen = new Set(cardIds);
      return state.battlefield.every(
        (card) => !chosen.has(card.id) || card.tapped === tapped
      );
    }),
  ],
  movePermanents: [
    whileChoosingBottom,
    guard("movePermanents", "no-card-chosen", namesNone),
    guard("movePermanents", "card-chosen-twice", namesOneTwice),
    guard("movePermanents", "not-on-battlefield", namesOneElsewhere),
  ],
};
