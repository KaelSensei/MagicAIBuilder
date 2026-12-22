/**
 * What the product proposes to finish a deck from owned cards (I-76 slice 5, requirements 5.1, 5.2,
 * 6.1 to 6.3 and 6.6). Pure, with the real roles, targets and legality.
 */
import { describe, expect, it } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  COMPLETION_RULE_VERSION,
  proposeCompletion,
  type CompletionCandidate,
} from "./propose-completion";
import { averageManaValue } from "./average-mana-value";
import { WOODLAND_ACOLYTE } from "./fixtures/two-part-cards";
import { landCountTarget } from "./mana-base-tables";
import { makeDeckCard } from "./store-card-faces";
import type { Deck } from "./types";

const RAMP = "{T}: Add {C}.";
const DRAW = "Draw three cards.";
const REMOVAL = "Destroy target creature.";
const WIPE = "Destroy all creatures.";
const PROTECTION = "Permanents you control gain hexproof until end of turn.";

const commander = aDeckCard({ id: "commander", name: "Commander" });

const aGreenWhiteCommander = aDeckCard({
  id: "commander",
  name: "Commander",
  colorIdentity: ["G", "W"],
});

/** A legal, colourless, owned instant with this text. */
function owned(
  name: string,
  oracle_text: string,
  overrides: Partial<ScryfallCard> = {}
): CompletionCandidate {
  return {
    card: aScryfallCard({
      id: name,
      name,
      oracle_text,
      type_line: "Instant",
      cmc: 3,
      legalities: { commander: "legal" },
      ...overrides,
    }),
    availability: "ownedMayBeInAnotherDeck",
  };
}

const many = (count: number, name: string, text: string) =>
  Array.from({ length: count }, (_, index) =>
    owned(`${name} ${String(index).padStart(2, "0")}`, text)
  );

/** A deck of `lands` basics and `fillers` cards that do no job. */
function deckOf(
  lands: number,
  fillers: number,
  overrides: Partial<Deck> = {}
): Deck {
  return aDeck({
    commander,
    cards: [
      aDeckCard({
        id: "plains",
        name: "Plains",
        typeLine: "Basic Land — Plains",
        oracleText: "",
        category: "land",
        quantity: lands,
      }),
      aDeckCard({
        id: "filler",
        name: "Filler",
        typeLine: "Creature",
        oracleText: "",
        cmc: 3,
        quantity: fillers,
      }),
    ],
    ...overrides,
  });
}

const namesOf = (proposal: ReturnType<typeof proposeCompletion>) =>
  proposal.lines.map(({ card }) => card.name);

