import type { ScryfallCard } from "@/lib/scryfall/types";

/** The first part of a `Front // Back` field: the characteristics a card has in the command zone. */
function firstPartOf(field: string): string {
  return field.split(" // ", 1)[0] ?? "";
}

/**
 * Whether a card may be designated as a commander.
 *
 * CR 903.3 and 903.3a (comprehensive rules of 2026-11-06): a legendary
 * creature, a legendary Vehicle, a legendary Spacecraft with a power/toughness
 * box, or a card whose text says it can be your commander. A multi-face card is
 * judged by its front face, and a flip card by its top half (CR 710.2): a saved
 * one has no faces, only the two halves joined in each field.
 *
 * @param card - Scryfall card data
 * @returns true when the card can fill a command slot on its own
 */
export function isCommanderEligible(card: ScryfallCard): boolean {
  const front = card.card_faces?.[0];
  const typeLine = (
    front?.type_line ?? firstPartOf(card.type_line)
  ).toLowerCase();
  const oracleText = (
    front?.oracle_text ?? firstPartOf(card.oracle_text ?? "")
  ).toLowerCase();

  if (oracleText.includes("can be your commander")) return true;
  if (!typeLine.includes("legendary")) return false;
  if (typeLine.includes("creature") || typeLine.includes("vehicle")) {
    return true;
  }
  return (
    typeLine.includes("spacecraft") &&
    (front?.power ?? card.power) !== undefined
  );
}

/**
 * Whether a card is a Background, which can only be a second commander beside
 * a commander that says "Choose a Background".
 *
 * @param card - Scryfall card data
 * @returns true when the card has the Background subtype
 */
export function isBackground(card: ScryfallCard): boolean {
  return /\bbackground\b/i.test(card.type_line);
}
