/**
 * The lines of a pasted decklist that name no card Scryfall knows, and the list once the player
 * has taken the card offered for some of them (I-10, "Did you mean X?").
 *
 * Deck building, pure. A correction changes a line's name and nothing else: its copies, its zone or
 * command-zone slot and the printing it names stay. Not responsible for finding the card
 * (`scryfall/close-name.ts`).
 *
 * @module deck/import-corrections
 */
import {
  buildScryfallNameIndex,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { PrintingRef } from "./exports/printing";
import type { CommandZoneSlot, ImportResult } from "./import";
import { matchLines, type DecklistLookup } from "./import-lookup";
import {
  COMMAND_ZONE_SLOTS,
  decklistLines,
  namesPrinting,
  printingOfLine,
  type DecklistLine,
} from "./import-printings";
import type { DeckZone } from "./types";

/** The parts of a parsed decklist a correction reads and rewrites. */
export type PreviewedList = Pick<
  ImportResult,
  CommandZoneSlot | "commandZonePrintings" | "cards"
>;

/** Which line of a parsed decklist: its command-zone slot, or its rank among the cards. */
export type LineId = CommandZoneSlot | number;

/** A line whose name no card answers. */
export interface UnfoundLine extends DecklistLine {
  readonly id: LineId;
  readonly quantity: number;
  readonly place: CommandZoneSlot | DeckZone;
}

/** The card the player took for each line, by line. */
export type Corrections = ReadonlyMap<LineId, ScryfallCard>;

/** Whether a line's name is among those no card answers. */
function missingFrom({
  missingNames,
}: Pick<DecklistLookup, "missingNames">): (
  line: Pick<DecklistLine, "name">
) => boolean {
  const missing = new Set(missingNames.map(normalizeImportedName));
  return (line) => missing.has(normalizeImportedName(line.name));
}

/**
 * The lines the import leaves out because no card has their name.
 *
 * @param list - the previewed decklist
 * @param lookup - what Scryfall answered for it
 * @returns the lines, the command zone first, then in the list's order
 */
export function unfoundLines(
  list: PreviewedList,
  lookup: Pick<DecklistLookup, "missingNames">
): readonly UnfoundLine[] {
  const headed = COMMAND_ZONE_SLOTS.flatMap((slot): UnfoundLine[] => {
    const name = list[slot];
    const printing = list.commandZonePrintings?.[slot];
    return name ? [{ id: slot, name, printing, quantity: 1, place: slot }] : [];
  });
  const cards = list.cards.map(
    ({ name, printing, quantity, zone = "main" }, id): UnfoundLine => ({
      id,
      name,
      printing,
      quantity,
      place: zone,
    })
  );
  return [...headed, ...cards].filter(missingFrom(lookup));
}

/**
 * The copies the import will add, by zone: a line no card answers adds none.
 *
 * @param list - the previewed decklist, pasted or fetched from its address; of its cards alone,
 *   not of a command zone listed apart
 * @param lookup - what Scryfall answered for it
 */
export function foundCopiesByZone(
  list: {
    readonly cards: readonly Pick<
      ImportResult["cards"][number],
      "name" | "quantity" | "zone"
    >[];
  },
  lookup: Pick<DecklistLookup, "missingNames">
): Readonly<Record<DeckZone, number>> {
  const isMissing = missingFrom(lookup);
  const copies = { main: 0, sideboard: 0, maybeboard: 0 };
  for (const card of list.cards) {
    if (!isMissing(card)) copies[card.zone ?? "main"] += card.quantity;
  }
  return copies;
}

/**
 * The decklist with each corrected line naming the card taken for it.
 *
 * @param list - the previewed decklist; it is not changed
 * @param corrections - the cards taken, by line
 */
export function correctList<List extends PreviewedList>(
  list: List,
  corrections: Corrections
): List {
  const nameOf = (id: LineId) => corrections.get(id)?.name;
  return {
    ...list,
    commander: nameOf("commander") ?? list.commander,
    partner: nameOf("partner") ?? list.partner,
    companion: nameOf("companion") ?? list.companion,
    cards: list.cards.map((card, id) => ({
      ...card,
      name: nameOf(id) ?? card.name,
    })),
  };
}

/** The cards an offer joins: those the list itself found come last, so they win over it. */
function withOffered(
  offered: Iterable<ScryfallCard>,
  { cards }: Pick<DecklistLookup, "cards">
): readonly ScryfallCard[] {
  return [...offered, ...cards];
}

/**
 * The lookup of a corrected decklist, asking Scryfall nothing: the printings its lines name were
 * asked for with the first lookup, whatever name stood beside them.
 *
 * @param list - the decklist {@link correctList} returned
 * @param lookup - what Scryfall answered for the list as written
 * @param corrections - the cards taken, by line; a card the list already found keeps the printing
 *   found first, so that two lines of one card make one row
 */
export function correctLookup(
  list: PreviewedList,
  lookup: DecklistLookup,
  corrections: Corrections
): DecklistLookup {
  return matchLines(
    decklistLines(list),
    withOffered(corrections.values(), lookup),
    lookup.printings
  );
}

/**
 * The printing used for a card offered to a line that names another card's printing, or none that
 * exists.
 *
 * @param line - the line as written
 * @param card - the card offered for it
 * @param lookup - what Scryfall answered for the list as written
 * @returns the printing to tell the player, or undefined when the line names none, or keeps its own
 */
export function printingUsedInstead(
  line: DecklistLine,
  card: ScryfallCard,
  lookup: Pick<DecklistLookup, "cards" | "printings">
): PrintingRef | undefined {
  const corrected = { ...line, name: card.name };
  if (!namesPrinting(line) || printingOfLine(corrected, lookup.printings)) {
    return undefined;
  }
  const { set, collector_number: collectorNumber } =
    buildScryfallNameIndex(withOffered([card], lookup)).get(
      normalizeImportedName(card.name)
    ) ?? card;
  return set && collectorNumber ? { setCode: set, collectorNumber } : undefined;
}
