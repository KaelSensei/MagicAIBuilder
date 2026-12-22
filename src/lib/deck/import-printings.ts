/**
 * The printings a decklist's lines name, matched with the cards Scryfall found
 * for them (I-62 slice 1, I-57 requirement 3.2).
 *
 * Deck building, pure. A line keeps the printing it names only when Scryfall's
 * card at that set and number, or at that id, is the card the line names; any
 * other line goes by its name. The parsers read a line's printing through
 * `line-printing.ts`, the lookup that asks Scryfall is `import-lookup.ts`.
 *
 * @module deck/import-printings
 */
import {
  buildScryfallNameIndex,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { CommandZoneSlot, ImportResult } from "./import";
import { printingText, type SourcePrinting } from "./line-printing";

/** A decklist line's card name, and the printing it names, if any. */
export interface DecklistLine {
  readonly name: string;
  readonly printing?: SourcePrinting;
}

/** A decklist line that names its printing. */
export type PrintedLine = Required<DecklistLine>;

/** The cards Scryfall found for the printings asked for, by {@link printingKey}. */
export type NamedPrintings = ReadonlyMap<string, ScryfallCard>;

/** The slots in the order an import fills them: a partner pairs with the commander set first. */
export const COMMAND_ZONE_SLOTS: readonly CommandZoneSlot[] = [
  "commander",
  "partner",
  "companion",
];

/** Identifies a printing: the parser and Scryfall both write a set code and an id in lower case. */
function printingKey(printing: SourcePrinting): string {
  return "scryfallId" in printing
    ? printing.scryfallId
    : `${printing.setCode}/${printing.collectorNumber}`;
}

/**
 * Every line of a parsed decklist, the command zone first.
 *
 * @param parsed - the decklist as the text parser read it
 */
export function decklistLines(
  parsed: Pick<ImportResult, CommandZoneSlot | "commandZonePrintings" | "cards">
): readonly DecklistLine[] {
  const commandZone = COMMAND_ZONE_SLOTS.flatMap((slot) => {
    const name = parsed[slot];
    return name
      ? [{ name, printing: parsed.commandZonePrintings?.[slot] }]
      : [];
  });
  return [
    ...commandZone,
    ...parsed.cards.map(({ name, printing }) => ({ name, printing })),
  ];
}

/** Whether a line names its printing. */
export function namesPrinting(line: DecklistLine): line is PrintedLine {
  return line.printing !== undefined;
}

/**
 * The printings the lines name, each once, in decklist order.
 *
 * @param lines - the decklist's lines
 */
export function printingsNamed(
  lines: readonly DecklistLine[]
): readonly SourcePrinting[] {
  const byKey = new Map<string, SourcePrinting>();
  for (const { printing } of lines.filter(namesPrinting)) {
    byKey.set(printingKey(printing), printing);
  }
  return [...byKey.values()];
}

/**
 * Indexes the cards Scryfall returned for a set of printings.
 *
 * @param cards - cards asked for by set and collector number, or by id; one
 *   without a set or a number answers only a line that names its id
 */
export function indexPrintings(cards: readonly ScryfallCard[]): NamedPrintings {
  const index = new Map<string, ScryfallCard>();
  for (const card of cards) {
    index.set(printingKey({ scryfallId: card.id }), card);
    if (card.set && card.collector_number) {
      index.set(
        printingKey({
          setCode: card.set,
          collectorNumber: card.collector_number,
        }),
        card
      );
    }
  }
  return index;
}

/**
 * The card in the very printing a line names.
 *
 * @param line - a decklist line; its name may be a double-faced card's front
 *   face, its full name or Magic Online's `A/B` spelling
 * @param printings - the printings Scryfall found
 * @returns the card, or undefined when the line names no printing, Scryfall
 *   did not find it, or it belongs to another card (a mistyped number)
 */
export function printingOfLine(
  line: DecklistLine,
  printings: NamedPrintings
): ScryfallCard | undefined {
  if (!namesPrinting(line)) return undefined;
  const card = printings.get(printingKey(line.printing));
  if (!card) return undefined;
  const isNamed = buildScryfallNameIndex([card]).has(
    normalizeImportedName(line.name)
  );
  return isNamed ? card : undefined;
}

/**
 * A line as the player is shown it, without its quantity: `Sol Ring (C21) 263`,
 * or its name alone when it names its printing by an id, which means nothing to
 * a reader. The spelling is the same in every language.
 *
 * @param line - a line that names its printing
 */
export function printedLineText({ name, printing }: PrintedLine): string {
  return "scryfallId" in printing ? name : `${name} ${printingText(printing)}`;
}