describe("the slots a proposal fills", () => {
  it("has nothing to fill in a full deck", () => {
    expect(
      proposeCompletion({
        deck: deckOf(36, 63),
        bracket: 2,
        pool: many(5, "Ramp", RAMP),
      })
    ).toMatchObject({ openSlots: 0, landSlots: 0, lines: [] });
  });

  it("keeps the slots the lands need, before any job", () => {
    const proposal = proposeCompletion({
      deck: deckOf(30, 60),
      bracket: 2,
      pool: many(20, "Ramp", RAMP),
    });

    // 100 - 1 commander - 90: nine open, six of them for lands (36 at Bracket 2).
    expect(proposal).toMatchObject({ openSlots: 9, landSlots: 6 });
    expect(proposal.lines).toHaveLength(3);
  });

  it("gives Karsten's land count for the deck with the proposed cards (6.2)", () => {
    const deck = deckOf(30, 60);
    const proposal = proposeCompletion({
      deck,
      bracket: 2,
      // One-mana rocks: they lower the average and count as cheap ramp in Karsten's formula.
      pool: ["Rock A", "Rock B", "Rock C"].map((name) =>
        owned(name, RAMP, { type_line: "Artifact", cmc: 1 })
      ),
    });
    const projectedRows = [
      ...deck.cards,
      ...proposal.lines.map(({ card }) => makeDeckCard(card)),
    ];

    expect(proposal.lines).toHaveLength(3);
    expect(proposal.landFormula).toEqual(
      landCountTarget({
        averageManaValue: averageManaValue(projectedRows),
        cheapRampAndDraw: 3,
      })
    );
    expect(proposal.landFormula).not.toEqual(
      landCountTarget({
        averageManaValue: averageManaValue(deck.cards),
        cheapRampAndDraw: 0,
      })
    );
  });

  it("fills the land slots with basics split for the deck with the proposed cards (6.2)", () => {
    const azorius = {
      commander: aDeckCard({
        id: "commander",
        name: "Commander",
        manaCost: "{3}{W}",
        colorIdentity: ["W", "U"],
      }),
    };
    const started = deckOf(30, 59, azorius);
    const deck = {
      ...started,
      cards: [
        ...started.cards,
        aDeckCard({ id: "w", name: "White Spell", manaCost: "{2}{W}" }),
      ],
    };
    const split = (pool: readonly CompletionCandidate[]) =>
      proposeCompletion({ deck, bracket: 2, pool }).basicLands;

    // Alone, the deck asks for no blue source; the proposed card does, and there is none yet.
    expect(split([]).basics.map(({ count }) => count)).toEqual([6, 0]);
    expect(
      split([
        owned("Blue Draw", DRAW, {
          mana_cost: "{1}{U}{U}",
          color_identity: ["U"],
        }),
      ]).basics
    ).toMatchObject([
      { name: "Plains", count: 0 },
      { name: "Island", count: 6, target: 28, sources: 0 },
    ]);
  });

  it("stops at each job's minimum and leaves the rest to the player", () => {
    const proposal = proposeCompletion({
      deck: deckOf(36, 30),
      bracket: 2,
      pool: many(20, "Ramp", RAMP),
    });

    expect(proposal.lines).toHaveLength(9);
    expect(proposal.slotsLeft).toBe(33 - 9);
  });

  it("fills the largest relative shortfall first, and counts each pick", () => {
    const proposal = proposeCompletion({
      // Two open slots; every job is empty, so all shortfalls are equal: the guide's order decides.
      deck: deckOf(36, 61),
      bracket: 2,
      pool: [owned("Draw", DRAW), owned("Ramp A", RAMP), owned("Ramp B", RAMP)],
    });

    expect(namesOf(proposal)).toEqual(["Ramp A", "Draw"]);
  });

  it("says which jobs stay short, and whether the cards or the slots ran out", () => {
    const noCards = proposeCompletion({
      deck: deckOf(36, 30),
      bracket: 2,
      pool: [],
    });
    const noSlots = proposeCompletion({
      deck: deckOf(36, 62),
      bracket: 2,
      pool: many(20, "Ramp", RAMP),
    });

    expect(noCards.shortfalls).toContainEqual({
      role: "ramp",
      missing: 9,
      because: "noCandidate",
    });
    expect(noSlots.shortfalls).toContainEqual({
      role: "ramp",
      missing: 8,
      because: "noSlot",
    });
  });
});

describe("the role meter (7.1)", () => {
  it("gives each job's count before and after the proposal, against its range, in the guide's order", () => {
    const proposal = proposeCompletion({
      deck: deckOf(36, 61),
      bracket: 2,
      pool: [owned("Draw", DRAW), owned("Ramp A", RAMP), owned("Ramp B", RAMP)],
    });

    expect(proposal.meter.map(({ role }) => role)).toEqual([
      "ramp",
      "cardDraw",
      "targetedInteraction",
      "massInteraction",
      "protection",
    ]);
    expect(proposal.meter.slice(0, 2)).toEqual([
      { role: "ramp", before: 0, after: 1, min: 9, max: 13 },
      { role: "cardDraw", before: 0, after: 1, min: 10, max: 12 },
    ]);
  });

  it("counts the creature of an adventurer it adds, as it will once the deck is saved", () => {
    const proposal = proposeCompletion({
      deck: deckOf(38, 60, { commander: aGreenWhiteCommander }),
      bracket: 2,
      pool: [
        {
          card: { ...WOODLAND_ACOLYTE, legalities: { commander: "legal" } },
          availability: "ownedMayBeInAnotherDeck",
        },
      ],
    });

    expect(namesOf(proposal)).toEqual([WOODLAND_ACOLYTE.name]);
    expect(
      proposal.meter.find(({ role }) => role === "cardDraw")
    ).toMatchObject({ before: 0, after: 1 });
  });

  it("shows no move for a full deck", () => {
    const proposal = proposeCompletion({
      deck: deckOf(36, 63),
      bracket: 2,
      pool: many(5, "Ramp", RAMP),
    });

    expect(proposal.meter.every(({ before, after }) => before === after)).toBe(
      true
    );
  });
});

