// @vitest-environment node
/**
 * What a change of the main build does to the builds that follow it (I-55 4.5). Sociable with the
 * real bracket and legality rules; no combo and no printing is looked up.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, changesBetween, type BuildCard } from "./build-rows";
import { deckOfBuild } from "./build-deck";
import { mainCardsOf, movedBuilds } from "./main-change-notice";

const card = (name: string, facts: Partial<NewDeckCard> = {}): BuildCard =>
  buildCardOf(newDeckCard(name, { typeLine: "Artifact", ...facts }));
const leader = card("Talrand, Sky Summoner", {
  typeLine: "Legendary Creature — Merfolk Wizard",
  colorIdentity: ["U"],
  isCommander: true,
  category: "commander",
});
const ISLAND = card("Island", {
  quantity: 30,
  typeLine: "Basic Land — Island",
});
const RIFT = card("Cyclonic Rift", {
  typeLine: "Instant",
  colorIdentity: ["U"],
  isGameChanger: true,
});
const BOLT = card("Lightning Bolt", {
  typeLine: "Instant",
  colorIdentity: ["R"],
});

const MAIN = [leader, ISLAND];
const FEWER = changesBetween(MAIN, [leader, { ...ISLAND, quantity: 20 }]);
/** Two builds for bracket 2: one follows the main build, the other has 20 Islands. */
const BUILDS = [
  { id: "a", name: "Table B2", targetBracket: 2, changes: [] },
  { id: "b", name: "Budget", targetBracket: null, changes: FEWER },
];
const change = (
  before: readonly BuildCard[],
  after: readonly BuildCard[],
  builds: Parameters<typeof movedBuilds>[0]["builds"] = BUILDS
) => movedBuilds({ format: "commander", before, after, builds });

describe("the builds a change of the main build moved", () => {
  it("names the Game Changer that came in, the estimate it raised and the target it passed", () => {
    expect(change(MAIN, [...MAIN, RIFT])).toMatchObject([
      {
        name: "Table B2",
        estimate: { before: 1, after: 3 },
        gameChangers: ["Cyclonic Rift"],
        passedTarget: 2,
        illegal: null,
        held: null,
        needsAttention: true,
      },
      { name: "Budget", passedTarget: null, needsAttention: false },
    ]);
  });

  it("is quiet about a build that leaves the card out", () => {
    const without = changesBetween([...MAIN, RIFT], MAIN);
    const builds = [
      { id: "a", name: "Table B2", targetBracket: 2, changes: without },
    ];
    expect(change(MAIN, [...MAIN, RIFT], builds)).toEqual([]);
  });

  it("counts the changes it left to review, and those it settled", () => {
    const more = [leader, { ...ISLAND, quantity: 35 }];

    expect(change(MAIN, more)).toEqual([
      expect.objectContaining({
        name: "Budget",
        estimate: null,
        held: { before: 0, after: 1 },
        needsAttention: true,
      }),
    ]);
    expect(change(more, MAIN)).toMatchObject([
      { held: { before: 1, after: 0 }, needsAttention: false },
    ]);
  });

  it("counts the cards that break a rule, from the deck's own cards", () => {
    expect(change(MAIN, [...MAIN, BOLT])).toMatchObject([
      {
        gameChangers: [],
        illegal: { before: 0, after: 1 },
        needsAttention: true,
      },
      { illegal: { before: 0, after: 1 } },
    ]);
  });

  it("says nothing of an estimate that goes down but the figures", () => {
    expect(change([...MAIN, RIFT], MAIN)[0]).toMatchObject({
      estimate: { before: 3, after: 1 },
      gameChangers: [],
      passedTarget: null,
      needsAttention: false,
    });
  });

  it("names only the Game Changers that came in, and no target passed on the way down", () => {
    const more = ["Fierce Guardianship", "Mystical Tutor", "Rhystic Study"].map(
      (name) => card(name, { typeLine: "Instant", isGameChanger: true })
    );
    const [three, four] = [
      [...MAIN, RIFT],
      [...MAIN, RIFT, ...more],
    ];

    expect(change(three, four)[0]).toMatchObject({
      estimate: { before: 3, after: 4 },
      gameChangers: more.map(({ name }) => name),
      passedTarget: 2,
    });
    expect(change(four, three)[0]).toMatchObject({
      estimate: { before: 4, after: 3 },
      passedTarget: null,
      needsAttention: false,
    });
  });

  it("is quiet when nothing moved", () => {
    expect(change(MAIN, [...MAIN, card("Mind Stone")])).toEqual([]);
  });
});

it("reads the main build from the deck on screen, command zone and other zones included", () => {
  const rows = [
    leader,
    { ...leader, name: "Thrasios, Triton Hero", isPartner: true },
    card("Jegantha, the Wellspring", { category: "companion" }),
    ISLAND,
    { ...RIFT, zone: "sideboard" as const },
    card("Mind Stone", { zone: "maybeboard" }),
  ];
  const deck = deckOfBuild(
    { main: rows, changes: [], format: "commander" },
    ""
  );

  expect(changesBetween(rows, mainCardsOf(deck))).toEqual([]);
});

it("reads a deck without a command zone", () => {
  const deck = deckOfBuild(
    { main: [ISLAND], changes: [], format: "commander" },
    ""
  );

  expect(mainCardsOf(deck)).toHaveLength(1);
});
