/**
 * Rules facts read from a card's English type line, as Scryfall prints it:
 * supertypes and card types, then an em dash and the subtypes
 * ("Basic Snow Land — Forest").
 *
 * @module scryfall/type-line
 */

/** Separates the supertypes and card types from the subtypes. */
const SUBTYPE_SEPARATOR = "—";

/** Separates the two faces of a double-faced or split card's type line. */
const FACE_SEPARATOR = "//";

/** CR 305.6: the basic land types, in lower case. */
const BASIC_LAND_TYPES: ReadonlySet<string> = new Set([
  "plains",
  "island",
  "swamp",
  "mountain",
  "forest",
]);

/**
 * Whether a card is a basic land.
 *
 * CR 205.4c: a land is basic exactly when it has the "basic" supertype. So
 * Snow-Covered Forest ("Basic Snow Land — Forest") and Wastes ("Basic Land")
 * are basic, while Dryad Arbor ("Land Creature — Forest Dryad") is not, even
 * with a basic land type. CR 205.4a: supertypes are printed before the card
 * types, so only the words before the em dash are read. Every basic-land
 * exemption depends on this test, such as the Commander singleton rule
 * (CR 903.5b) and the constructed four-copy limit (CR 100.2a).
 *
 * @param typeLine - the card's English type line
 * @returns true when the card has both the basic supertype and the land type
 */
export function isBasicLand(typeLine: string): boolean {
  const [types = ""] = typeLine.split(SUBTYPE_SEPARATOR, 1);
  const words = new Set(types.toLowerCase().split(/\s+/));
  return words.has("basic") && words.has("land");
}

/**
 * Whether a card has a basic land type, basic land or not.
 *
 * CR 305.6: the basic land types are Plains, Island, Swamp, Mountain and Forest, printed among
 * the subtypes. So Breeding Pool ("Land — Forest Island") has two, while Wastes ("Basic Land")
 * has none. CR 712.6a: away from the battlefield and the stack, a double-faced card has only its
 * front face's characteristics, so only the front face is read.
 *
 * @param typeLine - the card's English type line, both faces when it has two
 */
export function hasBasicLandType(typeLine: string): boolean {
  const [frontFace = ""] = typeLine.split(FACE_SEPARATOR, 1);
  const [, subtypes = ""] = frontFace.split(SUBTYPE_SEPARATOR);
  return subtypes
    .toLowerCase()
    .split(/\s+/)
    .some((subtype) => BASIC_LAND_TYPES.has(subtype));
}