describe("the card a slot gets", () => {
  /** One open slot, in a deck whose lands are complete. */
  const first = (
    pool: readonly CompletionCandidate[],
    overrides: Partial<Deck> = {}
  ) => proposeCompletion({ deck: deckOf(36, 62, overrides), bracket: 2, pool });

  it("comes from the player's own shortlist first", () => {
    const shortlisted = {
      ...owned("Zed", RAMP),
      availability: "considering",
    } as const;

    expect(
      namesOf(first([owned("Abe", `${RAMP}\n${DRAW}`), shortlisted]))
    ).toEqual(["Zed"]);
  });

  it("then is the one that does the most missing jobs", () => {
    expect(
      namesOf(first([owned("Abe", RAMP), owned("Zed", `${RAMP}\n${DRAW}`)]))
    ).toEqual(["Zed"]);
  });

  it.each([
    ["a deck over the bracket's range gets the cheaper card", 4, "Zed"],
    ["a deck under it gets the dearer one", 2, "Abe"],
  ])("then suits the curve: %s", (_case, fillerCost, expected) => {
    const deck = deckOf(36, 62);
    const cards = deck.cards.map((row) =>
      row.id === "filler" ? { ...row, cmc: fillerCost } : row
    );
    const pool = [owned("Abe", RAMP, { cmc: 9 }), owned("Zed", RAMP)];

    expect(namesOf(first(pool, { cards }))).toEqual([expected]);
  });

  describe("then raises no colour's source target (step 5)", () => {
    /** A black deck whose most demanding black spell is its {1}{B}{B} commander. */
    const black = {
      commander: aDeckCard({
        id: "commander",
        name: "Commander",
        manaCost: "{1}{B}{B}",
        colorIdentity: ["B"],
      }),
    };
    const blackOwned = (name: string, mana_cost: string, cmc = 3) =>
      owned(name, RAMP, { mana_cost, cmc, color_identity: ["B"] });

    it("prefers the card whose pips the deck already asks for", () => {
      const pool = [
        blackOwned("Abe", "{B}{B}{B}"),
        blackOwned("Zed", "{2}{B}"),
      ];

      expect(namesOf(first(pool, black))).toEqual(["Zed"]);
      expect(namesOf(first(pool.toReversed(), black))).toEqual(["Zed"]);
    });

    it("does not count a card that asks exactly the deck's target as a raise", () => {
      const pool = [
        blackOwned("Abe", "{B}{B}{B}"),
        blackOwned("Zed", "{1}{B}{B}"),
      ];

      expect(namesOf(first(pool, black))).toEqual(["Zed"]);
    });

    it("falls through to the name when both cards raise a target", () => {
      const pool = [
        blackOwned("Zed", "{B}{B}{B}"),
        blackOwned("Abe", "{B}{B}{B}{B}"),
      ];

      expect(namesOf(first(pool, black))).toEqual(["Abe"]);
    });

    it("reads each half of a split card as its own spell, as the Mana base check does", () => {
      // Read whole, "{B} // {B}" would be {B}{B}, 30 sources against the deck's 28; each half
      // alone is {B}, 19 sources (Karsten's 99-card column, `mana-base-tables.ts`).
      const pool = [
        blackOwned("Zed", "{1}{B}{B}"),
        blackOwned("Abe", "{B} // {B}"),
      ];

      expect(namesOf(first(pool, black))).toEqual(["Abe"]);
    });

    it("counts a colour the deck asked for nothing of as a raise", () => {
      const pool = [
        owned("Abe", RAMP, { mana_cost: "{2}{W}", color_identity: ["W"] }),
        owned("Zed", RAMP, { mana_cost: "{3}" }),
      ];
      const wb = {
        commander: aDeckCard({
          id: "commander",
          name: "Commander",
          manaCost: "{1}{B}{B}",
          colorIdentity: ["W", "B"],
        }),
      };

      expect(namesOf(first(pool, wb))).toEqual(["Zed"]);
    });

    it("never overrides the curve", () => {
      const deck = deckOf(36, 62, black);
      const cards = deck.cards.map((row) =>
        row.id === "filler" ? { ...row, cmc: 4 } : row
      );
      const pool = [
        blackOwned("Abe", "{B}{B}{B}"),
        blackOwned("Zed", "{7}{B}", 8),
      ];

      expect(namesOf(first(pool, { ...black, cards }))).toEqual(["Abe"]);
    });
  });

  it("records the picking rule as version 5 (5.4)", () => {
    expect(COMPLETION_RULE_VERSION).toBe(5);
  });

  it("then is the first by name, whatever order the pool has", () => {
    const pool = [owned("Zed", RAMP), owned("Abe", RAMP)];

    expect(namesOf(first(pool))).toEqual(["Abe"]);
    expect(namesOf(first(pool.toReversed()))).toEqual(["Abe"]);
  });

  it("is never a card a rule refuses, nor a land", () => {
    expect(
      namesOf(
        first([
          owned("Abe", RAMP, { legalities: { commander: "banned" } }),
          owned("Bea", RAMP, { color_identity: ["R"] }),
          owned("Cal", RAMP, { game_changer: true }),
          owned("Dee", RAMP, { type_line: "Land" }),
          owned("Zed", RAMP),
        ])
      )
    ).toEqual(["Zed"]);
  });

  it.each([
    [
      "no colour of the deck",
      "Black spells you cast cost {1} less to cast.",
      [],
    ],
    [
      "a colour of the deck",
      "Blue spells you cast cost {1} less to cast.",
      ["Medallion"],
    ],
    [
      "one colour of the deck among two",
      "Blue spells and red spells you cast cost {1} less to cast.",
      ["Medallion"],
    ],
    [
      "every colour",
      "Artifact spells you cast cost {1} less to cast.",
      ["Medallion"],
    ],
  ])("takes a cost reducer for %s: %s", (_case, text, expected) => {
    const deck = deckOf(36, 0, {
      commander: aDeckCard({ id: "commander", colorIdentity: ["U"] }),
    });

    expect(
      namesOf(
        proposeCompletion({
          deck,
          bracket: 2,
          pool: [owned("Medallion", text, { type_line: "Artifact" })],
        })
      )
    ).toEqual(expected);
  });

  it("skips a reversible printing, whose type Scryfall gives on its faces only", () => {
    const { type_line: _, ...faceless } = owned("Abe", RAMP).card;
    const reversible = {
      ...faceless,
      oracle_text: undefined,
      card_faces: [
        {
          name: "Abe",
          mana_cost: "",
          type_line: "Artifact",
          oracle_text: RAMP,
        },
        {
          name: "Abe",
          mana_cost: "",
          type_line: "Artifact",
          oracle_text: RAMP,
        },
      ],
    } as unknown as ScryfallCard;

    expect(
      namesOf(
        first([
          { card: reversible, availability: "ownedMayBeInAnotherDeck" },
          owned("Zed", RAMP),
        ])
      )
    ).toEqual(["Zed"]);
  });

  it("respects the Game Changer limit across the whole proposal", () => {
    const pool = many(5, "Ramp", RAMP).map(({ card, availability }) => ({
      card: { ...card, game_changer: true },
      availability,
    }));

    expect(
      proposeCompletion({ deck: deckOf(35, 30), bracket: 3, pool }).lines
    ).toHaveLength(3);
  });
});

