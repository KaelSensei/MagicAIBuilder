/**
 * What a companion's rule reads of one card of the starting deck: whether it is a land, its card
 * types, its creature types and the symbols of its mana cost.
 *
 * Deck building, pure. A stored row joins the two parts of a card as `Front // Back`. In the deck
 * only the first part counts, for a double-faced card (CR 712.6a) and for a card with a spell printed
 * inside (CR 716.4, 721.4, 723.4); a split card has both halves combined (CR 709.4).
 *
 * Not responsible for: which companion asks what (`companion.ts`).
 *
 * @module deck/companion-card
 */
import { hasCardType } from "@/lib/deck-lab/card-faces";
import { isEveryCreatureType } from "@/modules/format-rules";
import { isPermanentCard } from "./permanent-card";
import type { DeckCard } from "./types";

/** What stands between the two parts of a stored card. */
const PART_SEPARATOR = " // ";

/** The first part of a stored `Front // Back` field. */
function firstPart(field: string): string {
  const [first = ""] = field.split(PART_SEPARATOR, 1);
  return first;
}

/**
 * Whether the card is known to be something else than a land. A row can lack its type line (a card
 * package may not send one): nothing is known of it, so it is not judged.
 *
 * @param card - its stored type line
 * @returns true when its first part has a type line without the land type
 */
export function isNonlandCard({
  typeLine,
}: Pick<DeckCard, "typeLine">): boolean {
  const front = { typeLine: firstPart(typeLine) };
  return front.typeLine !== "" && !hasCardType(front, "Land");
}

/** The second part of an adventurer card (CR 716.2) or an omen card (CR 721.2). */
const INSET_SPELL = /— (?:Adventure|Omen)\b/;

/**
 * Whether the row is a split card (CR 709.1). Rows keep no layout, but Scryfall joins the two costs
 * of a split, adventurer, omen or preparation card and of no double-faced one. Of those, only a
 * split card has two halves of one nature: two instants or sorceries, or two Rooms. Checked on
 * 2026-12-23 with https://api.scryfall.com/cards/search?q=layout%3Asplit, `layout:adventure` and
 * `layout:prepare`.
 */
function isSplitCard({
  manaCost,
  typeLine,
}: Pick<DeckCard, "manaCost" | "typeLine">): boolean {
  const [left = "", right = ""] = typeLine.split(PART_SEPARATOR);
  return (
    manaCost.includes(PART_SEPARATOR) &&
    !INSET_SPELL.test(right) &&
    isPermanentCard({ typeLine: left }) === isPermanentCard({ typeLine: right })
  );
}

/** The supertypes (CR 205.4a), printed before the card types. No card type holds one of these words. */
const SUPERTYPE = /Basic|Legendary|Ongoing|Snow|World/;

/**
 * The card types of a card in the deck: supertypes and subtypes are not among them. A split card
 * has the types of both halves (CR 709.4c).
 *
 * @param card - its stored type line and mana cost
 * @returns its card types
 */
export function cardTypesOf(
  card: Pick<DeckCard, "manaCost" | "typeLine">
): readonly string[] {
  const typeLine = isSplitCard(card) ? card.typeLine : firstPart(card.typeLine);
  return typeLine
    .split(PART_SEPARATOR)
    .flatMap((half) => (half.split(" —")[0] ?? "").split(" "))
    .filter((word) => !SUPERTYPE.test(word));
}

/** One mana symbol of a cost, braces included (CR 107.4). */
const MANA_SYMBOL = /\{[^{}]+\}/g;

/**
 * Whether the card's mana cost has the same mana symbol twice. The symbols are compared as printed,
 * so {R/G} is not {R}, and {X}{X} repeats one (Jegantha's ruling of 2020-04-17). A split card shows
 * the symbols of both halves: Fire // Ice "contains the mana symbol {1} twice" (CR 709.4b). A land
 * has no mana cost (CR 202.1b), though the row of a land with an adventure holds the adventure's.
 *
 * @param card - its stored mana cost and type line
 * @returns true when a symbol comes back
 */
export function repeatsManaSymbol(
  card: Pick<DeckCard, "manaCost" | "typeLine">
): boolean {
  if (!isNonlandCard(card)) return false;
  const cost = isSplitCard(card) ? card.manaCost : firstPart(card.manaCost);
  const symbols = cost.match(MANA_SYMBOL) ?? [];
  return new Set(symbols).size < symbols.length;
}

/** The creature types Kaheera asks for, after the em dash (CR 205.3a). */
const KAHEERA_TYPE = /— .*\b(?:Cat|Elemental|Nightmare|Dinosaur|Beast)\b/;

/**
 * Whether the card is a creature card with none of the types Kaheera, the Orphanguard asks for. A
 * changeling has them all (CR 702.73a).
 *
 * @param card - its stored type line and Oracle text
 * @returns true when Kaheera's rule excludes it
 */
export function isOutsideKaheeraTypes(
  card: Pick<DeckCard, "oracleText" | "typeLine">
): boolean {
  const typeLine = firstPart(card.typeLine);
  return (
    hasCardType({ typeLine }, "Creature") &&
    !KAHEERA_TYPE.test(typeLine) &&
    !isEveryCreatureType(firstPart(card.oracleText))
  );
}
