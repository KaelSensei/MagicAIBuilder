/**
 * What a press on a search result does, so the result can say it.
 *
 * Card catalog, search results. Pure. A press opens the card's printings; while
 * the player searches for a commander, a partner or a companion, it fills that
 * place instead. Adding the card at once is the "+" of `SearchZoneMenu`.
 *
 * @module card/search-press
 */
import type { SearchPick } from "@/components/builder/search-pick";

/** Opens the printings, or fills the place the player searches a card for. */
export type SearchPress = "printing" | SearchPick;

/** The `card` message that names each press, with the card's name. */
export const SEARCH_PRESS_KEYS = {
  printing: "press.printing",
  commander: "press.commander",
  partner: "press.partner",
  companion: "press.companion",
} as const satisfies Readonly<Record<SearchPress, string>>;
