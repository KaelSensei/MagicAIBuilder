import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { compareDeckCards, compareDeckProfiles } from "./comparison";

describe("compareDeckCards", () => {
  it("separates shared cards, exclusive cards, and quantity changes", () => {
    const result = compareDeckCards(
      [
        {
          scryfallId: "sol-ring",
          name: "Sol Ring",
          colorIdentity: [],
          quantity: 1,
        },
        {
          scryfallId: "island",
          name: "Island",
          colorIdentity: ["U"],
          quantity: 3,
        },
        {
          scryfallId: "island",
          name: "Island",
          colorIdentity: ["U"],
          quantity: 2,
        },
        { name: "Counterspell", colorIdentity: ["U"], quantity: 1 },
      ],
      [
        {
          scryfallId: "sol-ring",
          name: "Sol Ring",
          colorIdentity: [],
          quantity: 1,
        },
        {
          scryfallId: "island",
          name: "Island",
          colorIdentity: ["U"],
          quantity: 7,
        },
        { name: "Swords to Plowshares", colorIdentity: ["W"], quantity: 1 },
      ]
    );

    expect(result.shared).toEqual([
      {
        key: "island",
        name: "Island",
        colorIdentity: ["U"],
        leftQuantity: 5,
        rightQuantity: 7,
      },
      {
        key: "sol-ring",
        name: "Sol Ring",
        colorIdentity: [],
        leftQuantity: 1,
        rightQuantity: 1,
      },
    ]);
    expect(result.onlyLeft).toEqual([
      {
        key: "counterspell",
        name: "Counterspell",
        colorIdentity: ["U"],
        quantity: 1,
      },
    ]);
    expect(result.onlyRight).toEqual([
      {
        key: "swords to plowshares",
        name: "Swords to Plowshares",
        colorIdentity: ["W"],
        quantity: 1,
      },
    ]);
    expect(result.quantityChanges).toEqual([
      {
        key: "island",
        name: "Island",
        colorIdentity: ["U"],
        leftQuantity: 5,
        rightQuantity: 7,
      },
    ]);
  });

  it("matches printings by card name when their Scryfall ids differ", () => {
    const result = compareDeckCards(
      [
        {
          scryfallId: "printing-a",
          name: "Arcane Signet",
          colorIdentity: [],
          quantity: 1,
        },
      ],
      [
        {
          scryfallId: "printing-b",
          name: " arcane  signet ",
          colorIdentity: [],
          quantity: 1,
        },
      ]
    );

    expect(result.shared).toHaveLength(1);
    expect(result.onlyLeft).toEqual([]);
    expect(result.onlyRight).toEqual([]);
  });
});

describe("compareDeckCards between zones", () => {
  const ring = (zone?: "main" | "sideboard" | "maybeboard", quantity = 1) => ({
    name: "Sol Ring",
    colorIdentity: [],
    quantity,
    ...(zone && { zone }),
  });

  it("reports a card moved to the sideboard, which is still a shared card", () => {
    const result = compareDeckCards([ring("main")], [ring("sideboard")]);
    expect(result.moved).toMatchObject([
      { name: "Sol Ring", quantity: 1, from: "main", to: "sideboard" },
    ]);
    expect(result.shared).toHaveLength(1);
    expect(result.onlyLeft).toEqual([]);
    expect(result.quantityChanges).toEqual([]);
  });

  it("reads a row without a zone as one of the main deck", () => {
    expect(compareDeckCards([ring()], [ring("main")]).moved).toEqual([]);
  });

  it("adds up the rows of one zone, whatever their printing", () => {
    const result = compareDeckCards(
      [ring("main"), ring("main")],
      [ring("sideboard", 2)]
    );
    expect(result.moved).toMatchObject([{ quantity: 2 }]);
  });

  it("counts a copy added elsewhere as a quantity change, not a move", () => {
    const result = compareDeckCards(
      [ring("main")],
      [ring("main"), ring("sideboard")]
    );
    expect(result.moved).toEqual([]);
    expect(result.quantityChanges).toMatchObject([
      { leftQuantity: 1, rightQuantity: 2 },
    ]);
  });
});

