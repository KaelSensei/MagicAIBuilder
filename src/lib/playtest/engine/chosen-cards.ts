/**
 * Taking the several cards a player chose out of one zone: all of them or none.
 *
 * Context: playtest, the engine. The commands that name several cards share it: the library
 * search (`put-from-library.ts`) and the group actions on the battlefield
 * (`permanent-group.ts`); their guard tables (`guards/`) read the same check for a card named
 * twice.
 * Not responsible for: where the cards go, or moving a single card (`zones.ts`).
 *
 * @module playtest/engine/chosen-cards
 */

/** Cards a command names by id, in the order the player wants them taken. */
export interface ChosenCards {
  readonly cardIds: readonly string[];
}

/** True when the choice names the same card more than once: one card can be taken only once. */
export function namesACardTwice({ cardIds }: ChosenCards): boolean {
  return new Set(cardIds).size !== cardIds.length;
}

/** The chosen cards, in the order chosen, and the zone without them, in its own order. */
export interface TakenCards<T> {
  readonly taken: readonly T[];
  readonly left: readonly T[];
}

/**
 * Splits a zone into the chosen cards and the rest, or answers null when the choice cannot be
 * taken whole: no card named, one named twice, or one that is not in the zone.
 */
export function takeChosen<T extends { readonly id: string }>(
  zone: readonly T[],
  choice: ChosenCards
): TakenCards<T> | null {
  const { cardIds } = choice;
  if (cardIds.length === 0 || namesACardTwice(choice)) return null;

  const byId = new Map(zone.map((card) => [card.id, card]));
  const taken = cardIds.flatMap((id) => byId.get(id) ?? []);
  if (taken.length !== cardIds.length) return null;

  const chosenIds = new Set(cardIds);
  return { taken, left: zone.filter((card) => !chosenIds.has(card.id)) };
}
