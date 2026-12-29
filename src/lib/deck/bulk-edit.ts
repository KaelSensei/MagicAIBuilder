/**
 * Bulk Edit as a change set.
 *
 * The edited decklist is compared with the deck the player already has, card
 * by card and zone by zone, so a save touches only what the text changed. Rows
 * the player left alone keep their printing, category and notes; a line that
 * names another printing changes its row in place. The rows of one card are
 * settled in `bulk-edit-rows`, the command zone in `bulk-edit-command-zone`.
 *
 * @module deck/bulk-edit
 */
import { decklistAsItsFormatReadsIt } from "./decklist-command-zone";
import { getFormatConfig, type DeckFormat } from "./formats";
import type { ImportResult } from "./import";
import { printingOfLine, type NamedPrintings } from "./import-printings";
import { leftoverCommandersOf } from "./leftover-commander";
import { printingColumns, type PrintingColumns } from "./store-card-faces";
import type { Deck, DeckCard, DeckZone, PrintingChoice } from "./types";
import { cardsFromZoneSource } from "./zone-source";
import {
  COMMAND_SLOTS,
  planCommandZone,
  resolveCommandZone,
  slotName,
  type BulkEditRejection,
  type CommandSlot,
  type CommandSlotPrintings,
  type CommandZoneChange,
  type CommandZoneEdit,
} from "./bulk-edit-command-zone";
import {
  printingIdOf,
  settleLines,
  type HeldRow,
  type SettledRow,
  type WantedCopies,
} from "./bulk-edit-rows";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { normalizeImportedName } from "@/lib/scryfall/name-index";

export type { BulkEditRejection } from "./bulk-edit-command-zone";

/** One existing row whose quantity the edited list changes. */
export interface CardQuantityChange {
  readonly cardId: string;
  readonly quantity: number;
}

/** One existing row that changes printing, with the columns it had, which an undo puts back. */
export interface CardPrintingChange {
  readonly cardId: string;
  readonly from: PrintingColumns;
  readonly to: PrintingColumns;
}

/** Copies of one card to add in one zone. */
export interface BulkEditLine {
  readonly name: string;
  readonly quantity: number;
  readonly zone: DeckZone;
  /** The card in the printing the line names; absent when it names none. */
  readonly printing?: ScryfallCard;
}

/** What a bulk edit changes in the deck: existing rows, and lines to add by name. */
export interface BulkEditPlan {
  readonly removedCardIds: readonly string[];
  readonly quantityChanges: readonly CardQuantityChange[];
  readonly printingChanges: readonly CardPrintingChange[];
  readonly additions: readonly BulkEditLine[];
  /** The edited command zone, or null when the text leaves every slot as it is. */
  readonly commandZone: CommandZoneEdit | null;
}

/** A line to add, resolved to the Scryfall printing that will be saved. */
export interface CardAddition {
  readonly card: ScryfallCard;
  readonly quantity: number;
  readonly zone: DeckZone;
  /** `explicit` when the line names its printing: an owned one never takes its place. */
  readonly printing?: PrintingChoice;
}

/** A plan whose new lines all resolved to cards, ready to save. */
export interface BulkEdit {
  readonly removedCardIds: readonly string[];
  readonly quantityChanges: readonly CardQuantityChange[];
  readonly printingChanges: readonly CardPrintingChange[];
  readonly additions: readonly CardAddition[];
  readonly commandZone: CommandZoneChange | null;
}

/** A plan ready to save, or the reason it cannot be saved as written. */
export type BulkEditResolution =
  { readonly status: "ready"; readonly edit: BulkEdit } | BulkEditRejection;

/**
 * Identifies a decklist line: the same card in another zone is another line.
 * Bulk edit and deck builds (I-55 1.3) share it, so both agree on which rows
 * are one line.
 *
 * @param name - card name as written or stored
 * @param zone - zone holding the card
 * @returns the comparison key
 */
export function lineKey(name: string, zone: DeckZone): string {
  return `${zone}\u0000${normalizeImportedName(name)}`;
}

/** The lines of one card in one zone, in the text's order. */
interface RequestedCard {
  readonly name: string;
  readonly zone: DeckZone;
  readonly lines: readonly WantedCopies[];
}

/** Groups items by key, keeping the order of the keys and of the items. */
function groupBy<Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string
): ReadonlyMap<string, readonly Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const group = groups.get(keyOf(item));
    if (group) group.push(item);
    else groups.set(keyOf(item), [item]);
  }
  return groups;
}

/**
 * The edited text's lines, by card and zone.
 *
 * @param cards - parsed non-command lines
 * @param printings - the printings found among those the lines name
 * @returns the requested cards by key, in text order
 */
