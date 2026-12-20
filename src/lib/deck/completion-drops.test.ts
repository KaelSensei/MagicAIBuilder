/**
 * The owned cards a bracket rule, a combo or the companion kept out of a proposal (I-76
 * requirement 4.6). Pure, with the real roles, targets, ranking and legality.
 */
import { describe, expect, it } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { proposeWithoutCombos } from "./completion-combo-guard";
import {
  proposeCompletion,
  type CompletionCandidate,
  type CompletionInput,
} from "./propose-completion";
import type { Deck } from "./types";

const RAMP = "{T}: Add {C}.";
const DRAW = "Draw three cards.";
const EXTRA_TURN = "Take an extra turn after this one.";

/** A legal, colourless, owned artifact that makes mana, unless the test says otherwise. */
function owned(
  name: string,
  overrides: Partial<ScryfallCard> = {},
  availability: CompletionCandidate["availability"] = "ownedMayBeInAnotherDeck"
): CompletionCandidate {
  return {
    card: aScryfallCard({
      id: name,
      name,
      oracle_text: RAMP,
      type_line: "Artifact",
      cmc: 3,
      legalities: { commander: "legal" },
      ...overrides,
    }),
    availability,
  };
}

const gameChanger = (name: string) => owned(name, { game_changer: true });

/** Game Changers the player already put in the deck. */
const heldGameChangers = (...names: readonly string[]) =>
  names.map((name) =>
    aDeckCard({ id: name, name, typeLine: "Artifact", isGameChanger: true })
  );

/** A deck with its lands and no job done: 63 open slots, less the cards passed. */
function deckWith(
  cards: Deck["cards"] = [],
  overrides: Partial<Deck> = {}
): Deck {
  return aDeck({
    commander: aDeckCard({ id: "commander", name: "Commander" }),
    cards: [
      aDeckCard({
        id: "land",
        name: "Wastes",
        typeLine: "Basic Land",
        oracleText: "",
        quantity: 36,
      }),
      ...cards,
    ],
    ...overrides,
  });
}

const dropsOf = (input: Partial<CompletionInput>) =>
  proposeCompletion({ deck: deckWith(), bracket: 2, pool: [], ...input }).drops;

const shownBy = (input: Partial<CompletionInput>) =>
  dropsOf(input).shown.map(({ name }) => name);

