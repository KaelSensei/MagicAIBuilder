/**
 * Finds the player's decks whose name answers a typed line.
 *
 * Deck building, pure. Quick add uses it to open another deck by name (I-37
 * slice 23). Case, accents, ligatures and the curly apostrophe do not matter,
 * nor does the order of the words. A word may match inside a longer one,
 * because a Japanese or Chinese name writes no space between its words.
 *
 * Not responsible for: reading the decks, or leaving out the open one.
 *
 * @module deck/find-decks-by-name
 */
import { spellOutLigatures, stripDiacritics } from "@/lib/text/transliterate";

/** Shortest line, once trimmed, that is looked up: the same as a card search. */
const MIN_LINE_LENGTH = 2;

/** `text` as it is compared, its ends trimmed and its inner spaces single. */
function fold(text: string): string {
  return stripDiacritics(spellOutLigatures(text))
    .replaceAll("’", "'")
    .toLowerCase()
    .trim()
    .replaceAll(/\s+/g, " ");
}

/** How well a folded name answers a folded line; the lowest comes first. */
function rankOf(name: string, line: string): number {
  if (name === line) return 0;
  return name.startsWith(line) ? 1 : 2;
}

/**
 * The decks whose name holds every word of the line: the exact name first,
 * then the names that start with the line, then the others. Decks that match
 * as well keep the order they were given in.
 *
 * @param decks - the decks to look in, in the order the player expects them
 * @param line - what the player typed; under two characters it finds nothing
 * @param limit - how many decks to return at most
 * @returns the matching decks, the best first
 */
export function findDecksByName<TDeck extends { readonly name: string }>(
  decks: readonly TDeck[],
  line: string,
  limit: number
): readonly TDeck[] {
  const wanted = fold(line);
  if (wanted.length < MIN_LINE_LENGTH) return [];
  const words = wanted.split(" ");
  return decks
    .map((deck) => ({ deck, name: fold(deck.name) }))
    .filter(({ name }) => words.every((word) => name.includes(word)))
    .sort((a, b) => rankOf(a.name, wanted) - rankOf(b.name, wanted))
    .slice(0, limit)
    .map(({ deck }) => deck);
}