describe("the reason of a line", () => {
  it("gives each job with the text that does it and the count it moves", () => {
    const [line] = proposeCompletion({
      deck: deckOf(36, 62),
      bracket: 2,
      pool: [owned("Stone", `${RAMP}\n${DRAW}`)],
    }).lines;

    expect(line?.fills).toEqual([
      { role: "ramp", line: RAMP, from: 0, min: 9, max: 13 },
      { role: "cardDraw", line: DRAW, from: 0, min: 10, max: 12 },
    ]);
  });
});

it("fills every job of a half-built deck from a large enough collection", () => {
  const proposal = proposeCompletion({
    deck: deckOf(36, 20),
    bracket: 2,
    pool: [
      ...many(30, "Ramp", RAMP),
      ...many(30, "Draw", DRAW),
      ...many(30, "Removal", REMOVAL),
      ...many(30, "Wipe", WIPE),
      ...many(30, "Protection", PROTECTION),
    ],
  });

  expect(proposal.shortfalls).toEqual([]);
  expect(proposal.lines).toHaveLength(9 + 10 + 8 + 2 + 1);
});

describe("the alternatives of a slot (7.1)", () => {
  /** One open slot, in a deck whose lands are complete. */
  const oneSlot = (
    pool: readonly CompletionCandidate[],
    overrides: Partial<Deck> = {}
  ) => proposeCompletion({ deck: deckOf(36, 62, overrides), bracket: 2, pool });
  const alternativesOf = (proposal: ReturnType<typeof proposeCompletion>) =>
    proposal.lines.map(({ alternatives }) =>
      alternatives.map(({ card }) => card.name)
    );

  it("are the next four cards for its job, in the order of the pick", () => {
    const pool = [
      ...many(6, "Ramp", RAMP),
      { ...owned("Zed", RAMP), availability: "considering" } as const,
      owned("Draw", DRAW),
    ];

    const proposal = oneSlot(pool);

    expect(namesOf(proposal)).toEqual(["Zed"]);
    expect(alternativesOf(proposal)).toEqual([
      ["Ramp 00", "Ramp 01", "Ramp 02", "Ramp 03"],
    ]);
  });

  it("name the slot's job, and every job each card does", () => {
    const [line] = oneSlot([
      owned("Abe", `${RAMP}\n${DRAW}\n${WIPE}`),
      owned("Zed", `${RAMP}\n${DRAW}`),
    ]).lines;

    expect(line?.job).toBe("ramp");
    expect(line?.alternatives).toMatchObject([
      {
        availability: "ownedMayBeInAnotherDeck",
        jobs: [
          { role: "ramp", line: RAMP },
          { role: "cardDraw", line: DRAW },
        ],
      },
    ]);
  });

  it("are never a card another slot proposes", () => {
    const proposal = proposeCompletion({
      deck: deckOf(36, 60),
      bracket: 2,
      pool: [
        ...many(3, "Ramp", RAMP),
        owned("Draw", DRAW),
        owned("Wipe", WIPE),
      ],
    });

    expect(namesOf(proposal)).toEqual(["Ramp 00", "Draw", "Wipe"]);
    expect(alternativesOf(proposal)).toEqual([["Ramp 01", "Ramp 02"], [], []]);
  });

  it("are never a card a rule refuses, nor a combo piece held back", () => {
    const proposal = proposeCompletion({
      deck: deckOf(36, 62),
      bracket: 2,
      heldBack: [{ name: "Combo", with: "Filler" }],
      pool: [
        owned("Abe", RAMP),
        owned("Banned", RAMP, { legalities: { commander: "banned" } }),
        owned("Changer", RAMP, { game_changer: true }),
        owned("Combo", RAMP),
        owned("Red", RAMP, { color_identity: ["R"] }),
        owned("Zed", RAMP),
      ],
    });

    expect(alternativesOf(proposal)).toEqual([["Zed"]]);
  });

  it("may be a Game Changer only where the other slots leave room for it", () => {
    const changer = (name: string, text: string) =>
      owned(name, text, { game_changer: true });
    const proposal = proposeCompletion({
      deck: deckOf(35, 60),
      bracket: 3,
      pool: [
        changer("Ramp A", RAMP),
        changer("Ramp B", RAMP),
        changer("Draw A", DRAW),
        changer("Draw B", DRAW),
        changer("Removal A", REMOVAL),
        changer("Removal B", REMOVAL),
        owned("Wipe A", WIPE),
        changer("Wipe B", WIPE),
      ],
    });

    // Three Game Changers fill Bracket 3's limit: only their own slots may take another one.
    expect(namesOf(proposal)).toEqual([
      "Ramp A",
      "Draw A",
      "Removal A",
      "Wipe A",
    ]);
    expect(alternativesOf(proposal)).toEqual([
      ["Ramp B"],
      ["Draw B"],
      ["Removal B"],
      [],
    ]);
  });
});
