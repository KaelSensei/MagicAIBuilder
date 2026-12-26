/**
 * Whether a card name is close enough to a misspelt one to be offered for it (I-10).
 *
 * Card catalog context, pure. Scryfall's fuzzy match can answer a card nobody could mean:
 * `fuzzy=Sol Rng` gave Oathsworn Giant on 2026-12-23, through its Portuguese name, Soldado Jurado.
 * What it answers is checked here before the player sees it. Not responsible for the lookups
 * (`close-name.ts`).
 *
 * @module scryfall/name-closeness
 */
import { spellOutLigatures, stripDiacritics } from "@/lib/text/transliterate";
import { scryfallCollectionLookupName } from "./name-index";
import type { ScryfallCard } from "./types";

/**
 * One letter in this many may be wrong, of the longer name: two in "Sol Ring", seven in
 * "Asmoranomardicadaistinaculdacar", none in "Opt". Two swapped letters count as two. At one in
 * four, two cards that share half their words ("Sword of Fire and Ice", "Sword of War and Peace")
 * stay apart.
 */
const LETTERS_PER_MISTAKE = 4;

/** A name's front face without case, accents, ligatures or punctuation, its words one space apart. */
export function foldName(name: string): string {
  return stripDiacritics(spellOutLigatures(scryfallCollectionLookupName(name)))
    .toLowerCase()
    .replaceAll("'", "")
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The fewest letters to add, leave out or change to turn one text into the other (Levenshtein). */
function editDistance(from: string, to: string): number {
  let previous = Array.from({ length: to.length + 1 }, (_, column) => column);
  for (let row = 1; row <= from.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= to.length; column += 1) {
      const changed = from[row - 1] === to[column - 1] ? 0 : 1;
      current.push(
        Math.min(
          previous[column] + 1,
          current[column - 1] + 1,
          previous[column - 1] + changed
        )
      );
    }
    previous = current;
  }
  return previous[to.length];
}

/** How many letters are wrong between two folded names; null when they are too many for a typo. */
function mistakesBetween(typed: string, name: string): number | null {
  const mistakes = editDistance(typed, name);
  const allowed = Math.floor(
    Math.max(typed.length, name.length) / LETTERS_PER_MISTAKE
  );
  return mistakes <= allowed ? mistakes : null;
}

/** Whether every word typed is a whole word of the name; no word at all is none of them. */
function isPartOf(typed: string, name: string): boolean {
  const words = new Set(name.split(" "));
  return typed !== "" && typed.split(" ").every((word) => words.has(word));
}

/**
 * Whether a card is close to the name the player typed: a few letters away from it, or holding
 * every word of it.
 *
 * @param typed - the name as the player wrote it
 * @param card - the printing Scryfall matched: its English name counts, and the name printed on it
 *   when it is in another language; a double-faced card goes by its front face
 */
export function isCloseToCard(
  typed: string,
  card: Pick<ScryfallCard, "name" | "printed_name" | "card_faces">
): boolean {
  const wanted = foldName(typed);
  return [card.name, card.printed_name, card.card_faces?.[0]?.printed_name]
    .filter((name) => name !== undefined)
    .map(foldName)
    .some(
      (name) => mistakesBetween(wanted, name) !== null || isPartOf(wanted, name)
    );
}

/**
 * The name a misspelt one is closest to, by the letters alone: a partial name fits several.
 *
 * @param typed - the name as the player wrote it
 * @param names - the names to choose from
 * @returns the name, or null when none is a few letters away, or two different ones are as close
 */
export function closestName(
  typed: string,
  names: readonly string[]
): string | null {
  const wanted = foldName(typed);
  let closest: { name: string | null; folded: string; mistakes: number } = {
    name: null,
    folded: "",
    mistakes: Number.POSITIVE_INFINITY,
  };
  for (const name of names) {
    const folded = foldName(name);
    const mistakes = mistakesBetween(wanted, folded);
    if (mistakes === null || folded === closest.folded) continue;
    if (mistakes < closest.mistakes) closest = { name, folded, mistakes };
    else if (mistakes === closest.mistakes)
      closest = { ...closest, name: null };
  }
  return closest.name;
}
