/**
 * Every creature type: whether a card's own text makes it every creature type
 * of CR 205.3m in every zone and outside the game, so during deck
 * construction.
 *
 * Format-rules context, domain layer: a pure reading of Oracle text, shared by
 * the server and the browser. Two abilities do it, and both are
 * characteristic-defining abilities, which "function everywhere, even outside
 * the game and before the game begins" (CR 113.6a, 604.3; Comprehensive Rules
 * of 2026-08-07, `modules/rules-reference`):
 * - the changeling keyword (CR 702.73a), read by {@link hasChangeling};
 * - a card's own line, such as "Mistform Ultimus is every creature type (even
 *   if this card isn't on the battlefield)."
 * Not responsible for: a line that makes another object every creature type,
 * such as an Aura's "Enchanted creature … is every creature type" or Omo,
 * Queen of Vesuva's everything counters. Those abilities affect other objects,
 * so they are not characteristic-defining (CR 604.3a) and work only on the
 * battlefield.
 *
 * @module format-rules/every-creature-type
 */
import { hasChangeling } from "./changeling";

/**
 * How Oracle ends a card's own every-creature-type line: the parenthesis says
 * the ability is the card's own and works off the battlefield. Read on
 * 2026-12-11 from
 * https://api.scryfall.com/cards/search?q=o%3A%22is+every+creature+type%22,
 * where Mistform Ultimus and Dr. Julius Jumblemorph word it this way and no
 * other card does.
 */
const OWN_EVERY_CREATURE_TYPE_ENDING =
  " is every creature type (even if this card isn't on the battlefield).";

/**
 * Whether a card is every creature type during deck construction: it has
 * changeling, or one of its lines makes the card itself every creature type.
 *
 * @param oracleText - The Oracle text of the face that is read, in English
 * @returns True when a characteristic-defining ability of that face makes the
 *   card every creature type (CR 604.3, 702.73a)
 */
export function isEveryCreatureType(oracleText: string): boolean {
  return (
    hasChangeling(oracleText) ||
    oracleText
      .split("\n")
      .some((line) => line.endsWith(OWN_EVERY_CREATURE_TYPE_ENDING))
  );
}
