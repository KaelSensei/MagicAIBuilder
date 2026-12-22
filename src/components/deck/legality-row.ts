/**
 * The row every state of the legality check is drawn in (I-42 slice 2).
 *
 * Deck building (ui), in the builder's first load: `DeckProblemsSlot` draws the check under way
 * before the code of the deck's problems arrives. The states share one height, so the answer that
 * replaces "Checking" does not move the card list under the pointer. Below `lg`, and on a coarse
 * pointer, that height holds three lines of text at 360 px and passes the 44 px of a touch target.
 *
 * @module deck/legality-row
 */
export const LEGALITY_ROW =
  "flex w-full min-h-8 items-center gap-2 px-3 text-left text-xs max-lg:min-h-12 [@media(pointer:coarse)]:min-h-12";
