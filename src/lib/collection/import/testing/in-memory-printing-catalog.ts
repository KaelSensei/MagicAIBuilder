/**
 * An in-memory `PrintingCatalog` for tests, answering as Scryfall's
 * `/cards/collection` does: by id, by set and number (the set's case ignored),
 * or by exact name with one printing of the card.
 *
 * @module collection/import/testing/in-memory-printing-catalog
 */
import {
  CATALOG_BATCH_SIZE,
  type CatalogPrinting,
  type PrintingAsk,
  type PrintingCatalog,
} from "@/lib/collection/import/printing-catalog";

/** A printing of Sol Ring, `C21 263`, unless the test says otherwise. */
export function aPrinting(
  overrides: Partial<CatalogPrinting> = {}
): CatalogPrinting {
  return {
    scryfallId: "00000000-0000-4000-8000-000000000001",
    setCode: "c21",
    setName: "Commander 2021",
    collectorNumber: "263",
    name: "Sol Ring",
    otherNames: [],
    price: 1.5,
    imageUri: "https://cards.scryfall.io/grid/front/0/0/sol-ring.webp",
    ...overrides,
  };
}

/** The fake, with the questions it was asked and a way to make one fail. */
export interface InMemoryPrintingCatalog extends PrintingCatalog {
  readonly asked: readonly (readonly PrintingAsk[])[];
  /** Makes the next question reject, as a lost connection would. */
  readonly failNext: () => void;
}

/** @returns a catalog of `printings` */
export function inMemoryPrintingCatalog(
  printings: readonly CatalogPrinting[]
): InMemoryPrintingCatalog {
  const asked: (readonly PrintingAsk[])[] = [];
  let failing = false;

  const answer = (ask: PrintingAsk): CatalogPrinting | undefined => {
    if ("scryfallId" in ask) {
      return printings.find((card) => card.scryfallId === ask.scryfallId);
    }
    if ("name" in ask) {
      const name = ask.name.toLowerCase();
      return printings.find(
        (card) => card.name.split(" // ")[0]?.toLowerCase() === name
      );
    }
    return printings.find(
      (card) =>
        card.setCode === ask.setCode.toLowerCase() &&
        card.collectorNumber === ask.collectorNumber
    );
  };

  return {
    asked,
    failNext: () => {
      failing = true;
    },
    find: async (asks) => {
      asked.push(asks);
      if (asks.length > CATALOG_BATCH_SIZE) throw new Error("Too many cards");
      if (failing) {
        failing = false;
        throw new Error("The catalog did not answer");
      }
      return asks.flatMap((ask) => answer(ask) ?? []);
    },
  };
}
