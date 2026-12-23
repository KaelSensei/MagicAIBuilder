/**
 * The sample decklist an empty text box shows: Bulk Edit's and the import
 * dialog's.
 *
 * Deck interchange, domain: pure. The sample stays in English in every
 * language: `parseTextDecklist` matches the English section headers, so a
 * localised one would show input the parser does not read as sections.
 *
 * @module deck/decklist-example
 */
import { getFormatConfig, type DeckFormat } from "./formats";

const COMMANDER_EXAMPLE = [
  "Commander",
  "1 Atraxa, Praetors' Voice",
  "",
  "Deck",
  "1 Sol Ring",
  "1 Arcane Signet",
  "4 Forest",
  "...",
].join("\n");

/**
 * CR 100.2a: up to four copies of a card, and any number of basic lands;
 * CR 100.4a: a sideboard of up to 15 cards. Opt and Negate are legal in the
 * six constructed formats, Pauper included (Scryfall, read 2026-12-23).
 */
const CONSTRUCTED_EXAMPLE = [
  "Deck",
  "4 Opt",
  "20 Island",
  "...",
  "",
  "Sideboard",
  "3 Negate",
].join("\n");

/**
 * A short decklist that fits the format: a commander and singletons where the
 * format has a commander (CR 903.3), four copies and a sideboard elsewhere.
 */
export function decklistExample(format: DeckFormat): string {
  return getFormatConfig(format).hasCommander
    ? COMMANDER_EXAMPLE
    : CONSTRUCTED_EXAMPLE;
}
