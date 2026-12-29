/**
 * The cards a pasted decklist asks a build to hold (I-55 2.5).
 *
 * Deck building, pure, on a list the importer parsed and looked up. What the list does not mention
 * stays as the main build has it: the commanders and the companion when it heads none, and each
 * zone it has no line for. A list from another site often has only a deck, and reading its silence
 * as "remove the sideboard" would fill the build with changes nobody asked for. A card keeps the
 * main build's printing unless its line names one, and a card new to the deck takes the one the
 * player's saved printing rule gives, else the one found (I-57, D-46).
 *
 * Not responsible for names no card answers: the caller refuses such a list.
 *
 * @module deck/builds/wanted-list
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import {
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import type { PreviewedList } from "@/lib/deck/import-corrections";
import type { DecklistLookup } from "@/lib/deck/import-lookup";
import {
  COMMAND_ZONE_SLOTS,
  printingOfLine,
  type DecklistLine,
} from "@/lib/deck/import-printings";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload, commandCardPayload } from "@/lib/deck/store-factories";
import type { DeckCard, DeckZone, PrintingColumns } from "@/lib/deck/types";
import {
  buildScryfallNameIndex,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";
import { buildCardOf, orderedCards, type BuildCard } from "./build-rows";

type PastedLine = PreviewedList["cards"][number];

const zoneOf = ({ zone = "main" }: PastedLine): DeckZone => zone;

/**
 * @param main - the deck's rows now
 * @param list - the decklist, as the deck's format reads it
 * @param lookup - the cards found for it
 * @returns every card of the build; a line whose name was not found is left out
 */
export function wantedCards(
  main: readonly BuildCard[],
  list: PreviewedList,
  lookup: DecklistLookup
): readonly BuildCard[] {
  const cardOfLine = lineReader(main, lookup);
  const keptSlots = slotsLeftAlone(main, list);
  const mentioned = new Set(list.cards.map(zoneOf));
  return [
    ...COMMAND_ZONE_SLOTS.flatMap((slot) => {
      const kept = keptSlots.get(slot);
      if (kept) return [kept];
      const name = list[slot];
      const line = name && {
        name,
        printing: list.commandZonePrintings?.[slot],
      };
      const card = line ? cardOfLine(line) : null;
      return card ? [cardInSlot(card, slot)] : [];
    }),
    ...linesOfDeck(list.cards, keptSlots).flatMap((line) => {
      const card = cardOfLine(line, zoneOf(line));
      return card
        ? [cardInZone({ ...card, quantity: line.quantity, zone: zoneOf(line) })]
        : [];
    }),
    ...main.filter(
      (row) => commandSlotOf(row) === null && !mentioned.has(row.zone)
    ),
  ];
}

/** The rows of main that keep their slot because the list says nothing of it. */
function slotsLeftAlone(
  main: readonly BuildCard[],
  list: PreviewedList
): ReadonlyMap<CommandSlot, BuildCard> {
  // A list that heads its commander names the whole pair (CR 702.124): no partner means none.
  const isHeaded = (slot: CommandSlot) =>
    list[slot] !== null || (slot === "partner" && list.commander !== null);
  return new Map(
    main.flatMap((row) => {
      const slot = commandSlotOf(row);
      return slot && !isHeaded(slot) ? [[slot, row]] : [];
    })
  );
}

/** The list's lines without the copy that is a kept commander, written among the cards. */
function linesOfDeck(
  lines: readonly PastedLine[],
  kept: ReadonlyMap<CommandSlot, BuildCard>
): readonly PastedLine[] {
  // CR 702.139a: a companion starts outside the deck, so a line of the deck is another copy.
  const leaders = new Set(
    [kept.get("commander"), kept.get("partner")].flatMap((row) =>
      row ? [normalizeImportedName(row.name)] : []
    )
  );
  return lines.flatMap((line) => {
    const isLeader =
      zoneOf(line) === "main" &&
      leaders.delete(normalizeImportedName(line.name));
    if (!isLeader) return [line];
    return line.quantity > 1 ? [{ ...line, quantity: line.quantity - 1 }] : [];
  });
}

/** Reads a line's card: the printing it names, else the one main holds, else the found one. */
export function lineReader(
  main: readonly BuildCard[],
  lookup: DecklistLookup
): (line: DecklistLine, zone?: DeckZone) => DeckCard | null {
  const found = buildScryfallNameIndex(lookup.cards);
  // The first row wins, as in `buildListOf`: a Map keeps the last one written.
  const rows = orderedCards(main).toReversed();
  const byName = new Map(
    rows.map((row) => [normalizeImportedName(row.name), row])
  );
  const byLine = new Map(rows.map((row) => [lineKey(row.name, row.zone), row]));
  return (line, zone = "main") => {
    const named = printingOfLine(line, lookup.printings);
    if (named) return { ...makeDeckCard(named), printingSource: "explicit" };
    const card = found.get(normalizeImportedName(line.name));
    if (!card) return null;
    const fresh = makeDeckCard(card);
    const held =
      byLine.get(lineKey(card.name, zone)) ??
      byName.get(normalizeImportedName(card.name));
    if (!held) return fresh;
    const {
      scryfallId,
      imageUri,
      artCropUri,
      price,
      priceEur,
      printingSource,
    } = held;
    return {
      ...fresh,
      scryfallId,
      imageUri,
      artCropUri,
      price,
      priceEur,
      printingSource,
    };
  };
}

/** The row the editor would send for the card. */
export const cardInZone = (card: DeckCard): BuildCard =>
  buildCardOf(addCardPayload(card));

/** The same for the card of a command-zone slot. */
export const cardInSlot = (card: DeckCard, slot: CommandSlot): BuildCard =>
  buildCardOf(commandCardPayload(card, slot));

/**
 * The cards the player's printing rule decides (I-57 3.1): new to the deck, with no printing named.
 *
 * @param main - the deck's rows now
 * @param wanted - the cards of the build
 * @returns their names, each once
 */
export function namesForTheRule(
  main: readonly BuildCard[],
  wanted: readonly BuildCard[]
): readonly string[] {
  const held = new Set(main.map(({ name }) => normalizeImportedName(name)));
  const names = wanted
    .filter(
      ({ name, printingSource }) =>
        printingSource !== "explicit" && !held.has(normalizeImportedName(name))
    )
    .map(({ name }) => name);
  return [...new Set(names)];
}

/** @param ruled - the printing of each card the rule decided, by name */
export const inRuledPrintings = (
  wanted: readonly BuildCard[],
  ruled: ReadonlyMap<string, PrintingColumns>
): readonly BuildCard[] =>
  wanted.map((card) =>
    card.printingSource === "explicit"
      ? card
      : { ...card, ...ruled.get(card.name) }
  );
