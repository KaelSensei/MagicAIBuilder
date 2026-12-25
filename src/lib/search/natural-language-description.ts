/**
 * The card description a player writes for natural-language search (I-14): its
 * length bounds and the two languages it may be in.
 *
 * Shared by the search panel and by the server's half,
 * `natural-language-query`, which validates the same bounds.
 *
 * @module search/natural-language-description
 */

/** Player descriptions longer than this never reach the model. */
export const MAX_CARD_DESCRIPTION_LENGTH = 400;

/** A card function needs more than a couple of characters. */
export const MIN_CARD_DESCRIPTION_LENGTH = 3;

/** English or French, the two languages this search translates. */
export type SearchDescriptionLocale = "en" | "fr";

/**
 * Maps the active UI locale onto the two languages this search translates.
 *
 * @param locale - locale code from the router
 * @returns French when the UI is French, otherwise English
 */
export function toSearchLocale(locale: string): SearchDescriptionLocale {
  return locale === "fr" ? "fr" : "en";
}