describe("compareDeckProfiles", () => {
  it("explains curve, budget, and color identity differences", () => {
    const result = compareDeckProfiles(
      [
        {
          name: "Cheap blue spell",
          quantity: 2,
          cmc: 1,
          price: 1,
          colorIdentity: ["U"],
          category: "draw",
        },
        {
          name: "White spell",
          quantity: 1,
          cmc: 4,
          price: 3,
          colorIdentity: ["W"],
          category: "removal",
        },
      ],
      [
        {
          name: "Expensive blue spell",
          quantity: 1,
          cmc: 5,
          price: 10,
          colorIdentity: ["U"],
          category: "draw",
        },
        {
          name: "Green spell",
          quantity: 1,
          cmc: 3,
          price: 2,
          colorIdentity: ["G"],
          category: "ramp",
        },
      ]
    );

    expect(result).toEqual({
      leftAverageCmc: 2,
      rightAverageCmc: 4,
      leftPrice: { kind: "priced", subtotal: 5 },
      rightPrice: { kind: "priced", subtotal: 12 },
      onlyLeftColors: ["W"],
      onlyRightColors: ["G"],
      roleDifferences: [
        { role: "ramp", leftQuantity: 0, rightQuantity: 1 },
        { role: "draw", leftQuantity: 2, rightQuantity: 1 },
        { role: "removal", leftQuantity: 1, rightQuantity: 0 },
      ],
    });
  });

  it("omits strategic roles with identical quantities and non-role categories", () => {
    const result = compareDeckProfiles(
      [
        {
          name: "Mana rock",
          quantity: 2,
          cmc: 2,
          price: 1,
          colorIdentity: [],
          category: "ramp",
        },
        {
          name: "Creature",
          quantity: 3,
          cmc: 3,
          price: 1,
          colorIdentity: ["G"],
          category: "creature",
        },
      ],
      [
        {
          name: "Different mana rocks",
          quantity: 2,
          cmc: 2,
          price: 1,
          colorIdentity: [],
          category: "ramp",
        },
      ]
    );

    expect(result.roleDifferences).toEqual([]);
  });
});

describe("compareDeckProfiles prices the deck you play", () => {
  it("leaves the Sideboard and Considering cards out of each deck's price", () => {
    const result = compareDeckProfiles(
      [
        aDeckCard({ id: "sol-ring", name: "Sol Ring", price: 2 }),
        aDeckCard({
          id: "rest",
          name: "Rest in Peace",
          price: 7,
          zone: "sideboard",
        }),
      ],
      [
        aDeckCard({ id: "signet", name: "Arcane Signet", price: 1 }),
        aDeckCard({
          id: "cyclonic",
          name: "Cyclonic Rift",
          price: 30,
          zone: "maybeboard",
        }),
      ]
    );

    expect([result.leftPrice, result.rightPrice]).toEqual([
      { kind: "priced", subtotal: 2 },
      { kind: "priced", subtotal: 1 },
    ]);
  });

  it("counts the commander and the partner with the main deck", () => {
    const result = compareDeckProfiles(
      [
        {
          ...aDeckCard({ id: "tymna", name: "Tymna the Weaver", price: 4 }),
          isCommander: true,
        },
        {
          ...aDeckCard({
            id: "thrasios",
            name: "Thrasios, Triton Hero",
            price: 3,
          }),
          isCommander: true,
          isPartner: true,
        },
        aDeckCard({ id: "sol-ring", name: "Sol Ring", price: 2 }),
      ],
      [aDeckCard({ id: "signet", name: "Arcane Signet", price: 1 })]
    );

    expect(result.leftPrice).toEqual({ kind: "priced", subtotal: 9 });
  });

  it("leaves the companion out, as the builder's total does", () => {
    const result = compareDeckProfiles(
      [
        aDeckCard({
          id: "lurrus",
          name: "Lurrus of the Dream-Den",
          price: 5,
          category: "companion",
        }),
        aDeckCard({ id: "sol-ring", name: "Sol Ring", price: 2 }),
      ],
      [aDeckCard({ id: "signet", name: "Arcane Signet", price: 1 })]
    );

    expect(result.leftPrice).toEqual({ kind: "priced", subtotal: 2 });
  });

  it("counts a row sent without a zone as a main-deck row", () => {
    const result = compareDeckProfiles(
      [
        {
          name: "Sol Ring",
          quantity: 1,
          cmc: 1,
          price: 2,
          colorIdentity: [],
          category: "ramp",
        },
      ],
      [
        {
          name: "Arcane Signet",
          quantity: 2,
          cmc: 2,
          price: 1,
          colorIdentity: [],
          category: "ramp",
        },
      ]
    );

    expect([result.leftPrice, result.rightPrice]).toEqual([
      { kind: "priced", subtotal: 2 },
      { kind: "priced", subtotal: 2 },
    ]);
  });

  it("keeps the copies without a price apart from the known total", () => {
    const result = compareDeckProfiles(
      [
        aDeckCard({ id: "sol-ring", name: "Sol Ring", price: 2 }),
        aDeckCard({ id: "island", name: "Island", price: null, quantity: 10 }),
      ],
      [aDeckCard({ id: "signet", name: "Arcane Signet", price: 1 })]
    );

    expect(result.leftPrice).toEqual({
      kind: "partial",
      knownSubtotal: 2,
      unpricedCopies: 10,
    });
  });
});

