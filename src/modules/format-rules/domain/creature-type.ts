/**
 * Creature types: whether a card's type line gives it one, so whether an
 * effect that asks for a creature type can name a type the card has.
 *
 * Format-rules context, domain layer: a pure reading of the English type line,
 * shared by the server and the browser. A subtype belongs to one card type
 * (CR 205.3c), and an effect that asks for a creature type takes no other
 * (CR 205.3e): Go-Shintai of Life's Origin is a creature whose only subtype,
 * Shrine, is an enchantment type (Comprehensive Rules of 2026-11-06,
 * `modules/rules-reference`).
 * Not responsible for: text that makes a card every creature type
 * (`every-creature-type.ts`).
 *
 * @module format-rules/creature-type
 */

/** Every enchantment type of CR 205.3h, as a type line prints it. */
const ENCHANTMENT_TYPES: ReadonlySet<string> = new Set([
  "Aura",
  "Background",
  "Cartouche",
  "Case",
  "Class",
  "Curse",
  "Plan",
  "Role",
  "Room",
  "Rune",
  "Saga",
  "Shard",
  "Shrine",
]);

/**
 * Whether a type line names a creature type, on any face.
 *
 * Reads every subtype that is not an enchantment type as a creature type: a
 * type printed after this list was written is then never taken for a missing
 * one.
 *
 * @param typeLine - the card's English type line; "Front // Back" reads both faces
 * @returns false only when each subtype it prints is an enchantment type, or it prints none
 */
export function hasCreatureType(typeLine: string): boolean {
  return typeLine.split(" // ").some((face) => {
    const [, subtypes = ""] = face.split("—");
    return subtypes
      .split(" ")
      .some((word) => word.length > 0 && !ENCHANTMENT_TYPES.has(word));
  });
}
