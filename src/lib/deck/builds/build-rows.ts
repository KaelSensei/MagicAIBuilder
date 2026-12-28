/**
 * Between card rows and the build model (I-55 slice 2): the main build, a snapshot and a pasted
 * list are rows; `deck-build.ts` compares lists.
 *
 * Deck building, pure. A build line is one card in one zone with one printing (I-55 1.3), so a card
 * the deck holds in two printings reads as one line in the first of them, whatever order the
 * database gave the rows in. Not responsible for the comparison itself.
 *
 * @module deck/builds/build-rows
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import {
  diffBuild,
  type BuildChange,
  type BuildList,
} from "@/lib/deck/deck-build";
import {
  restoredDeckCards,
  type RestoredDeckCard,
} from "@/lib/deck/snapshot-restore";

/** A card of a build: a deck row without its deck and without the player's private note. */
export type BuildCard = Omit<RestoredDeckCard, "deckId" | "notes">;

/** A change, with the whole card when the main build does not hold it in that printing. */
export interface BuildChangeWithCard {
  readonly change: BuildChange;
  readonly card: BuildCard | null;
}

/**
 * Reads a card from a deck row, a snapshot's list or a stored change, by the snapshot's own rules.
 *
 * @throws when it is not a card row
 */
export function buildCardOf(row: unknown): BuildCard {
  const [restored] = restoredDeckCards("", [row]);
  const { deckId: _deckId, notes: _notes, ...card } = restored;
  return card;
}

const inOrder = (left: string, right: string): number => {
  if (left === right) return 0;
  return left < right ? -1 : 1;
};

/** The columns of a card row that place it in a list and count it. */
export type ListedRow = Pick<
  BuildCard,
  | "name"
  | "zone"
  | "quantity"
  | "scryfallId"
  | "isCommander"
  | "isPartner"
  | "category"
>;

/** Rows by name, zone and printing: the first of a line is the same however they were read. */
export const orderedCards = <
  Row extends Pick<ListedRow, "name" | "scryfallId"> & {
    readonly zone: string;
  },
>(
  rows: readonly Row[]
): readonly Row[] =>
  rows.toSorted(
    (left, right) =>
      inOrder(left.name, right.name) ||
      inOrder(left.zone, right.zone) ||
      inOrder(left.scryfallId, right.scryfallId)
  );

/** @returns the list the rows make: each command-zone slot, then the lines by name */
export function buildListOf(rows: readonly ListedRow[]): BuildList {
  const sorted = orderedCards(rows);
  const nameIn = (slot: ReturnType<typeof commandSlotOf>) =>
    sorted.find((row) => commandSlotOf(row) === slot)?.name ?? null;
  return {
    commandZone: {
      commander: nameIn("commander"),
      partner: nameIn("partner"),
      companion: nameIn("companion"),
    },
    lines: sorted
      .filter((row) => commandSlotOf(row) === null)
      .map(({ name, zone, quantity, scryfallId }) => ({
        name,
        zone,
        quantity,
        printing: scryfallId,
      })),
  };
}

/**
 * The changes that turn the main build into the wanted cards.
 *
 * @param main - the deck's rows now
 * @param wanted - every card the build should hold
 */
export function changesBetween(
  main: readonly BuildCard[],
  wanted: readonly BuildCard[]
): readonly BuildChangeWithCard[] {
  const cards = orderedCards(wanted);
  return diffBuild(buildListOf(main), buildListOf(wanted)).map((change) => ({
    change,
    card: cardMainLacks(change, cards),
  }));
}

function cardMainLacks(
  change: BuildChange,
  wanted: readonly BuildCard[]
): BuildCard | null {
  if (change.value === null) return null;
  if (change.target === "commandSlot") {
    return wanted.find((row) => commandSlotOf(row) === change.slot) ?? null;
  }
  const { expected, value, name, zone } = change;
  if (expected?.printing === value.printing) return null;
  const key = lineKey(name, zone);
  const card = wanted.find(
    (row) => commandSlotOf(row) === null && lineKey(row.name, row.zone) === key
  );
  return card ? { ...card, quantity: value.quantity } : null;
}
