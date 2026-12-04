import { describe, it, expect } from "vitest";
import {
  buildScryfallNameIndex,
  getUnmatchedImportedNames,
  normalizeImportedName,
  scryfallCollectionLookupName,
  scryfallCollectionLookupNames,
} from "./name-index";
import type { ScryfallCard } from "./types";
import { aScryfallCard } from "@/test/builders/scryfall";

function makeCard(overrides: Partial<ScryfallCard>): ScryfallCard {
  return aScryfallCard({
    id: "id-1",
    name: "Test Card",
    cmc: 2,
    type_line: "Instant",
    ...overrides,
  });
}

describe("scryfallCollectionLookupName", () => {
  it("strips back face after spaced // for collection API", () => {
    expect(
      scryfallCollectionLookupName("Etali, Primal Conqueror // Etali, Primal Sickness")
    ).toBe("Etali, Primal Conqueror");
  });

  it("strips back face when // has no surrounding spaces", () => {
    expect(scryfallCollectionLookupName("Wear//Tear")).toBe("Wear");
  });

  it("leaves normal card names unchanged", () => {
    expect(scryfallCollectionLookupName("Sol Ring")).toBe("Sol Ring");
  });

  it("uses canonical apostrophes for copied card names", () => {
    expect(scryfallCollectionLookupName("Urza’s Saga")).toBe("Urza's Saga");
  });
});

describe("buildScryfallNameIndex", () => {
  it("indexes full name and front-face name for split cards", () => {
    const card = makeCard({
      name: "Discovery // Dispersal",
      layout: "split",
      card_faces: [
        { name: "Discovery" },
        { name: "Dispersal" },
      ],
    });
    const index = buildScryfallNameIndex([card]);

    expect(index.get(normalizeImportedName("Discovery // Dispersal"))?.id).toBe("id-1");
    expect(index.get(normalizeImportedName("Discovery"))?.id).toBe("id-1");
  });

  it("indexes front face from card_faces when Scryfall name is only front face", () => {
    const card = makeCard({
      name: "Etali, Primal Conqueror // Etali, Primal Sickness",
      layout: "transform",
      card_faces: [
        { name: "Etali, Primal Conqueror" },
        { name: "Etali, Primal Sickness" },
      ],
    });

    const index = buildScryfallNameIndex([card]);
    expect(index.get(normalizeImportedName("Etali, Primal Conqueror"))?.id).toBe("id-1");
  });

  it("matches a pasted smart apostrophe to the canonical card name", () => {
    const index = buildScryfallNameIndex([makeCard({ name: "Urza's Saga" })]);
    expect(index.get(normalizeImportedName("Urza’s Saga"))?.id).toBe("id-1");
  });
});

// Magic Online writes a split card's halves joined by a bare slash (`Fire/Ice`,
// I-50 requirement 3.4), a name Scryfall's collection endpoint does not find
// (recorded in fixtures/layout-collection-v1.ts, 2026-12-04).
describe("Magic Online's A/B names", () => {
  it("asks Scryfall for Fire/Ice as written, then by the part before its slash", () => {
    expect(scryfallCollectionLookupNames("Fire/Ice")).toEqual(["Fire/Ice", "Fire"]);
  });

  it("asks once for a name without a bare slash, as the single lookup name", () => {
    expect(scryfallCollectionLookupNames("Fire // Ice")).toEqual(["Fire"]);
    expect(scryfallCollectionLookupNames("Sol Ring")).toEqual(["Sol Ring"]);
  });

  it("asks once for a name whose slash has nothing before it", () => {
    expect(scryfallCollectionLookupNames("/Ice")).toEqual(["/Ice"]);
  });

  it("resolves Fire/Ice to the card Scryfall names Fire // Ice", () => {
    const index = buildScryfallNameIndex([
      makeCard({ name: "Fire // Ice", layout: "split" }),
    ]);

    expect(index.get(normalizeImportedName("Fire/Ice"))?.name).toBe("Fire // Ice");
  });

  // Summon: Choco/Mog (FIN 35) holds a slash in its own name; a card named
  // `Summon: Choco // Mog` is made up here, to show which one wins.
  it.each([
    ["listed after", ["Summon: Choco/Mog", "Summon: Choco // Mog"]],
    ["listed before", ["Summon: Choco // Mog", "Summon: Choco/Mog"]],
  ])(
    "keeps the exact match of a name that holds a slash, the other card %s",
    (_order, names) => {
      const index = buildScryfallNameIndex(
        names.map((name) => makeCard({ id: name, name }))
      );

      expect(index.get(normalizeImportedName("Summon: Choco/Mog"))?.name).toBe(
        "Summon: Choco/Mog"
      );
    }
  );
});

describe("getUnmatchedImportedNames", () => {
  it("reports unresolved pasted names without repeating equivalent names", () => {
    const index = buildScryfallNameIndex([makeCard({ name: "Urza's Saga" })]);

    expect(getUnmatchedImportedNames(
      ["Urza’s Saga", "Unknown Card", " unknown  card "],
      index
    )).toEqual(["Unknown Card"]);
  });
});
