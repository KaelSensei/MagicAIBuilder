/**
 * The categories a player can file a card under.
 *
 * Deck building, pure. `commander` and `companion` are left out: a card takes
 * them by taking that seat, not by a choice in a list.
 *
 * @module deck/editable-categories
 */
import { CARD_CATEGORIES, type CardCategory } from "./types";

/** The choices of every category list of the editor, in the order they show. */
export const EDITABLE_CATEGORIES: readonly CardCategory[] =
  CARD_CATEGORIES.filter(
    (category) => category !== "commander" && category !== "companion"
  );
