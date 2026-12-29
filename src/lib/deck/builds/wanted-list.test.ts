import { describe, expect, it } from "vitest";
import { parseTextDecklist } from "@/lib/deck/import";
import { matchLines } from "@/lib/deck/import-lookup";
import { decklistLines, indexPrintings } from "@/lib/deck/import-printings";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { aScryfallCard } from "@/test/builders/scryfall";
import { buildCardOf, buildListOf } from "./build-rows";
import { inRuledPrintings, namesForTheRule, wantedCards } from "./wanted-list";

const row = (...args: Parameters<typeof newDeckCard>) =>
  buildCardOf(newDeckCard(...args));

const ATRAXA = "Atraxa, Praetors' Voice";
const MAIN = [
  row(ATRAXA, { isCommander: true, category: "commander" }),
  row("Forest", { quantity: 6, scryfallId: "forest-unhinged" }),
  row("Opt", { zone: "sideboard" }),
  row("Ponder", { zone: "maybeboard" }),
];

const uuid = (last: number) =>
  `00000000-0000-4000-8000-${String(last).padStart(12, "0")}`;
const CARDS = [
  ATRAXA,
  "Forest",
  "Opt",
  "Mystic Remora",
  "Thrasios, Triton Hero",
  "Tymna the Weaver",
  "Lurrus of the Dream-Den",
].map((name, index) => aScryfallCard({ id: uuid(index + 1), name }));
const FOREST_LEA = aScryfallCard({
  id: uuid(90),
  name: "Forest",
  set: "lea",
  collector_number: "294",
});

function wantedOf(text: string, main = MAIN) {
  const list = parseTextDecklist(text);
  const lookup = matchLines(
    decklistLines(list),
    CARDS,
    indexPrintings([FOREST_LEA])
  );
  const { commandZone, lines } = buildListOf(wantedCards(main, list, lookup));
  return {
    commandZone,
    lines: lines.map(
      ({ quantity, name, zone, printing }) =>
        `${quantity} ${name} ${zone} ${printing}`
    ),
  };
}

const KEPT = [
  "1 Opt sideboard scryfall-opt",
  "1 Ponder maybeboard scryfall-ponder",
];