function requestedCards(
  cards: ImportResult["cards"],
  printings: NamedPrintings
): ReadonlyMap<string, RequestedCard> {
  const zoneOf = ({ zone = "main" }: ImportResult["cards"][number]) => zone;
  const byLine = groupBy(cards, (line) => lineKey(line.name, zoneOf(line)));
  const requested = new Map<string, RequestedCard>();
  for (const [key, lines] of byLine) {
    const [first] = lines;
    if (!first) continue;
    requested.set(key, {
      name: first.name,
      zone: zoneOf(first),
      lines: lines.map((line) => ({
        quantity: line.quantity,
        printing: printingOfLine(line, printings) ?? null,
      })),
    });
  }
  return requested;
}

/**
 * The rows the text's lines stand for. A commander the deck kept from another
 * format is one of them (CR 903.3): it holds one copy, listed first.
 *
 * @param deck - the deck the text was exported from
 * @returns every row the text lists outside the command zone, in its order
 */
function heldRows(
  deck: Pick<Deck, "format" | "cards" | "maybeboard" | CommandSlot>
): readonly HeldRow[] {
  return [
    ...leftoverCommandersOf(deck).map((card) => ({
      card: { ...card, zone: "main" as const },
      quantity: 1,
      isFull: true,
    })),
    ...cardsFromZoneSource(deck).map((card) => ({
      card,
      quantity: card.quantity,
      isFull: false,
    })),
  ];
}

/** The change of one row's printing. */
function printingChange(
  row: DeckCard,
  printing: ScryfallCard
): CardPrintingChange {
  const { imageUri, artCropUri, price, priceEur = null } = row;
  const scryfallId = printingIdOf(row);
  const from = { scryfallId, imageUri, artCropUri, price, priceEur };
  return {
    cardId: row.id,
    from: { ...from, printingSource: row.printingSource ?? "legacy" },
    // The player wrote this printing in their own deck's text: a pick of theirs.
    to: printingColumns(printing, "explicit"),
  };
}

/** The printings the command-zone lines name, among those found. */
function commandSlotPrintings(
  {
    commandZonePrintings: named,
    ...parsed
  }: Pick<ImportResult, CommandSlot | "commandZonePrintings">,
  printings: NamedPrintings
): CommandSlotPrintings {
  return Object.fromEntries(
    COMMAND_SLOTS.flatMap((slot) => {
      const name = parsed[slot];
      const card =
        name && printingOfLine({ name, printing: named?.[slot] }, printings);
      return card ? [[slot, card]] : [];
    })
  );
}

/**
 * The printing changes of the cards the command zone keeps.
 *
 * @param deck - the deck the text was exported from
 * @param zone - the names the text gives the slots
 * @param printings - the printings it names for them
 */
function keptSlotPrintings(
  deck: Pick<Deck, CommandSlot>,
  zone: Pick<ImportResult, CommandSlot>,
  printings: CommandSlotPrintings
): readonly CardPrintingChange[] {
  return COMMAND_SLOTS.flatMap((slot) => {
    const card = deck[slot];
    const name = zone[slot];
    const printing = printings[slot];
    if (!card || !name || !printing) return [];
    const isKept =
      normalizeImportedName(card.name) === normalizeImportedName(name);
    return isKept && printingIdOf(card) !== printing.id
      ? [printingChange(card, printing)]
      : [];
  });
}

/**
 * The names the text gives the command zone. In a format without a commander
 * (CR 903.3), a commander the deck kept stays in its slot while a line of the
 * deck asks for it.
 *
 * @param deck - the deck the text was exported from
 * @param parsed - the edited decklist, as the deck's format reads it
 * @param rows - the deck's rows, once settled
 */
function requestedZone(
  deck: Pick<Deck, "format" | CommandSlot>,
  parsed: Pick<ImportResult, CommandSlot>,
  rows: readonly SettledRow[]
): Pick<ImportResult, CommandSlot> {
  if (getFormatConfig(deck.format).hasCommander) return parsed;
  const nameIfKept = (card: DeckCard | null): string | null => {
    const isKept = rows.some(
      ({ row, quantity }) =>
        row.isFull && quantity > 0 && row.card.id === card?.id
    );
    return isKept && card ? card.name : null;
  };
  return {
    commander: nameIfKept(deck.commander),
    partner: nameIfKept(deck.partner),
    companion: parsed.companion,
  };
}

/**
 * Compares the edited decklist with the deck and lists the changes.
 *
 * @param deck - the deck the text was exported from
 * @param list - the edited decklist
 * @param printings - the printings found among those its lines name; a line
 *   whose printing is not in it reads as one that names none, so the caller
 *   refuses such a list first (`bulk-edit-lookup`)
 * @returns the changes a save must apply
 */