describe("the cards a rule kept out (4.6)", () => {
  it.each<[string, Partial<CompletionInput>, object]>([
    [
      "a Game Changer at Bracket 2",
      { pool: [gameChanger("Rift")] },
      { name: "Rift", reason: { rule: "gameChangerLimit", limit: 0 } },
    ],
    [
      "a fourth Game Changer at Bracket 3",
      {
        bracket: 3,
        deck: deckWith(heldGameChangers("One", "Two", "Three")),
        pool: [gameChanger("Rift")],
      },
      { name: "Rift", reason: { rule: "gameChangerLimit", limit: 3 } },
    ],
    [
      "Permanent Fast Mana at Bracket 3",
      { bracket: 3, pool: [gameChanger("Mana Vault")] },
      {
        name: "Mana Vault",
        reason: { rule: "permanentFastManaLimit", limit: 0 },
      },
    ],
    [
      "a fourth Permanent Fast Mana at Bracket 4",
      {
        bracket: 4,
        deck: deckWith(
          heldGameChangers("Chrome Mox", "Grim Monolith", "Mox Diamond")
        ),
        pool: [gameChanger("Mana Vault")],
      },
      {
        name: "Mana Vault",
        reason: { rule: "permanentFastManaLimit", limit: 3 },
      },
    ],
    [
      "a card that gives an extra turn at Bracket 3",
      {
        bracket: 3,
        pool: [owned("Warp", { oracle_text: `${DRAW}\n${EXTRA_TURN}` })],
      },
      { name: "Warp", reason: { rule: "extraTurns" } },
    ],
    [
      "mass land denial at Bracket 4",
      {
        bracket: 4,
        pool: [owned("Geddon", { oracle_text: `${DRAW}\nDestroy all lands.` })],
      },
      { name: "Geddon", reason: { rule: "massLandDenial" } },
    ],
    [
      // Gyruda asks for even mana values only (CR 702.139a).
      "a card that breaks the companion's condition",
      {
        deck: deckWith([], {
          companion: aDeckCard({ id: "g", name: "Gyruda, Doom of Depths" }),
        }),
        pool: [owned("Odd", { cmc: 3 })],
      },
      { name: "Odd", reason: { rule: "companion" } },
    ],
    [
      "the first rule of the spec for a card that breaks two",
      {
        pool: [
          owned("Both", {
            game_changer: true,
            oracle_text: `${DRAW}\n${EXTRA_TURN}`,
          }),
        ],
      },
      { name: "Both", reason: { rule: "gameChangerLimit", limit: 0 } },
    ],
  ])("names %s, with the rule", (_case, input, drop) => {
    expect(dropsOf(input)).toEqual({
      shown: [{ scryfallId: expect.any(String), ...drop }],
      total: 1,
    });
  });

  it("names a combo piece at Bracket 2 with the other piece", async () => {
    const { proposal } = await proposeWithoutCombos(
      {
        deck: deckWith([aDeckCard({ id: "oracle", name: "Oracle" })]),
        bracket: 2,
        pool: [owned("Pact"), owned("Stone")],
      },
      ({ main }) =>
        Promise.resolve(
          main.includes("Pact")
            ? [{ cards: ["Oracle", "Pact"], isInfinite: true }]
            : []
        )
    );

    expect(proposal.lines.map(({ card }) => card.name)).toEqual(["Stone"]);
    expect(proposal.drops.shown).toEqual([
      {
        scryfallId: "Pact",
        name: "Pact",
        reason: { rule: "twoCardCombo", with: "Oracle" },
      },
    ]);
  });

  it("counts the cards it proposed itself towards the limit", () => {
    const pool = ["A", "B", "C", "D"].map(gameChanger);

    const { lines, drops } = proposeCompletion({
      deck: deckWith(),
      bracket: 3,
      pool,
    });

    expect(lines.map(({ card }) => card.name)).toEqual(["A", "B", "C"]);
    expect(drops.shown).toEqual([
      {
        scryfallId: "D",
        name: "D",
        reason: { rule: "gameChangerLimit", limit: 3 },
      },
    ]);
  });

  it("keeps out a dear permanent beside Lurrus, and proposes a dear sorcery", () => {
    const { lines, drops } = proposeCompletion({
      deck: deckWith([], {
        companion: aDeckCard({ id: "l", name: "Lurrus of the Dream-Den" }),
      }),
      bracket: 2,
      pool: [
        owned("Dear Rock", { cmc: 4 }),
        owned("Dear Sorcery", {
          cmc: 5,
          oracle_text: DRAW,
          type_line: "Sorcery",
        }),
      ],
    });

    expect(lines.map(({ card }) => card.name)).toEqual(["Dear Sorcery"]);
    expect(drops.shown.map(({ name }) => name)).toEqual(["Dear Rock"]);
  });

  it.each<[string, CompletionCandidate]>([
    [
      "outside the commander's colours",
      owned("Red", { color_identity: ["R"] }),
    ],
    ["banned", owned("Banned", { legalities: { commander: "banned" } })],
    ["already in the deck", owned("Held")],
    ["allowed", owned("Fine")],
  ])("leaves out a card that is %s", (_case, candidate) => {
    const deck = deckWith([aDeckCard({ id: "held", name: "Held" })]);

    expect(dropsOf({ deck, pool: [candidate] })).toEqual({
      shown: [],
      total: 0,
    });
  });

  it("leaves out a refused card that ranks below the one proposed", () => {
    const filler = aDeckCard({
      id: "filler",
      name: "Filler",
      typeLine: "Creature",
      oracleText: "",
      quantity: 62,
    });

    const { lines, drops } = proposeCompletion({
      deck: deckWith([filler]),
      bracket: 2,
      pool: [owned("Abe"), gameChanger("Zed")],
    });

    expect(lines.map(({ card }) => card.name)).toEqual(["Abe"]);
    expect(drops.shown).toEqual([]);
  });

  it("shows five of seven and counts them all, ranked as the proposed cards are (5.2)", () => {
    const pool = ["G", "F", "E", "D", "C", "B", "A"].map(gameChanger);

    expect(shownBy({ pool })).toEqual(["A", "B", "C", "D", "E"]);
    expect(dropsOf({ pool }).total).toBe(7);
  });

  it("shows a card under consideration before the others, whatever job was filled first", () => {
    // Ramp is the widest gap, so its six rocks are refused before any card that draws.
    const rocks = ["A", "B", "C", "D", "E", "F"].map(gameChanger);
    const considered = owned(
      "Z",
      { game_changer: true, oracle_text: DRAW },
      "considering"
    );

    expect(shownBy({ pool: [...rocks, considered] })).toEqual([
      "Z",
      "A",
      "B",
      "C",
      "D",
    ]);
  });

  it("shows a combo piece before every other card: it was proposed until the lookup", () => {
    const considered = owned("Z", { game_changer: true }, "considering");
    const heldBack = [{ name: "Pact", with: "Oracle" }];

    expect(shownBy({ pool: [considered, owned("Pact")], heldBack })).toEqual([
      "Pact",
      "Z",
    ]);
  });

  it("names a combo piece even when its job was filled before it was reached again", () => {
    const filler = aDeckCard({
      id: "filler",
      name: "Filler",
      typeLine: "Creature",
      oracleText: "",
      quantity: 62,
    });

    const { lines, drops } = proposeCompletion({
      deck: deckWith([filler]),
      bracket: 2,
      pool: [owned("Abe"), owned("Pact", { oracle_text: DRAW })],
      heldBack: [{ name: "Pact", with: "Oracle" }],
    });

    // One slot, and ramp takes it: the engine never looks for a card that draws.
    expect(lines.map(({ card }) => card.name)).toEqual(["Abe"]);
    expect(drops).toEqual({
      shown: [
        {
          scryfallId: "Pact",
          name: "Pact",
          reason: { rule: "twoCardCombo", with: "Oracle" },
        },
      ],
      total: 1,
    });
  });

  it("shows every combo piece, even more than five, and then no other card", () => {
    const pieces = ["P1", "P2", "P3", "P4", "P5", "P6"];

    const drops = dropsOf({
      pool: [...pieces.map((name) => owned(name)), gameChanger("Rift")],
      heldBack: pieces.map((name) => ({ name, with: "Oracle" })),
    });

    expect(drops.shown.map(({ name }) => name)).toEqual(pieces);
    expect(drops.total).toBe(7);
  });

  it("takes each job's first card in turn, so that one job does not fill the list", () => {
    const ramp = ["A", "B", "C", "D", "E"].map(gameChanger);
    const draw = ["Y", "Z"].map((name) =>
      owned(name, { game_changer: true, oracle_text: DRAW })
    );

    expect(shownBy({ pool: [...ramp, ...draw] })).toEqual([
      "A",
      "Y",
      "B",
      "Z",
      "C",
    ]);
  });

  it.each<[string, CompletionCandidate, string]>([
    ["a rule of the list kept them out", gameChanger("Rift"), "keptOut"],
    [
      "they are outside the commander's colours",
      owned("Red", { color_identity: ["R"] }),
      "noCandidate",
    ],
  ])("gives a short job its reason when %s", (_case, candidate, because) => {
    const { shortfalls } = proposeCompletion({
      deck: deckWith(),
      bracket: 2,
      pool: [candidate],
    });

    expect(shortfalls).toContainEqual({ role: "ramp", missing: 9, because });
    expect(shortfalls).toContainEqual({
      role: "cardDraw",
      missing: expect.any(Number),
      because: "noCandidate",
    });
  });

  it("names a card once, however many slots it was refused for", () => {
    const pool = [
      owned("A", { game_changer: true, oracle_text: `${RAMP}\n${DRAW}` }),
      owned("B"),
      owned("C", { oracle_text: DRAW }),
    ];

    expect(shownBy({ pool })).toEqual(["A"]);
  });
});
