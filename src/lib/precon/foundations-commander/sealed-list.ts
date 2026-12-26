/**
 * How one sealed deck is written down in this folder.
 *
 * The card's name stands beside its printing id so that a person can check a
 * list against the box; the catalogue keeps the printing only.
 *
 * @module precon/foundations-commander/sealed-list
 */

/** One printing: its Scryfall id, how many copies, and the card's English name. */
export type SealedLine = readonly [
  scryfallId: string,
  quantity: number,
  name: string,
];

/** One deck as its box holds it. */
export interface SealedList {
  /** Stable id of the deck in the catalogue. */
  readonly id: string;
  /** The product's name. */
  readonly name: string;
  readonly commanderOracleId: string;
  /** The face commander, in the command zone. */
  readonly commander: SealedLine;
  /** The other 99 cards. */
  readonly main: readonly SealedLine[];
}