export function planBulkEdit(
  deck: Pick<Deck, "format" | "cards" | "maybeboard" | CommandSlot>,
  list: Pick<ImportResult, "cards" | CommandSlot | "commandZonePrintings">,
  printings: NamedPrintings = new Map()
): BulkEditPlan {
  const parsed = decklistAsItsFormatReadsIt(list, deck.format);
  const requested = requestedCards(parsed.cards, printings);
  const existing = groupBy(heldRows(deck), ({ card }) =>
    lineKey(card.name, card.zone)
  );
  const settled = new Map(
    [...new Set([...existing.keys(), ...requested.keys()])].map((key) => [
      key,
      settleLines(existing.get(key) ?? [], requested.get(key)?.lines ?? []),
    ])
  );
  const rows = [...settled.values()].flatMap((card) => card.rows);
  const deckRows = rows.filter(({ row }) => !row.isFull);
  const zone = requestedZone(deck, parsed, rows);
  const slotPrintings = commandSlotPrintings(parsed, printings);

  return {
    removedCardIds: deckRows
      .filter(({ quantity }) => quantity === 0)
      .map(({ row }) => row.card.id),
    quantityChanges: deckRows
      .filter(({ row, quantity }) => quantity > 0 && quantity !== row.quantity)
      .map(({ row, quantity }) => ({ cardId: row.card.id, quantity })),
    printingChanges: [
      ...keptSlotPrintings(deck, zone, slotPrintings),
      ...rows.flatMap(({ row, printing }) =>
        printing ? [printingChange(row.card, printing)] : []
      ),
    ],
    additions: [...requested].flatMap(([key, { name, zone: inZone }]) =>
      (settled.get(key)?.added ?? []).map(({ quantity, printing }) => ({
        name,
        quantity,
        zone: inZone,
        ...(printing && { printing }),
      }))
    ),
    commandZone: planCommandZone(deck, zone, slotPrintings),
  };
}

/**
 * The names a save has to look up: lines the deck does not hold yet, and the
 * command zone when it changes, since its pairing is read from the cards. A
 * card found by its printing is not looked up again.
 *
 * @param plan - the planned changes
 * @returns distinct names, in text order
 */
export function namesToLookUp(plan: BulkEditPlan): readonly string[] {
  const zone = plan.commandZone;
  const commandNames = zone
    ? COMMAND_SLOTS.flatMap((slot) => {
        const edit = zone[slot];
        const name = slotName(edit);
        const isFound = edit.kind === "replace" && edit.printing !== undefined;
        return name === null || isFound ? [] : [name];
      })
    : [];
  return [
    ...new Set([
      ...commandNames,
      ...plan.additions
        .filter((line) => line.printing === undefined)
        .map((line) => line.name),
    ]),
  ];
}

/**
 * Attaches the looked-up card to every line the plan adds. One unknown name
 * stops the whole save: dropping the line would delete what the player typed.
 *
 * @param plan - the planned changes
 * @param cardsByName - looked-up cards keyed by normalized name
 * @param format - the deck's format, which may refuse a companion
 * @returns the edit to save, or why it cannot be saved
 */
export function resolveBulkEdit(
  plan: BulkEditPlan,
  cardsByName: ReadonlyMap<string, ScryfallCard>,
  format: DeckFormat
): BulkEditResolution {
  const commandZone = plan.commandZone
    ? resolveCommandZone(plan.commandZone, cardsByName, format)
    : null;
  const additions: CardAddition[] = [];
  const unknown = new Set<string>(
    commandZone?.status === "unknownCards" ? commandZone.names : []
  );
  for (const { name, quantity, zone, printing } of plan.additions) {
    const card = printing ?? cardsByName.get(normalizeImportedName(name));
    if (!card) unknown.add(name);
    else if (printing)
      additions.push({ card, quantity, zone, printing: "explicit" });
    else additions.push({ card, quantity, zone });
  }
  if (unknown.size > 0) return { status: "unknownCards", names: [...unknown] };
  if (commandZone && commandZone.status !== "ready") return commandZone;
  return {
    status: "ready",
    edit: {
      removedCardIds: plan.removedCardIds,
      quantityChanges: plan.quantityChanges,
      printingChanges: plan.printingChanges,
      additions,
      commandZone: commandZone
        ? {
            clearedSlots: commandZone.clearedSlots,
            cards: commandZone.cards,
            patch: commandZone.patch,
          }
        : null,
    },
  };
}

/**
 * Whether a plan leaves the deck exactly as it is.
 *
 * @param plan - the planned changes
 * @returns true when there is nothing to save
 */
export function isEmptyBulkEdit(plan: BulkEditPlan): boolean {
  return (
    plan.removedCardIds.length === 0 &&
    plan.quantityChanges.length === 0 &&
    plan.printingChanges.length === 0 &&
    plan.additions.length === 0 &&
    plan.commandZone === null
  );
}
