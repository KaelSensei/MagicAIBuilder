/**
 * The glossary word a player types where they search for cards (I-64
 * requirement 6.4): "proxy" or "GC" in the builder's search.
 *
 * Site context, pure. `findHelp` answers a word as it is being typed, which is
 * right in a help page. Here cards are what the player came for, so only a
 * whole name counts.
 *
 * @module help/term-named
 */
import { searchWords, type FoundTerm, type HelpSearchIndex } from "./search";

/** What only a search in Scryfall's syntax holds: a field and its value, exact words, or a word to leave out. */
const CARD_SYNTAX = /[:=<>"!]|(?:^|\s)-/;

/** The names a word shows in one: "Édition (printing)" is also "Édition" and "printing". */
function partsOf(name: string): readonly string[] {
  return name.split(/[()]/).map(searchWords);
}

/**
 * The word whose name, or another of its names, is all that is typed. Capitals,
 * accents, plurals and little words do not count.
 *
 * @param typed - the card search as the player typed it
 * @returns the first in the glossary's order when several share the name, or null
 */
export function termNamed(
  { terms }: HelpSearchIndex,
  typed: string
): FoundTerm | null {
  const wanted = searchWords(typed);
  if (wanted === "" || CARD_SYNTAX.test(typed)) return null;
  const found = terms.find(
    ({ term, names }) =>
      names.includes(wanted) || partsOf(term.name).includes(wanted)
  );
  return found?.term ?? null;
}
