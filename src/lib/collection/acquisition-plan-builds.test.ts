/**
 * What a deck with builds makes the acquisition plan ask for (I-55 8.1, 8.2; AC-55-121). Sociable:
 * the plan on real changes, made from two lists as a player makes them.
 */
import { describe, expect, it } from "vitest";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import type { CountedBuild } from "@/lib/deck/builds/deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import {
  buildAcquisitionPlan,
  toAcquisitionPlanDeck,
} from "./acquisition-plan";
import { planBuildOf } from "./acquisition-plan-builds";

const card = (name: string, over: Partial<NewDeckCard> = {}) =>
  newDeckCard(name, { scryfallId: name, price: 1, ...over });
const ATRAXA = card("atraxa", { isCommander: true, category: "commander" });
const RING = card("ring");
const RATS = card("rats", { quantity: 4 });
const REMORA = card("remora", { price: 5 });
const MAIN = [ATRAXA, RING, RATS];

function build(
  name: string,
  wanted: readonly NewDeckCard[],
  assembledSeparately = false
): CountedBuild {
  return {
    deckId: "deck",
    id: `id-${name}`,
    name,
    assembledSeparately,
    changes: changesBetween(MAIN.map(buildCardOf), wanted.map(buildCardOf)),
  };
}

/** The plan of one deck with these builds. */
function planOf(
  builds: readonly CountedBuild[],
  owned: Readonly<Record<string, number>> = {}
) {
  const cards = MAIN.map((row) => ({ ...row, id: `row-${row.name}` }));
  return buildAcquisitionPlan(
    [
      {
        ...toAcquisitionPlanDeck({ id: "deck", name: "Deck", cards }),
        builds: builds.map((stored) => planBuildOf(cards, stored)),
      },
    ],
    owned
  );
}
const needs = (plan: ReturnType<typeof planOf>) =>
  Object.fromEntries(
    plan.map(({ scryfallId, requiredQuantity }) => [
      scryfallId,
      requiredQuantity,
    ])
  );
const reasonsFor = (plan: ReturnType<typeof planOf>, scryfallId: string) =>
  plan.find((item) => item.scryfallId === scryfallId)?.decks[0].builds;

describe("the acquisition plan of a deck with builds", () => {
  it("is the very plan of the deck alone when its builds need nothing more", () => {
    const alone = planOf([]);
    expect(needs(alone)).toEqual({ atraxa: 1, ring: 1, rats: 4 });
    expect(
      planOf([build("Same", MAIN), build("Less", [ATRAXA])])
    ).toStrictEqual(alone);
  });

  it("asks for a card three builds share once, and for the most copies of another", () => {
    const plan = planOf([
      build("B2", [ATRAXA, RING, { ...RATS, quantity: 9 }]),
      build("B3", [ATRAXA, RING, { ...RATS, quantity: 7 }]),
      build("Budget", [ATRAXA, RING]),
    ]);

    expect(needs(plan)).toEqual({ atraxa: 1, ring: 1, rats: 9 });
    expect(reasonsFor(plan, "ring")).toBeUndefined();
    expect(reasonsFor(plan, "rats")).toEqual([
      { id: "id-B2", name: "B2", quantity: 9, assembledSeparately: false },
    ]);
  });

  it("names the build that brings a card the main build lacks, at that card's price", () => {
    const plan = planOf([build("B2", [...MAIN, REMORA])], { ring: 1 });

    expect(plan[0]).toEqual({
      scryfallId: "remora",
      name: "remora",
      requiredQuantity: 1,
      ownedQuantity: 0,
      acquireQuantity: 1,
      deferredQuantity: 0,
      price: 5,
      decks: [
        {
          id: "deck",
          name: "Deck",
          quantity: 1,
          builds: [
            {
              id: "id-B2",
              name: "B2",
              quantity: 1,
              assembledSeparately: false,
            },
          ],
        },
      ],
      deferred: [],
    });
  });

  it("adds a build assembled separately to the others", () => {
    const plan = planOf([
      build("Paper", [ATRAXA, RING, REMORA], true),
      build("B2", [ATRAXA, { ...RATS, quantity: 6 }]),
    ]);

    expect(needs(plan)).toEqual({ atraxa: 2, ring: 2, rats: 6, remora: 1 });
    expect(reasonsFor(plan, "ring")).toEqual([
      { id: "id-Paper", name: "Paper", quantity: 1, assembledSeparately: true },
    ]);
  });

  it("reads a build's zones as it reads the main build's: no sideboard, no basic land", () => {
    const plan = planOf([
      build("B2", [
        ...MAIN,
        card("negate", { zone: "sideboard" }),
        card("ponder", { zone: "maybeboard" }),
        card("forest", { typeLine: "Basic Land — Forest", quantity: 30 }),
      ]),
    ]);

    expect(needs(plan)).toEqual({ atraxa: 1, ring: 1, rats: 4 });
  });

  it("counts the build's own commander beside the main build's", () => {
    const krenko = card("krenko", { isCommander: true, category: "commander" });
    const plan = planOf([build("Goblins", [krenko, RING, RATS])]);

    expect(needs(plan)).toEqual({ atraxa: 1, krenko: 1, ring: 1, rats: 4 });
  });
});
