/**
 * The set codes behind the "no Secret Lair" and "no The List" exclusions
 * (I-57 requirement 1.5).
 *
 * Card catalog, pure. Scryfall has no keyword for either group, so each is a
 * list of set codes, reviewed in a pull request. Checked on 2026-12-27 against
 * https://api.scryfall.com/sets: every set named "Secret Lair" or "The List" is
 * here. A set missing from a list is not excluded, so an old list lets a
 * printing through and never drops a card.
 *
 * @module printing/set-code-lists
 */

/** Secret Lair Drop, Ultimate Edition, Countdown, Promo and Showcase Planes, in this order. */
export const SECRET_LAIR_SET_CODES = [
  "sld",
  "slu",
  "slc",
  "slp",
  "pssc",
] as const;

/** The List, and its Unfinity foil edition. */
export const THE_LIST_SET_CODES = ["plst", "ulst"] as const;
