/**
 * What a move of the main build writes to the deck's rows (I-55 5.1, 5.3, 5.6), in the terms of
 * `PATCH /api/decks/[id]/cards`, so that both go through one transaction code.
 *
 * Deck building, pure. A row the move does not touch keeps its id, its category and its note. The
 * deck's own record of its command zone goes with the rows whenever a slot changes.
 *
 * @module deck/builds/main-write
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import {
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import type { LineChange } from "@/lib/deck/deck-build";
import type {
  BulkEditWrite,
  CommandZoneFields,
  DeckCardReprint,
  DeckCardResize,
  NewDeckCard,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";
import { detectPairingType, pairCommanders } from "@/lib/deck/pairing";
import type { CommanderPairingType } from "@/lib/deck/types";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
import { buildCardOf, type BuildChangeWithCard } from "./build-rows";

/** What the change of one line does to the rows. */
interface LineWrite {
  readonly removed: readonly string[];
  readonly resized: readonly DeckCardResize[];
  readonly reprinted: readonly DeckCardReprint[];
  readonly added: readonly NewDeckCard[];
}

const NOTHING: LineWrite = {
  removed: [],
  resized: [],
  reprinted: [],
  added: [],
};

/**
 * @param rows - every row of the deck
 * @param changes - changes made against those rows, at most one for a line and for a slot
 * @throws when a change brings a card in and does not say which
 */
export function mainWrite(
  rows: readonly StoredDeckCard[],
  changes: readonly BuildChangeWithCard[]
): BulkEditWrite {
  const rowsOf = rowsByLine(rows);
  const noteOf = notesOf(rows);
  const lines: LineWrite[] = [];
  const clearSlots: CommandSlot[] = [];
  const seated: NewDeckCard[] = [];
  for (const made of changes) {
    const { change } = made;
    if (change.target === "line") {
      const held = rowsOf.get(lineKey(change.name, change.zone)) ?? [];
      lines.push(lineWrite(held, change, made));
    } else {
      clearSlots.push(change.slot);
      if (change.value !== null) seated.push(cardOf(made));
    }
  }
  const removeCardIds = lines.flatMap(({ removed }) => removed);
  const leaving = new Set(removeCardIds);
  const stays = new Set(
    rows.flatMap(({ id, name }) =>
      leaving.has(id) ? [] : [normalizeImportedName(name)]
    )
  );
  const addCards = [...seated, ...lines.flatMap(({ added }) => added)].map(
    (card): NewDeckCard => {
      const name = normalizeImportedName(card.name);
      // A card that only changes place takes its note along.
      const note = stays.has(name) ? null : noteOf.get(name);
      return note ? { ...card, notes: note } : card;
    }
  );
  return {
    removeCardIds,
    clearSlots,
    addCards,
    fields: clearSlots.length > 0 ? zoneFields(rows, clearSlots, seated) : {},
    quantityChanges: lines.flatMap(({ resized }) => resized),
    printingChanges: lines.flatMap(({ reprinted }) => reprinted),
  };
}

/**
 * The write that gives the deck back the rows it had. A row that did not change since stays, with
 * its id.
 *
 * @param rows - every row of the deck now
 * @param earlier - every row it had
 */
export function writeBackTo(
  rows: readonly StoredDeckCard[],
  earlier: readonly NewDeckCard[]
): BulkEditWrite {
  const missing = new Map<string, NewDeckCard[]>();
  for (const card of earlier) {
    const key = columnsKey(card);
    missing.set(key, [...(missing.get(key) ?? []), card]);
  }
  const removeCardIds = rows.flatMap((row) =>
    missing.get(columnsKey(row))?.pop() ? [] : [row.id]
  );
  return {
    removeCardIds,
    clearSlots: [],
    addCards: [...missing.values()].flat(),
    fields: commandZoneFieldsOf(earlier),
    quantityChanges: [],
    printingChanges: [],
  };
}

/** The rows of each line, in the order that says which printing the line shows (`orderedCards`). */
function rowsByLine(
  rows: readonly StoredDeckCard[]
): ReadonlyMap<string, readonly StoredDeckCard[]> {
  const lines = new Map<string, StoredDeckCard[]>();
  const sorted = rows
    .filter((row) => commandSlotOf(row) === null && row.quantity > 0)
    .toSorted(
      (left, right) =>
        compareCodeUnits(left.name, right.name) ||
        compareCodeUnits(left.zone, right.zone) ||
        compareCodeUnits(left.scryfallId, right.scryfallId)
    );
  for (const row of sorted) {
    const key = lineKey(row.name, buildCardOf(row).zone);
    lines.set(key, [...(lines.get(key) ?? []), row]);
  }
  return lines;
}

