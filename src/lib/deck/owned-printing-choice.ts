/**
 * Which of the printings a player owns takes the place of the one a card came with (I-57
 * requirement 2.4): what a card added by its name does when no rule decides.
 *
 * Deck building, pure. Not responsible for reading the collection or the printing chosen.
 *
 * @module deck/owned-printing-choice
 */

/** A collection row, as far as the choice reads it. */
export interface OwnedRow {
  readonly name: string;
  readonly quantity: number;
  readonly scryfallId: string;
}

/** What the collection says of a card's printing. */
export interface OwnedPrintingChoice {
  /** The owned printing that takes the given one's place; null to keep the given one. */
  readonly otherId: string | null;
  /** Whether the given printing is itself owned. */
  readonly isOwned: boolean;
}

/**
 * @param card - the printing given, under Scryfall's English name
 * @param rows - the collection, non-foil rows first; a row without a copy left does not count
 * @returns the first owned printing that differs from the one given
 */
export function chooseOwnedPrinting(
  card: { readonly id: string; readonly name: string },
  rows: readonly OwnedRow[]
): OwnedPrintingChoice {
  const owned = rows.filter(
    ({ name, quantity }) => name === card.name && quantity > 0
  );
  return {
    otherId:
      owned.find(({ scryfallId }) => scryfallId !== card.id)?.scryfallId ??
      null,
    isOwned: owned.some(({ scryfallId }) => scryfallId === card.id),
  };
}
