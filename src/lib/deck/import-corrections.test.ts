import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { parseTextDecklist } from "./import";
import {
  correctList,
  correctLookup,
  foundCopiesByZone,
  printingUsedInstead,
  unfoundLines,
  type Corrections,
  type LineId,
} from "./import-corrections";
import { matchLines } from "./import-lookup";
import { decklistLines, indexPrintings } from "./import-printings";

function aPrinting(name: string, set: string, number: string): ScryfallCard {
  return aScryfallCard({
    id: `${set}-${number}`,
    name,
    set,
    collector_number: number,
  });
}

const SOL_RING = aPrinting("Sol Ring", "msc", "210");
const SOL_RING_C21 = aPrinting("Sol Ring", "c21", "263");
const SIGNET = aPrinting("Arcane Signet", "eld", "331");
const TALRAND = aPrinting("Talrand, Sky Summoner", "m13", "72");

/** A pasted list and its lookup: `byName` answers names, `byPrinting` the printings asked for. */
function previewOf(
  text: string,
  byName: readonly ScryfallCard[],
  byPrinting: readonly ScryfallCard[] = []
) {
  const list = parseTextDecklist(text);
  const lookup = matchLines(
    decklistLines(list),
    byName,
    indexPrintings(byPrinting)
  );
  return { list, lookup };
}

const taken = (...cards: [LineId, ScryfallCard][]): Corrections =>
  new Map(cards);

describe("the lines a preview leaves out", () => {
  it("are those no card answers, with their copies, their place and their printing", () => {
    const { list, lookup } = previewOf(
      "Commander\n1 Talrend (M13) 72\n\nCompanion\n1 Luruss\n\nDeck\n1 Arcane Signet\n2 Sol Rinng\n\nSideboard\n3 sol rinng",
      [SIGNET]
    );

    expect(unfoundLines(list, lookup)).toEqual([
      {
        id: "commander",
        name: "Talrend",
        printing: { setCode: "m13", collectorNumber: "72" },
        quantity: 1,
        place: "commander",
      },
      { id: "companion", name: "Luruss", quantity: 1, place: "companion" },
      { id: 1, name: "Sol Rinng", quantity: 2, place: "main" },
      { id: 2, name: "sol rinng", quantity: 3, place: "sideboard" },
    ]);
  });

  it("add no copy to the preview's counts", () => {
    const { list, lookup } = previewOf(
      "4 Arcane Signet\n2 Sol Rinng\nSideboard\n1 Arcane Signet\nConsidering\n3 Arcane Signet\n1 Typo",
      [SIGNET]
    );

    expect(foundCopiesByZone(list, lookup)).toEqual({
      main: 4,
      sideboard: 1,
      maybeboard: 3,
    });
  });
});

describe("a corrected list", () => {
  it("names the card taken in its line alone, and keeps the rest of the line", () => {
    const { list } = previewOf(
      "Commander\n1 Talrend\n1 Tymma\n\nCompanion\n1 Luruss\n\nDeck\n2 Sol Rinng (C21) 263\n\nSideboard\n1 Sol Rinng",
      []
    );

    expect(
      correctList(list, taken(["commander", TALRAND], [0, SOL_RING]))
    ).toMatchObject({
      commander: "Talrand, Sky Summoner",
      partner: "Tymma",
      companion: "Luruss",
      cards: [
        {
          name: "Sol Ring",
          quantity: 2,
          printing: { setCode: "c21", collectorNumber: "263" },
        },
        { name: "Sol Rinng", quantity: 1, zone: "sideboard" },
      ],
    });
    expect(
      correctList(list, taken(["partner", TALRAND], ["companion", SIGNET]))
    ).toMatchObject({
      commander: "Talrend",
      partner: "Talrand, Sky Summoner",
      companion: "Arcane Signet",
    });
  });

  it("finds the card taken, and still misses the lines not corrected", () => {
    const { list, lookup } = previewOf("1 Sol Rinng\n1 Typo", []);
    const corrections = taken([0, SOL_RING]);

    expect(
      correctLookup(correctList(list, corrections), lookup, corrections)
    ).toMatchObject({
      cards: [SOL_RING],
      missingNames: ["Typo"],
      fallbacks: [],
    });
  });

  it("puts the card taken before those the list found, whose printing two lines of one card then share", () => {
    const { list, lookup } = previewOf("1 Sol Ring\n1 Sol Rinng", [
      SOL_RING_C21,
    ]);
    const corrections = taken([1, SOL_RING]);

    expect(
      correctLookup(correctList(list, corrections), lookup, corrections).cards
    ).toEqual([SOL_RING, SOL_RING_C21]);
  });

  it("lists a corrected line among those that fall back to their name when its printing is another card's", () => {
    const { list, lookup } = previewOf(
      "1 Sol Rinng (ELD) 331\n1 Sol Rinng (C21) 263",
      [],
      [SIGNET, SOL_RING_C21]
    );
    const corrections = taken([0, SOL_RING], [1, SOL_RING]);

    expect(
      correctLookup(correctList(list, corrections), lookup, corrections)
        .fallbacks
    ).toEqual([
      {
        name: "Sol Ring",
        printing: { setCode: "eld", collectorNumber: "331" },
      },
    ]);
  });
});

describe("the printing used instead of the one a line names", () => {
  const { lookup } = previewOf(
    "1 Sol Rinng (C21) 263\n1 Sol Rinng (ELD) 331",
    [],
    [SIGNET, SOL_RING_C21]
  );
  const line = (setCode: string, collectorNumber: string) => ({
    name: "Sol Rinng",
    printing: { setCode, collectorNumber },
  });

  it("is none when the line names no printing, or one of the card's", () => {
    expect(
      printingUsedInstead({ name: "Sol Rinng" }, SOL_RING, lookup)
    ).toBeUndefined();
    expect(
      printingUsedInstead(line("c21", "263"), SOL_RING, lookup)
    ).toBeUndefined();
  });

  it("is the offered card's when the line names another card's, or one that does not exist", () => {
    const used = { setCode: "msc", collectorNumber: "210" };

    expect(printingUsedInstead(line("eld", "331"), SOL_RING, lookup)).toEqual(
      used
    );
    expect(printingUsedInstead(line("c21", "9999"), SOL_RING, lookup)).toEqual(
      used
    );
  });

  it("is the one the list already found for the card", () => {
    expect(
      printingUsedInstead(line("eld", "331"), SOL_RING, {
        cards: [SOL_RING_C21],
        printings: lookup.printings,
      })
    ).toEqual({ setCode: "c21", collectorNumber: "263" });
  });

  it("is not told when Scryfall gives no set or number", () => {
    const { set: _set, ...unnumbered } = SOL_RING;

    expect(
      printingUsedInstead(line("eld", "331"), unnumbered, lookup)
    ).toBeUndefined();
  });
});
