/**
 * The shapes of the player's collection: owned rows and the add request.
 *
 * Collection context. `CARD_CONDITIONS` is the one list of card conditions:
 * the collection routes' Zod schemas, the OpenAPI document, the client parser
 * (`parse.ts`) and the add dialog all read it.
 *
 * @module collection/types
 */

/**
 * The card conditions a collection row may record, best first: Near Mint,
 * Lightly Played, Moderately Played, Heavily Played, Damaged.
 *
 * The order is the order the add dialog offers them in.
 */
export const CARD_CONDITIONS = ["NM", "LP", "MP", "HP", "DMG"] as const;

/** One of {@link CARD_CONDITIONS}. */
export type CardCondition = (typeof CARD_CONDITIONS)[number];

/**
 * One owned printing in one finish. A printing held in both finishes is two
 * rows, which is how the collection stores it.
 */
export interface CollectionCard {
  id: string;
  scryfallId: string;
  name: string;
  quantity: number;
  foil: boolean;
  condition: CardCondition | null;
  acquiredAt: Date | null;
  price: number | null;
  imageUri: string;
  createdAt: Date;
}

/** The body of `POST /api/collection`; an absent field takes the route's default. */
export interface AddToCollectionInput {
  scryfallId: string;
  name: string;
  quantity?: number;
  foil?: boolean;
  condition?: CardCondition | null;
  price?: number | null;
  imageUri?: string;
}

/**
 * Whether the server saved one collection write. The store's actions resolve
 * with it instead of rejecting, because some callers do not wait for them; a
 * caller that shows a success must read it first (I-06 AC-06-04).
 *
 * - `saved`: the store holds the row as the server returned it.
 * - `failed`: nothing is known to be saved; the store shows the last confirmed state.
 */
export type CollectionWriteOutcome = "saved" | "failed";

/**
 * The outcome of a quantity edit. `replaced` means its own answer no longer
 * matters: a newer edit of the row was made, or the row has left the
 * collection. Only the newest edit reports a failure, so a burst of presses
 * raises one message.
 */
export type CollectionQuantityOutcome = CollectionWriteOutcome | "replaced";