describe("wantedCards", () => {
  it("keeps main's printing of a card, and takes the found one of a new card", () => {
    expect(wantedOf("4 Forest\n1 Mystic Remora").lines).toEqual([
      "4 Forest main forest-unhinged",
      `1 Mystic Remora main ${uuid(4)}`,
      ...KEPT,
    ]);
  });

  // I-96 slice 4: the printing main holds is worth what its row says, in both currencies.
  it("keeps both prices of main's printing", () => {
    const main = [
      row("Forest", { scryfallId: "unhinged", price: 1.25, priceEur: 0.9 }),
    ];
    const list = parseTextDecklist("4 Forest");
    const lookup = matchLines(decklistLines(list), CARDS, indexPrintings([]));

    expect(wantedCards(main, list, lookup)).toMatchObject([
      { quantity: 4, scryfallId: "unhinged", price: 1.25, priceEur: 0.9 },
    ]);
  });

  it("takes the printing a line names", () => {
    expect(wantedOf("4 Forest (LEA) 294").lines).toContain(
      `4 Forest main ${uuid(90)}`
    );
  });

  it("keeps the printing of a card that changes zone", () => {
    expect(wantedOf("1 Opt\n\nSideboard\n1 Forest").lines).toEqual([
      "1 Forest sideboard forest-unhinged",
      "1 Opt main scryfall-opt",
      "1 Ponder maybeboard scryfall-ponder",
    ]);
  });

  it("leaves main's commander in its place when the list heads none, whether or not it lists it", () => {
    for (const text of ["1 Forest", `1 ${ATRAXA}\n1 Forest`]) {
      const { commandZone, lines } = wantedOf(text);

      expect(commandZone.commander).toBe(ATRAXA);
      expect(lines.some((line) => line.includes("Atraxa"))).toBe(false);
    }
  });

  it("takes the commanders and the companion the list heads", () => {
    const { commandZone, lines } = wantedOf(
      `Commander\n1 Thrasios, Triton Hero\n1 Tymna the Weaver\n\nCompanion\n1 Lurrus of the Dream-Den\n\nDeck\n1 ${ATRAXA}`
    );

    expect(commandZone).toEqual({
      commander: "Thrasios, Triton Hero",
      partner: "Tymna the Weaver",
      companion: "Lurrus of the Dream-Den",
    });
    expect(lines[0]).toBe(`1 ${ATRAXA} main scryfall-atraxa-praetors-voice`);
  });

  it("keeps the companion when the list heads a commander alone", () => {
    const companion = row("Lurrus of the Dream-Den", { category: "companion" });

    const { commandZone } = wantedOf(
      "Commander\n1 Thrasios, Triton Hero\n\nDeck\n1 Forest",
      [...MAIN, companion]
    );

    expect(commandZone).toEqual({
      commander: "Thrasios, Triton Hero",
      partner: null,
      companion: companion.name,
    });
  });

  it("keeps each zone's own printing of a card held in two zones", () => {
    const sideboardForest = row("Forest", {
      zone: "sideboard",
      scryfallId: "forest-side",
    });

    expect(
      wantedOf("5 Forest\n\nSideboard\n2 Forest", [...MAIN, sideboardForest])
        .lines
    ).toEqual([
      "5 Forest main forest-unhinged",
      "2 Forest sideboard forest-side",
      "1 Ponder maybeboard scryfall-ponder",
    ]);
  });

  it("keeps main's cards, without its commander, when the list has only a sideboard", () => {
    const rows = wantedCards(
      MAIN,
      parseTextDecklist("Sideboard\n1 Opt"),
      matchLines([{ name: "Opt" }], CARDS, indexPrintings([]))
    );

    expect(rows.map(({ name }) => name).toSorted()).toEqual(
      [ATRAXA, "Forest", "Opt", "Ponder"].toSorted()
    );
  });

  describe("with a pair of commanders", () => {
    const THRASIOS = "Thrasios, Triton Hero";
    const TYMNA = "Tymna the Weaver";
    const PAIR = [
      row(THRASIOS, { isCommander: true, category: "commander" }),
      row(TYMNA, { isCommander: true, isPartner: true, category: "commander" }),
      row("Forest", { quantity: 6 }),
    ];

    it("keeps both when the list heads none, even written among the cards", () => {
      const { commandZone, lines } = wantedOf(
        `1 ${THRASIOS}\n1 ${TYMNA}\n6 Forest`,
        PAIR
      );

      expect(commandZone).toMatchObject({
        commander: THRASIOS,
        partner: TYMNA,
      });
      expect(lines).toEqual(["6 Forest main scryfall-forest"]);
    });

    it("drops the partner when the list heads a commander alone", () => {
      const { commandZone } = wantedOf(
        `Commander\n1 ${ATRAXA}\n\nDeck\n6 Forest`,
        PAIR
      );

      expect(commandZone).toEqual({
        commander: ATRAXA,
        partner: null,
        companion: null,
      });
    });

    it("counts only one copy as the commander, and only in the main deck", () => {
      expect(
        wantedOf(`3 ${THRASIOS}\n\nSideboard\n1 ${TYMNA}`, PAIR).lines
      ).toEqual([
        `2 ${THRASIOS} main scryfall-thrasios-triton-hero`,
        `1 ${TYMNA} sideboard scryfall-tymna-the-weaver`,
      ]);
    });
  });
});

describe("the player's printing rule", () => {
  const legacy = row("Mystic Remora");
  const named = row("Mystic Remora", {
    zone: "sideboard",
    scryfallId: "named",
    printingSource: "explicit",
  });
  const columns = {
    scryfallId: "ruled",
    imageUri: "ruled.webp",
    artCropUri: "ruled-art.webp",
    price: 2,
    priceEur: 1.6,
    printingSource: "rule",
  } as const;

  it("is asked for the cards new to the deck that nobody named a printing for, once each", () => {
    expect(
      namesForTheRule(MAIN, [
        ...MAIN,
        row("Forest", { zone: "sideboard" }),
        legacy,
        { ...legacy, zone: "maybeboard" },
        { ...named, name: "Opt in Another Life" },
      ])
    ).toEqual(["Mystic Remora"]);
  });

  it("changes the printing of those cards alone", () => {
    const cards = inRuledPrintings(
      [MAIN[1], legacy, named],
      new Map([["Mystic Remora", columns]])
    );

    expect(cards).toEqual([MAIN[1], { ...legacy, ...columns }, named]);
  });
});