describe("compareDeckProfiles reads the curve, colours and roles of the deck you play", () => {
  const playedCards = [
    aDeckCard({ id: "sol-ring", name: "Sol Ring", cmc: 1, category: "ramp" }),
    aDeckCard({
      id: "counterspell",
      name: "Counterspell",
      cmc: 2,
      colorIdentity: ["U"],
      category: "removal",
    }),
  ];

  it("shows the same average mana value when one deck also shortlists 30 seven-drops in Considering", () => {
    const considering = Array.from({ length: 30 }, (_, index) =>
      aDeckCard({
        id: `seven-drop-${index}`,
        name: `Seven-drop ${index}`,
        cmc: 7,
        zone: "maybeboard",
      })
    );

    const result = compareDeckProfiles(
      [...playedCards, ...considering],
      playedCards
    );

    expect([result.leftAverageCmc, result.rightAverageCmc]).toEqual([1.5, 1.5]);
  });

  it("adds no colour for a sideboard card of a colour the main deck lacks", () => {
    const result = compareDeckProfiles(
      [
        ...playedCards,
        aDeckCard({
          id: "rest",
          name: "Rest in Peace",
          cmc: 2,
          colorIdentity: ["W"],
          category: "removal",
          zone: "sideboard",
        }),
      ],
      playedCards
    );

    expect([result.onlyLeftColors, result.onlyRightColors]).toEqual([[], []]);
  });

  it("changes no role count for a ramp card in Considering", () => {
    const result = compareDeckProfiles(
      [
        ...playedCards,
        aDeckCard({
          id: "cultivate",
          name: "Cultivate",
          cmc: 3,
          colorIdentity: ["G"],
          category: "ramp",
          zone: "maybeboard",
        }),
      ],
      playedCards
    );

    expect(result.roleDifferences).toEqual([]);
  });

  it("leaves the companion out of the curve, colours and roles", () => {
    const result = compareDeckProfiles(
      [
        ...playedCards,
        aDeckCard({
          id: "lurrus",
          name: "Lurrus of the Dream-Den",
          cmc: 3,
          colorIdentity: ["W", "B"],
          category: "companion",
        }),
      ],
      playedCards
    );

    expect(result).toMatchObject({
      leftAverageCmc: 1.5,
      onlyLeftColors: [],
      roleDifferences: [],
    });
  });

  it("still counts the commander and the partner in the curve, colours and roles", () => {
    const result = compareDeckProfiles(
      [
        {
          ...aDeckCard({
            id: "tymna",
            name: "Tymna the Weaver",
            cmc: 3,
            colorIdentity: ["W", "B"],
            category: "draw",
          }),
          isCommander: true,
        },
        {
          ...aDeckCard({
            id: "thrasios",
            name: "Thrasios, Triton Hero",
            cmc: 2,
            colorIdentity: ["G", "U"],
            category: "draw",
          }),
          isCommander: true,
          isPartner: true,
        },
        ...playedCards,
      ],
      playedCards
    );

    expect(result).toMatchObject({
      leftAverageCmc: 2,
      onlyLeftColors: ["W", "B", "G"],
      roleDifferences: [{ role: "draw", leftQuantity: 2, rightQuantity: 0 }],
    });
  });

  it("leaves a sideboard card out of the curve, colours and roles (was pinned reading every zone until I-31)", () => {
    const result = compareDeckProfiles(
      [
        aDeckCard({
          id: "sol-ring",
          name: "Sol Ring",
          cmc: 1,
          category: "ramp",
        }),
        aDeckCard({
          id: "rest",
          name: "Rest in Peace",
          cmc: 3,
          colorIdentity: ["W"],
          category: "removal",
          zone: "sideboard",
        }),
      ],
      [
        aDeckCard({
          id: "signet",
          name: "Arcane Signet",
          cmc: 2,
          category: "ramp",
        }),
      ]
    );

    expect(result.leftAverageCmc).toBe(1);
    expect(result.onlyLeftColors).toEqual([]);
    expect(result.roleDifferences).toEqual([]);
  });
});
