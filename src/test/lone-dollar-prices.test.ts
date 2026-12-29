// @vitest-environment node
/**
 * No code copies a deck row's dollar price and forgets its euro price (I-96
 * slice 4). {@link DOLLARS_ALONE} names the files, or the folders by their final
 * slash, that hold the dollars alone on purpose, each with its reason.
 */
import { describe, expect, it } from "vitest";
import { loneDollarPriceLines } from "./lone-dollar-prices";
import { readShippedSources } from "./shipped-sources";

const OWNED_COPIES =
  "A row of the collection or a line of a list to buy: I-96 leaves its one currency";
const PUBLIC_PAGE =
  "A public page or its feed sends only what it shows, and it shows no euro price";
const NOT_STORED = "Its card is made for the screen and never saved in a deck";

const DOLLARS_ALONE: Readonly<Record<string, string>> = {
  "src/app/api/collection/": OWNED_COPIES,
  "src/app/api/v1/collection/": OWNED_COPIES,
  "src/components/collection/": OWNED_COPIES,
  "src/components/deck/CollectionStatsPanel.tsx": OWNED_COPIES,
  "src/hooks/useAddRowToCollection.ts": OWNED_COPIES,
  "src/hooks/useCollectionRowWrites.ts": OWNED_COPIES,
  "src/lib/account-export/": OWNED_COPIES,
  "src/lib/api/openapi.ts": `${OWNED_COPIES}. Its deck card has both, which openapi.test.ts pins`,
  "src/lib/collection/": OWNED_COPIES,
  "src/lib/validation/collection-import.ts": OWNED_COPIES,
  "src/test/account-export-seed.ts": OWNED_COPIES,
  "src/test/builders/collection.ts": OWNED_COPIES,
  "src/test/collection-db-fake.ts": OWNED_COPIES,
  "src/components/card/CardTooltip.tsx":
    "The preview of a card shows the dollars alone: I-96 names the row and the total",
  "src/components/deck/CardPanel.tsx":
    "The card panel shows the dollars alone: I-96 names the row and the total",
  "src/lib/deck/printing-review.ts":
    "The review of a printing rule compares dollars, its one currency",
  "src/lib/deck/public-deck-select.ts": `${PUBLIC_PAGE}. A fork reads both, which its route test pins`,
  "src/lib/deck/builds/shown-build.ts": PUBLIC_PAGE,
  "src/lib/deck/shared-deck-curve-cards.ts": NOT_STORED,
  "src/lib/deck/viewer-deck-card.ts": NOT_STORED,
  "src/lib/playtest/engine/battlefield.ts": NOT_STORED,
  "src/test/builders/card.ts":
    "Its card has no price; an absent euro price is a card saved before the column",
};

/** The entry of {@link DOLLARS_ALONE} that covers a file. */
const exemptionOf = (path: string) =>
  Object.keys(DOLLARS_ALONE).find((entry) =>
    entry.endsWith("/") ? path.startsWith(entry) : path === entry
  );

const linesIn = (source: string) =>
  loneDollarPriceLines({ path: "row.ts", source });

describe("loneDollarPriceLines", () => {
  it.each([
    ["an object", "const row = { scryfallId, price: card.price };"],
    ["a destructuring", "const { imageUri, price } = held;"],
    ["an interface", "interface Row { artCropUri: string; price: number }"],
    ["a type", "type Row = { printingSource: string; price: number };"],
    ["a union of columns", 'type Column = "scryfallId" | "price";'],
  ])("finds %s that names a row's dollars alone", (_, source) => {
    expect(linesIn(`\n${source}`)).toEqual([2]);
  });

  it.each([
    ["both prices", "const row = { scryfallId, price, priceEur };"],
    ["a price that is not a row's", "const total = { price, quantity };"],
    ["a row copied whole", "const row = { ...held, scryfallId };"],
  ])("leaves out %s", (_, source) => {
    expect(linesIn(source)).toEqual([]);
  });

  it("reads a file whose generic function would be JSX in another", () => {
    const source =
      "const keep = <T>(row: T) => row;\nconst row = { scryfallId, price };";
    expect(linesIn(source)).toEqual([2]);
  });
});

describe("the deck rows of the app", () => {
  const found = readShippedSources()
    .filter(({ source }) => source.includes("price"))
    .flatMap((code) =>
      loneDollarPriceLines(code).map((line) => ({ path: code.path, line }))
    );

  it("carry the euro price wherever they carry the dollar price", () => {
    expect(
      found
        .filter(({ path }) => exemptionOf(path) === undefined)
        .map(({ path, line }) => `${path}:${line}`),
      "Copy `priceEur` beside `price`: both come from the same printing"
    ).toEqual([]);
  });

  it("name no exception that is no longer one", () => {
    const used = new Set(found.map(({ path }) => exemptionOf(path)));
    expect(
      Object.keys(DOLLARS_ALONE).filter((entry) => !used.has(entry))
    ).toEqual([]);
  });
});
