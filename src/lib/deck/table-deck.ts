/**
 * A stored deck as its table view shows it (I-50 requirement 6.1): the command
 * zone on top, then the main deck by category with its counts.
 *
 * Deck-building context, pure. It runs on the server and copies only the
 * fields the view draws, so an owner's notes never reach the page. The groups
 * are the deck page's own categories: the public read holds no type line to
 * group by. Not responsible for: who may see the deck, or the search
 * (`table-deck-groups.ts`).
 *
 * @module deck/table-deck
 */
import {
  COMMAND_SLOTS,
  rowFillsCommandSlot,
  commandSlotOf,
  type CommandSlot,
} from "./bulk-edit-command-zone";
import { CATEGORY_ORDER } from "./categories";
import {
  countStoredCardCopies,
  type StoredCardCopies,
} from "./stored-card-count";
import {
  tableGroup,
  type TableCard,
  type TableGroup,
} from "./table-deck-groups";
import type { CardCategory } from "./types";

/** What the table view reads from a stored row, public or shared. */
export type TableDeckRow = StoredCardCopies & TableCard;

/** A card of the command zone, with the slot it fills. */
export interface TableCommandCard {
  readonly slot: CommandSlot;
  readonly card: TableCard;
}

/** The whole table view of a deck. */
export interface TableDeck {
  readonly name: string;
  /** The count the editor shows: main deck, commander and partner. */
  readonly cardCount: number;
  /** The commander, its partner, then the companion. */
  readonly commandZone: readonly TableCommandCard[];
  /** The main deck, in the app's category order. */
  readonly groups: readonly TableGroup[];
}

/** The card's own fields, and none of the row's others. */
function toTableCard({
  id,
  name,
  quantity,
  imageUri,
}: TableDeckRow): TableCard {
  return { id, name, quantity, imageUri };
}

/** The row's category, or `other` for one this build does not know, so no card goes missing. */
function categoryOf(row: TableDeckRow): CardCategory {
  return (
    CATEGORY_ORDER.find((category) => category === row.category) ?? "other"
  );
}

/** The main deck by category, in the app's order. */
function mainDeckGroups(rows: readonly TableDeckRow[]): readonly TableGroup[] {
  const byCategory = new Map<CardCategory, TableCard[]>();
  const alphabetical = rows
    .filter((row) => row.zone === "main" && commandSlotOf(row) === null)
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  for (const row of alphabetical) {
    const category = categoryOf(row);
    const cards = byCategory.get(category) ?? [];
    cards.push(toTableCard(row));
    byCategory.set(category, cards);
  }
  return CATEGORY_ORDER.flatMap((id) =>
    tableGroup(id, byCategory.get(id) ?? [])
  );
}

/**
 * Builds the table view of a stored deck.
 *
 * The sideboard and the maybeboard stay out: neither is in the deck on the
 * table. The companion is shown beside the commanders although it starts
 * outside the game (CR 702.139a), because the opponents need to know it.
 *
 * @param deck - the deck's name and stored rows, in any order
 * @returns the view, holding no field of a row but the ones it draws
 */
export function tableDeckOf(deck: {
  readonly name: string;
  readonly cards: readonly TableDeckRow[];
}): TableDeck {
  return {
    name: deck.name,
    cardCount: countStoredCardCopies(deck.cards),
    commandZone: COMMAND_SLOTS.flatMap((slot) =>
      deck.cards
        .filter((row) => rowFillsCommandSlot(row, slot))
        .map((row) => ({ slot, card: toTableCard(row) }))
    ),
    groups: mainDeckGroups(deck.cards),
  };
}
