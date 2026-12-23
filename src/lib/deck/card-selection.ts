/**
 * Which cards of a list are ticked, and what a press does to them (I-37
 * requirement 5.1).
 *
 * Deck building, pure. A selection never holds a card the player cannot see:
 * `withinCards` drops the ones that left the list, so that a bulk action acts
 * only on what the screen shows.
 *
 * @module deck/card-selection
 */

/** The ticked cards of a list, and where a range starts. */
export interface CardSelection {
  readonly ids: ReadonlySet<string>;
  /** The last card pressed, ticked or unticked by that press. */
  readonly lastPressed: string | null;
}

/** The selection a list opens with. */
export const NO_CARD_SELECTED: CardSelection = {
  ids: new Set(),
  lastPressed: null,
};

/** The selection after a plain press on a card: ticked, or unticked. */
export function withCardToggled(
  { ids }: CardSelection,
  cardId: string
): CardSelection {
  const next = new Set(ids);
  if (!next.delete(cardId)) next.add(cardId);
  return { ids: next, lastPressed: cardId };
}

/**
 * The selection after a Shift press on a card: every card from the last one
 * pressed to this one, both included, takes the state that press left. Without
 * a last card in the list, it is a plain press.
 *
 * @param selection - the selection before the press
 * @param cardId - the card pressed
 * @param order - the cards on screen, in the order the player reads them
 */
export function withRangeTo(
  selection: CardSelection,
  cardId: string,
  order: readonly string[]
): CardSelection {
  const { ids, lastPressed } = selection;
  const start = lastPressed === null ? -1 : order.indexOf(lastPressed);
  if (lastPressed === null || start < 0) {
    return withCardToggled(selection, cardId);
  }
  const end = order.indexOf(cardId);
  const range = order.slice(Math.min(start, end), Math.max(start, end) + 1);
  const next = new Set(ids);
  for (const id of range) {
    if (ids.has(lastPressed)) next.add(id);
    else next.delete(id);
  }
  return { ids: next, lastPressed: cardId };
}

/**
 * The selection without the cards that are no longer in the list: moved,
 * removed, or hidden by the in-deck filter.
 *
 * @returns the same object when nothing leaves it
 */
export function withinCards(
  selection: CardSelection,
  cardIds: readonly string[]
): CardSelection {
  const listed = new Set(cardIds);
  const { ids, lastPressed } = selection;
  const kept = [...ids].filter((id) => listed.has(id));
  const isStartListed = lastPressed === null || listed.has(lastPressed);
  if (kept.length === ids.size && isStartListed) return selection;
  return {
    ids: new Set(kept),
    lastPressed: isStartListed ? lastPressed : null,
  };
}
