/**
 * The changes a player confirmed on the preview, as the browser sends them and
 * the server applies them (I-26 requirement 6).
 *
 * Collection context, domain: pure, shared by both sides. The browser sends each
 * change with the count the preview showed, not the file: the server then either
 * applies exactly that preview or refuses it. A request sent twice is refused the
 * second time, because the counts have moved.
 *
 * On the wire a change is a tuple, not an object. Vercel refuses a request body
 * over 4.5 MB (https://vercel.com/docs/functions/limitations, updated 2026-12-11,
 * read 2026-12-23) and 20,000 new cards with their field names pass it.
 *
 * @module collection/import/import-changes
 */
import type { CardCondition } from "@/lib/collection/types";
import type { ImportPlan, OwnedRow, PlannedChange } from "./import-plan";

/** The largest body one import may send, in bytes: under Vercel's 4.5 MB, headers aside. */
export const MAX_IMPORT_BODY_BYTES = 4_400_000;

/** A card the player does not own yet. */
export interface NewOwnedCard {
  readonly scryfallId: string;
  readonly foil: boolean;
  readonly quantity: number;
  readonly condition: CardCondition | null;
  readonly name: string;
  readonly price: number | null;
  readonly imageUri: string;
}

/** A new count for a card the player owns, and the count the preview showed for it. */
export interface CountChange {
  readonly scryfallId: string;
  readonly foil: boolean;
  readonly from: number;
  readonly to: number;
}

/** Everything one import writes. */
export interface ImportChanges {
  readonly create: readonly NewOwnedCard[];
  readonly update: readonly CountChange[];
}

/** One write to a player's collection: what an import writes, and the rows it takes away. */
export interface CollectionChanges extends ImportChanges {
  /** Rows to remove, each with the count the player saw. A file import never removes one. */
  readonly remove?: readonly Pick<
    OwnedRow,
    "scryfallId" | "foil" | "quantity"
  >[];
}

/** {@link ImportChanges} as `POST /api/collection/import` receives it. */
export interface ImportRequestBody {
  readonly create: readonly (readonly [
    scryfallId: string,
    foil: boolean,
    quantity: number,
    condition: CardCondition | null,
    name: string,
    price: number | null,
    imageUri: string,
  ])[];
  readonly update: readonly (readonly [
    scryfallId: string,
    foil: boolean,
    from: number,
    to: number,
  ])[];
}

/** The request that applies a plan: its new cards and its changed counts, nothing else. */
export function importRequestBody(
  plan: Pick<ImportPlan, "created" | "changed">
): ImportRequestBody {
  return {
    create: plan.created.map(({ card, to }) => [
      card.scryfallId,
      card.foil,
      to,
      card.condition,
      card.name,
      card.price,
      card.imageUri,
    ]),
    update: plan.changed.flatMap(updateTuple),
  };
}

function updateTuple({
  card,
  from,
  to,
}: PlannedChange): ImportRequestBody["update"] {
  return from === null ? [] : [[card.scryfallId, card.foil, from, to]];
}
