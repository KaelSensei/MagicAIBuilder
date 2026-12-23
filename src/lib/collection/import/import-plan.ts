/**
 * What an import would do to the player's collection: the preview's numbers and,
 * once confirmed, the exact list of changes the server is asked for (I-26
 * requirements 3 and 6).
 *
 * Collection context, domain: pure.
 *
 * @module collection/import/import-plan
 */
import type { CardCondition, CollectionCard } from "@/lib/collection/types";
import { totalCollectionCopies } from "@/lib/collection/row-limits";
import type { ResolvedRow, StoredPrinting } from "./resolve-printings";

/**
 * How the file's counts are applied to the cards it names. `replace` gives each
 * the file's count, so importing the same file twice changes nothing; `add` puts
 * the file's copies on top. Cards the file does not name stay as they are.
 */
export type ImportMode = "replace" | "add";

/** One printing in one finish, with the copies of every row that names it. */
export interface ImportCard extends StoredPrinting {
  readonly foil: boolean;
  readonly quantity: number;
  /** Null when no row gives one, or when they differ. */
  readonly condition: CardCondition | null;
  /** How many rows of the file were added up. */
  readonly rows: number;
  /** The rows did not agree on a condition, so none is kept. */
  readonly conditionsDiffer: boolean;
  /** The etched copies among them: the collection keeps them as foil. */
  readonly etchedCopies: number;
}

/** The part of a collection row a plan compares. */
export type OwnedRow = Pick<
  CollectionCard,
  "scryfallId" | "foil" | "quantity" | "condition"
>;

/** One card's count, before and after. `from` is null for a card the player does not own yet. */
export interface PlannedChange {
  readonly card: ImportCard;
  readonly from: number | null;
  readonly to: number;
}

/** What an import would do. */
export interface ImportPlan {
  readonly created: readonly PlannedChange[];
  readonly changed: readonly PlannedChange[];
  /** Cards already at the count the import would give them. */
  readonly unchanged: number;
  /** Cards left as they are, because one row cannot hold that many copies. */
  readonly tooMany: readonly ImportCard[];
  /** Owned cards that keep their own condition although the file writes another. */
  readonly conditionsKept: number;
}

/** The key of a collection row within one player's collection: a printing in one finish. */
export function ownedKey({
  scryfallId,
  foil,
}: Pick<OwnedRow, "scryfallId" | "foil">): string {
  return `${scryfallId}:${foil ? "foil" : "nonfoil"}`;
}

/**
 * Adds up the rows that name one printing in one finish, since the collection
 * holds one row for them, with one condition.
 *
 * @returns one card per printing and finish, in the file's order
 */
export function importCards(
  resolved: readonly ResolvedRow[]
): readonly ImportCard[] {
  const cards = new Map<string, ImportCard>();
  for (const next of resolved.map(cardOfRow)) {
    const key = ownedKey(next);
    const held = cards.get(key);
    cards.set(key, held ? addedUp(held, next) : next);
  }
  return [...cards.values()];
}

/**
 * Compares the file's cards with the player's collection.
 *
 * @param input.owned - every row of the player's collection
 * @param input.cards - the file's cards, as {@link importCards} returned them
 */
export function planImport({
  owned,
  cards,
  mode,
}: {
  readonly owned: readonly OwnedRow[];
  readonly cards: readonly ImportCard[];
  readonly mode: ImportMode;
}): ImportPlan {
  const ownedRows = new Map(owned.map((row) => [ownedKey(row), row]));
  const created: PlannedChange[] = [];
  const changed: PlannedChange[] = [];
  const tooMany: ImportCard[] = [];
  let unchanged = 0;
  let conditionsKept = 0;
  for (const card of cards) {
    const row = ownedRows.get(ownedKey(card));
    if (row === undefined) {
      created.push({ card, from: null, to: card.quantity });
      continue;
    }
    if (card.condition !== null && card.condition !== row.condition) {
      conditionsKept += 1;
    }
    const to = countAfter(mode, row.quantity, card.quantity);
    if (to === null) tooMany.push(card);
    else if (to === row.quantity) unchanged += 1;
    else changed.push({ card, from: row.quantity, to });
  }
  return { created, changed, unchanged, tooMany, conditionsKept };
}

function cardOfRow({ row, printing }: ResolvedRow): ImportCard {
  const { scryfallId, name, price, imageUri } = printing;
  return {
    scryfallId,
    name,
    price,
    imageUri,
    foil: row.finish !== "nonfoil",
    quantity: row.quantity,
    condition: row.condition,
    rows: 1,
    conditionsDiffer: false,
    etchedCopies: row.finish === "etched" ? row.quantity : 0,
  };
}

function addedUp(held: ImportCard, next: ImportCard): ImportCard {
  const conditionsDiffer =
    held.conditionsDiffer || held.condition !== next.condition;
  return {
    ...held,
    quantity: held.quantity + next.quantity,
    condition: conditionsDiffer ? null : held.condition,
    rows: held.rows + 1,
    conditionsDiffer,
    etchedCopies: held.etchedCopies + next.etchedCopies,
  };
}

function countAfter(
  mode: ImportMode,
  owned: number,
  inFile: number
): number | null {
  return mode === "replace" ? inFile : totalCollectionCopies(owned, inFile);
}
