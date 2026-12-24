/**
 * The port the import looks printings up through, and what it needs of one.
 *
 * Collection context, application. The browser's adapter asks Scryfall
 * (`scryfall-printing-catalog.ts`); `testing/in-memory-printing-catalog.ts` is
 * the fake.
 *
 * @module collection/import/printing-catalog
 */

/** The most cards one question may name: Scryfall's limit (https://scryfall.com/docs/api/cards/collection, read 2026-11-10). */
export const CATALOG_BATCH_SIZE = 75;

/** One card asked for: a printing by its id or its set and number, or any printing by name. */
export type PrintingAsk =
  | { readonly scryfallId: string }
  | { readonly setCode: string; readonly collectorNumber: string }
  | { readonly name: string };

/** One printing, with what a collection row stores of it. */
export interface CatalogPrinting {
  readonly scryfallId: string;
  /** Lower-cased. */
  readonly setCode: string;
  /** In English; the code when the catalog names no set. */
  readonly setName: string;
  readonly collectorNumber: string;
  readonly name: string;
  /** The names it goes by elsewhere: as printed in its language. */
  readonly otherNames: readonly string[];
  readonly price: number | null;
  readonly imageUri: string;
}

/** Where printings are looked up. */
export interface PrintingCatalog {
  /**
   * @param asks - at most {@link CATALOG_BATCH_SIZE} cards
   * @returns the printings found, in any order; an unknown card is absent
   * @throws when the catalog did not answer: nothing is known of any of them
   */
  readonly find: (
    asks: readonly PrintingAsk[]
  ) => Promise<readonly CatalogPrinting[]>;
}
