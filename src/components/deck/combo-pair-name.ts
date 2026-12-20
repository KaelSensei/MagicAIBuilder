/**
 * How a combo's cards read as one name, in every locale: "Dramatic Reversal + Isochron Scepter".
 *
 * Deck building (ui), shared by the bracket audit's floor rows and the "To reach Bracket N" list
 * (I-77 requirements 2.1 and 5.1). A name may hold a comma ("Chatterfang, Squirrel General"), so
 * a comma cannot join them.
 *
 * @module deck/combo-pair-name
 */

/**
 * Joins the cards of one combo.
 *
 * @param cards - the combo's card names, in the order to show
 */
export function comboPairName(cards: readonly string[]): string {
  return cards.join(" + ");
}
