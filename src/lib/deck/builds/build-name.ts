/**
 * The name offered for a build made from a deck: a deck's name may be 200 characters long, a
 * build's 60 (I-55 1.6).
 *
 * Deck building, pure.
 *
 * @module deck/builds/build-name
 */
import { MAX_BUILD_NAME_LENGTH } from "./build-limits";

/** @returns the deck's name, cut before the first character that does not fit whole */
export function buildNameOfDeck(deckName: string): string {
  let name = "";
  for (const character of deckName) {
    if (name.length + character.length > MAX_BUILD_NAME_LENGTH) break;
    name += character;
  }
  return name;
}
