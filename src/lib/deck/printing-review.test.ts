/**
 * Reviewing a printing rule on a deck (I-57 requirements 4.1 and 4.2): which rows would change, which
 * start checked, what is left as it is, and the deck's total on both sides. Solitary: pure policies.
 */
import { describe, expect, it } from "vitest";
import type { StoredDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { PRINTING_SOURCES } from "@/lib/printing/printing-source";
import type { PrintingResolution } from "@/lib/printing/resolve-printings";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { answerOfReview, reviewPrintings } from "./printing-review";
import {
  deckTotals,
  startsChecked,
  type PrintingReview,
} from "./printing-review-answer";

const aRow = (
  name: string,
  overrides: Partial<StoredDeckCard> = {}
): StoredDeckCard => ({
  ...newDeckCard(name),
  id: name,
  deckId: "deck-1",
  notes: null,
  scryfallId: `${name} old`,
  ...overrides,
});

const byRule = (
  name: string,
  facts: Partial<ScryfallCard> = {}
): readonly [string, PrintingResolution] => [
  name,
  {
    kind: "chosen",
    source: "rule",
    printing: aScryfallCard({ id: `${name} new`, name, ...facts }),
  },
];

/** The rows that would change, as `"<row> → <printing>"`, and those left with why. */
const reviewed = (
  cards: readonly StoredDeckCard[],
  decisions: readonly (readonly [string, PrintingResolution])[]
) => {
  const { changes, undecided, followingCount } = reviewPrintings(
    cards,
    new Map(decisions)
  );
  return {
    changes: changes.map(
      ({ row, decision }) => `${row.id} → ${decision.printing.id}`
    ),
    undecided: undecided.map(({ name, why }) => `${name}: ${why}`),
    followingCount,
  };
};

describe("the rows a rule would change", () => {
  it("come in the order of the deck: command zone, main, sideboard, considering", () => {
    const names = ["Later", "Side", "Spell", "Boss"];

    expect(
      reviewed(
        [
          aRow("Later", { zone: "maybeboard" }),
          aRow("Side", { zone: "sideboard" }),
          aRow("Spell"),
          aRow("Boss", { isCommander: true, category: "commander" }),
        ],
        names.map((name) => byRule(name))
      ).changes
    ).toEqual([
      "Boss → Boss new",
      "Spell → Spell new",
      "Side → Side new",
      "Later → Later new",
    ]);
  });

  it("leave out a row the rule already agrees with, which is counted", () => {
    expect(
      reviewed(
        [aRow("Opt", { scryfallId: "Opt new" }), aRow("Bolt")],
        [byRule("Opt"), byRule("Bolt")]
      )
    ).toEqual({
      changes: ["Bolt → Bolt new"],
      undecided: [],
      followingCount: 1,
    });
  });

  it("leave a card alone when the rule could not decide, and say why", () => {
    expect(
      reviewed(
        [aRow("Digital"), aRow("Silent"), aRow("Past The Limit")],
        [
          ["Digital", { kind: "none" }],
          ["Silent", { kind: "unavailable" }],
        ]
      )
    ).toEqual({
      changes: [],
      undecided: [
        "Digital: none",
        "Silent: unavailable",
        "Past The Limit: overLimit",
      ],
      followingCount: 0,
    });
  });

  it("never bring two rows of one zone to the same printing", () => {
    const islands = [
      aRow("Island", { id: "picked", printingSource: "explicit" }),
      aRow("Island", { id: "first", scryfallId: "other" }),
      aRow("Island", { id: "side", zone: "sideboard" }),
    ];

    expect(reviewed(islands, [byRule("Island")])).toEqual({
      changes: ["first → Island new", "side → Island new"],
      undecided: ["Island: twin"],
      followingCount: 0,
    });
    expect(
      reviewed(
        [...islands, aRow("Island", { id: "held", scryfallId: "Island new" })],
        [byRule("Island")]
      )
    ).toMatchObject({
      changes: ["side → Island new"],
      undecided: ["Island: twin", "Island: twin"],
      followingCount: 1,
    });
  });
});

describe("the lines on screen", () => {
  it("start unchecked for the player's own picks, pins and copies, and checked for the rest", () => {
    expect(PRINTING_SOURCES.filter(startsChecked)).toEqual([
      "source",
      "rule",
      "fallback",
      "legacy",
    ]);
  });

  it("describe both printings, and the current one without a set when Scryfall is silent", () => {
    const review = reviewPrintings(
      [aRow("Opt", { price: 0.5, quantity: 2, imageUri: "old.jpg" })],
      new Map([
        [
          "Opt",
          {
            kind: "chosen",
            source: "fallback",
            brokenExclusions: ["promo"],
            printing: aScryfallCard({
              id: "new",
              name: "Opt",
              set: "sld",
              set_name: "Secret Lair Drop",
              collector_number: "12",
              border_color: "borderless",
              prices: { usd: null },
            }),
          },
        ],
      ])
    );
    const old = aScryfallCard({
      id: "Opt old",
      set: "xln",
      set_name: "Ixalan",
      collector_number: "65",
    });

    const [line] = answerOfReview(review, new Map([[old.id, old]])).lines;
    expect(line).toMatchObject({
      cardId: "Opt",
      name: "Opt",
      quantity: 2,
      isPlayed: true,
      current: {
        source: "legacy",
        priceUsd: 0.5,
        imageUri: "old.jpg",
        details: { setCode: "xln", setName: "Ixalan", collectorNumber: "65" },
      },
      proposed: {
        scryfallId: "new",
        source: "fallback",
        priceUsd: null,
        brokenExclusions: ["promo"],
        details: { setCode: "sld", collectorNumber: "12" },
      },
    });
    expect(line?.proposed.details?.treatments).toContain("borderless");
    expect(
      answerOfReview(review, new Map()).lines[0]?.current.details
    ).toBeNull();
  });
});

describe("the deck's total", () => {
  const priced = (usd: string | null) => ({ prices: { usd } });
  const totalsOf = (
    cards: readonly StoredDeckCard[],
    decisions: readonly (readonly [string, PrintingResolution])[],
    isChecked: (cardId: string) => boolean = () => true
  ) => {
    const review = answerOfReview(
      reviewPrintings(cards, new Map(decisions)),
      new Map()
    );
    const answer: PrintingReview = { deckVersion: 7, ...review };
    return deckTotals(
      answer,
      new Set(
        answer.lines.map(({ cardId }) => cardId).filter((id) => isChecked(id))
      )
    );
  };

  it("counts every copy of the played cards, and only the checked lines after", () => {
    const cards = [
      aRow("Boss", { isCommander: true, price: 10 }),
      aRow("Opt", { quantity: 2, price: 1 }),
      aRow("Bolt", { price: 3 }),
      aRow("Kept", { price: 0.1 }),
      aRow("Side", { zone: "sideboard", price: 100 }),
    ];
    const decisions = [
      byRule("Opt", priced("0.25")),
      byRule("Bolt", priced("5")),
      byRule("Side", priced("1")),
    ];

    expect(totalsOf(cards, decisions, (id) => id !== "Bolt")).toEqual({
      before: { usd: 15.1, unpriced: [] },
      after: { usd: 13.6, unpriced: [] },
    });
  });

  it("names the cards without a price instead of counting them as nothing", () => {
    const cards = [
      aRow("Opt", { price: 1 }),
      aRow("Bolt", { price: null }),
      aRow("Unpriced", { price: null }),
    ];

    expect(
      totalsOf(cards, [
        byRule("Opt", priced(null)),
        byRule("Bolt", priced("2")),
      ])
    ).toEqual({
      before: { usd: 1, unpriced: ["Bolt", "Unpriced"] },
      after: { usd: 2, unpriced: ["Opt", "Unpriced"] },
    });
  });

  it("is unknown, never zero, when no card has a price", () => {
    expect(
      totalsOf([aRow("Opt", { price: null })], [byRule("Opt", priced(null))])
    ).toEqual({
      before: { usd: null, unpriced: ["Opt"] },
      after: { usd: null, unpriced: ["Opt"] },
    });
  });
});
