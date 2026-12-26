/**
 * The section headings of a decklist text, read by both decklist parsers: `parseTextDecklist`
 * for a text a player pastes, and `parsePlainTextDecklist` for one a deck site serves.
 *
 * Deck interchange, pure. The words are those the site itself shows, prints and exports, in the
 * languages it is translated into (English and French; the other catalogs hold the English words),
 * so a list copied from a page comes back under the same sections. A heading is a whole line of
 * one of these words, without a number of copies. None of them is the name of a card a deck can
 * hold, in any language: each was looked up on Scryfall
 * (https://scryfall.com/docs/syntax#exact, read 2026-12-26), which has only a token and packaging
 * cards under "Companion", "Artifacts", "Lands", "Ramp" and "Card Draw", and "Commander" as the
 * French name of one half of a split card. Look a word up before adding it.
 *
 * @module deck/decklist-headings
 */
import type { DeckZone } from "./types";

/** Where the lines under a heading go: a slot of the command zone, or a zone of the deck. */
export type DecklistSection = "commander" | "partner" | "companion" | DeckZone;

/** What a heading opens: a section, or a group of cards inside the current zone. */
type HeadingKind = DecklistSection | "group";

/** The words of each kind, in lower case and without accents (see {@link headingWord}). */
const HEADING_WORDS: Readonly<Record<HeadingKind, readonly string[]>> = {
  commander: [
    "commander",
    "commanders",
    "commandant",
    "commandants",
    "oathbreaker",
  ],
  partner: ["partner", "partenaire"],
  companion: ["companion", "compagnon"],
  main: [
    "deck",
    "99",
    "main",
    "main deck",
    "mainboard",
    "principal",
    "deck principal",
  ],
  sideboard: ["sideboard", "reserve"],
  maybeboard: ["maybeboard", "considering", "a considerer"],
  group: [
    // Card types.
    ...["creature", "creatures"],
    ...["instant", "instants", "ephemere", "ephemeres"],
    ...["sorcery", "sorceries", "rituel", "rituels"],
    ...["artifact", "artifacts", "artefact", "artefacts"],
    ...["enchantment", "enchantments", "enchantement", "enchantements"],
    ...["planeswalker", "planeswalkers"],
    ...["battle", "battles", "bataille", "batailles"],
    ...["land", "lands", "terrain", "terrains"],
    // The site's own categories.
    // "Rampe" was the French word until 0.3.0; lists copied before keep it.
    ...["ramp", "rampe", "acceleration de mana"],
    ...["card draw", "pioche"],
    ...["removal", "retraits"],
    ...["board wipes", "destructions de masse"],
    ...["win conditions", "conditions de victoire"],
    "protection",
    ...["other", "autre"],
  ],
};

const KIND_OF_WORD: ReadonlyMap<string, HeadingKind> = new Map(
  (
    [
      "commander",
      "partner",
      "companion",
      "main",
      "sideboard",
      "maybeboard",
      "group",
    ] as const
  ).flatMap((kind) => HEADING_WORDS[kind].map((word) => [word, kind] as const))
);

/** A heading without its colon, its count, its capitals and its accents: `Réserve (15) :`. */
function headingWord(line: string): string {
  return line
    .trim()
    .replace(/:$/, "")
    .trimEnd()
    .replace(/\(\d+\)$/, "")
    .trimEnd()
    .normalize("NFD")
    .replaceAll(/\p{Mn}/gu, "")
    .toLowerCase();
}

/**
 * The section the lines after a heading belong to.
 *
 * A card type or a category, such as `Terrains (37)`, groups the cards of the zone it stands in;
 * after the command zone, those of the main deck.
 *
 * @param line - a whole line, any comment mark removed
 * @param current - the section the line stands in
 * @returns the section, or `null` when the line is not a heading
 */
export function sectionAfterHeading(
  line: string,
  current: DecklistSection
): DecklistSection | null {
  const kind = KIND_OF_WORD.get(headingWord(line));
  if (kind === undefined) return null;
  if (kind !== "group") return kind;
  return current === "sideboard" || current === "maybeboard" ? current : "main";
}
