/**
 * Finding a card by typing part of its name, in the playtest's card lists.
 *
 * Context: playtest, shared by the UI's pickers (the new-card trial and the library search), so
 * both find a card by the name the player reads and by its English name.
 *
 * @module playtest/card-name-search
 */

/** The names one card can be found by. */
export interface SearchableName {
  /** The name the player reads, translated when a printing is known. */
  readonly name: string;
  /** The card's English name. */
  readonly cardName: string;
}

/**
 * The items whose shown or English name holds `query`, ignoring case and the spaces around it;
 * every item, in the same order, when it is blank.
 */
export function matchingCardName<T extends SearchableName>(
  items: readonly T[],
  query: string
): readonly T[] {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === "") return items;
  return items.filter(
    ({ name, cardName }) =>
      name.toLocaleLowerCase().includes(needle) ||
      cardName.toLocaleLowerCase().includes(needle)
  );
}
