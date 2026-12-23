/**
 * Whether the name a file writes and the name the catalog gives are one card's.
 *
 * Collection context, domain: pure. The import checks it when a row names its
 * printing by set and number, because an app's own numbering, or a wrongly
 * chosen column, would otherwise add another card without a word.
 *
 * @module collection/import/card-names
 */
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { spellOutLigatures, stripDiacritics } from "@/lib/text/transliterate";
import type { CatalogPrinting } from "./printing-catalog";

/** A name without the differences that do not tell two cards apart: case, spaces, apostrophes, accents. */
export function cardNameKey(name: string): string {
  return spellOutLigatures(stripDiacritics(normalizeImportedName(name)));
}

/**
 * Every key a printing answers to: its name, its front face, its faces joined
 * by the bare slash Magic Online writes, and the names printed on it.
 */
export function printingNameKeys({
  name,
  otherNames,
}: Pick<CatalogPrinting, "name" | "otherNames">): readonly string[] {
  const [front = name] = name.split(" // ");
  const oneSlash = name.replace(" // ", "/");
  return [name, front, oneSlash, ...otherNames].map(cardNameKey);
}
