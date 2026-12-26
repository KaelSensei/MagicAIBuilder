/**
 * How one sealed deck is written down in this folder.
 *
 * The card's name stands beside its printing id so that a person can check a
 * list against the box; the catalogue keeps the printing only.
 *
 * @module precon/foundations-commander/sealed-list
 */
import type { PreconCardLine, PreconColour } from "@/lib/precon/catalogue";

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
  /** Its colour identity (CR 903.4), in WUBRG order. */
  readonly commanderColours: readonly PreconColour[];
  /** The other 99 cards. */
  readonly main: readonly SealedLine[];
}

/** @returns the list's lines as the catalogue stores them, the commander first */
export function cardLinesOf({
  commander,
  main,
}: SealedList): readonly PreconCardLine[] {
  return [
    { ...printingOf(commander), zone: "commander" },
    ...main.map((line) => ({ ...printingOf(line), zone: "main" as const })),
  ];
}

function printingOf([scryfallId, quantity]: SealedLine) {
  return { scryfallId, quantity };
}
