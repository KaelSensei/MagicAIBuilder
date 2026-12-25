/**
 * The basic lands an import adds to a deck that already holds them.
 *
 * An import adds to the deck. The copy limit stops a second Sol Ring, but basic
 * lands have none (CR 100.2a, CR 903.5b): importing the same list twice doubles
 * them, and the player should read it in the preview.
 *
 * @module lib/deck/import-held-basics
 */
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import { isBasicLand } from "@/lib/scryfall/type-line";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A line of the import, as far as this module reads it. */
interface ImportedLine {
  readonly card: Pick<ScryfallCard, "name" | "type_line">;
  readonly quantity: number;
  readonly zone: DeckZone;
}

/** Copies of one basic land the import adds to one zone. */
interface AddedBasic {
  readonly name: string;
  readonly zone: DeckZone;
  /** Copies the import adds, its printings added up. */
  readonly added: number;
}

/** One basic land the import adds again, to a zone that already holds it. */
export interface BasicAddedAgain extends AddedBasic {
  /** Copies the zone holds before the import, its printings added up. */
  readonly held: number;
  /** Copies the zone holds once the import is done. */
  readonly total: number;
}

/** The basic lands of the list, one entry per name and zone. */
function addedBasics(lines: readonly ImportedLine[]): Iterable<AddedBasic> {
  const basics = new Map<string, AddedBasic>();
  for (const { card, quantity, zone } of lines) {
    if (!isBasicLand(card.type_line)) continue;
    const key = `${zone}/${card.name}`;
    const added = (basics.get(key)?.added ?? 0) + quantity;
    basics.set(key, { name: card.name, zone, added });
  }
  return basics.values();
}

/**
 * Lists the basic lands the deck holds in the very zone the import adds them to.
 *
 * @param rows - the open deck's rows, before the import
 * @param lines - the lines the import will add
 * @returns one entry per basic land and zone, in the order of the list
 */
export function basicsAddedAgain(
  rows: readonly Pick<DeckCard, "name" | "quantity" | "zone">[],
  lines: readonly ImportedLine[]
): readonly BasicAddedAgain[] {
  return [...addedBasics(lines)].flatMap((basic) => {
    const held = rows
      .filter((row) => row.name === basic.name && row.zone === basic.zone)
      .reduce((copies, row) => copies + row.quantity, 0);
    return held === 0 ? [] : [{ ...basic, held, total: held + basic.added }];
  });
}
