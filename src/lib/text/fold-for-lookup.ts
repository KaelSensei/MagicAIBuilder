/**
 * A name or a typed line, reduced to what a lookup by name compares.
 *
 * Shared kernel, pure. Quick add finds the player's decks
 * (`deck/find-decks-by-name`) and the builder's commands
 * (`search/find-commands`) with it, so one line reads the same for both.
 *
 * @module text/fold-for-lookup
 */
import { spellOutLigatures, stripDiacritics } from "@/lib/text/transliterate";

/**
 * `text` without its accents, ligatures, curly apostrophes and capitals, its
 * ends trimmed and its inner spaces single.
 *
 * @param text - a name or a typed line, in any language
 * @returns the text to compare; not for display
 */
export function foldForLookup(text: string): string {
  return stripDiacritics(spellOutLigatures(text))
    .replaceAll("’", "'")
    .toLowerCase()
    .trim()
    .replaceAll(/\s+/g, " ");
}
