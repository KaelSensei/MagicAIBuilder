/**
 * Combos context: the pure entry point (ADR 0002).
 *
 * The `Combo` a deck holds and the two-card policy bracket scoring applies to
 * it, the table that says how a combo's result ends a game, the card list one combo lookup is for (its bounds and its
 * canonical form), the names a list needs before it is looked up, which the
 * bracket audit names when the lookup never ran (I-77 4.3), and the rate
 * limits of a lookup. Everything here is data or
 * a pure function from `domain/`, so it is safe on the server, in the browser
 * and in the Edge middleware. The server-side lookup is in `server.ts`, the
 * hook and the browser API client in `client.ts`, the panel at
 * `@/modules/combos/ui/CombosPanel`.
 *
 * @module combos
 */
export {
  isTwoCardInfiniteCombo,
  type Combo,
  type ComboBracketTag,
  type ComboPrerequisites,
  type ComboZone,
} from "@/modules/combos/domain/combo";
export {
  comboResultKind,
  type ComboResultKind,
} from "@/modules/combos/domain/combo-result-kind";
export {
  MAX_CARD_NAME_LENGTH,
  MAX_COMMANDERS,
  MAX_MAIN_CARDS,
  MAX_QUERY_BODY_BYTES,
  normalizeDeckComboQuery,
  type DeckComboQuery,
} from "@/modules/combos/domain/deck-query";
export {
  COMBO_LOOKUPS_PER_CLIENT,
  COMBO_LOOKUP_MINIMUM_NAMES,
  COMBO_LOOKUP_WINDOW_MS,
  SPELLBOOK_CALLS_PER_WINDOW,
} from "@/modules/combos/domain/lookup-policy";