/** The first note of each card. */
function notesOf(rows: readonly StoredDeckCard[]): ReadonlyMap<string, string> {
  const notes = new Map<string, string>();
  for (const { name, notes: note } of rows) {
    const key = normalizeImportedName(name);
    if (note && !notes.has(key)) notes.set(key, note);
  }
  return notes;
}

function cardOf({ change, card }: BuildChangeWithCard): NewDeckCard {
  if (card) return card;
  const about = change.target === "line" ? change.name : change.slot;
  throw new Error(`The change of ${about} does not have its card`);
}

function lineWrite(
  held: readonly StoredDeckCard[],
  { expected, value }: LineChange,
  made: BuildChangeWithCard
): LineWrite {
  if (value === null) return { ...NOTHING, removed: held.map(({ id }) => id) };
  const [first, ...others] = held;
  if (!first) {
    return {
      ...NOTHING,
      added: [{ ...cardOf(made), quantity: value.quantity }],
    };
  }
  if (value.printing === expected?.printing) {
    return resizedLine(held, value.quantity);
  }
  // The first row takes the new printing for the whole line, and keeps its note and category.
  const { scryfallId, imageUri, artCropUri, price, priceEur, printingSource } =
    cardOf(made);
  return {
    removed: others.map(({ id }) => id),
    resized:
      first.quantity === value.quantity
        ? []
        : [{ cardId: first.id, quantity: value.quantity }],
    reprinted: [
      {
        cardId: first.id,
        scryfallId,
        imageUri,
        artCropUri,
        price,
        priceEur,
        printingSource,
      },
    ],
    added: [],
  };
}

/** New copies join the first row; the last rows lose theirs first, so the line shows the same card. */
function resizedLine(
  held: readonly StoredDeckCard[],
  wanted: number
): LineWrite {
  const removed: string[] = [];
  const resized: DeckCardResize[] = [];
  const total = held.reduce((sum, { quantity }) => sum + quantity, 0);
  const extra = Math.max(0, wanted - total);
  let left = wanted - extra;
  held.forEach(({ id: cardId, quantity }, index) => {
    const own = Math.min(quantity, left);
    left -= own;
    const kept = index === 0 ? own + extra : own;
    if (kept === 0) removed.push(cardId);
    else if (kept !== quantity) resized.push({ cardId, quantity: kept });
  });
  return { ...NOTHING, removed, resized };
}

/** The record a deck keeps of its command zone, when it holds these cards and no other. */
export const commandZoneFieldsOf = (
  cards: readonly NewDeckCard[]
): Required<CommandZoneFields> => zoneFields([], [], cards);

/** The deck's record of its command zone, once the slots cleared are filled again. */
function zoneFields(
  rows: readonly StoredDeckCard[],
  cleared: readonly CommandSlot[],
  seated: readonly NewDeckCard[]
): Required<CommandZoneFields> {
  const cards = [
    ...seated,
    ...rows.filter(
      (row) => !cleared.some((slot) => slot === commandSlotOf(row))
    ),
  ];
  const cardIn = (slot: CommandSlot): NewDeckCard | null =>
    cards.find((card) => commandSlotOf(card) === slot) ?? null;
  const commander = cardIn("commander");
  const partner = cardIn("partner");
  return {
    commanderId: commander?.scryfallId ?? null,
    commanderName: commander?.name ?? null,
    partnerId: partner?.scryfallId ?? null,
    companionId: cardIn("companion")?.scryfallId ?? null,
    pairingType: pairingOf(commander, partner),
  };
}

/** CR 702.124: the ability a pair uses, or the one a lone commander has. */
function pairingOf(
  commander: NewDeckCard | null,
  partner: NewDeckCard | null
): CommanderPairingType {
  if (commander && partner) return pairCommanders(commander, partner) ?? "none";
  const lone = commander ?? partner;
  return lone ? detectPairingType(lone) : "none";
}

/** Two rows with the same key say the same of the same card. */
const columnsKey = (row: NewDeckCard): string =>
  JSON.stringify([
    row.scryfallId,
    row.name,
    row.zone,
    row.quantity,
    row.category,
    row.isCommander,
    row.isPartner,
    row.notes ?? null,
    row.printingSource,
    row.price,
    row.priceEur,
  ]);
