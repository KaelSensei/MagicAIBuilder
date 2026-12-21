/**
 * The Mana base check hands over what each colour's source target is read from: the command zone
 * and the 99 only (I-58 requirements 3.1 and 3.3).
 */
import { describe, expect, it } from "vitest";

import { aDeckCard } from "@/test/builders/card";

import { checkColours } from "./colour-check";
import { aManaBaseDeck } from "./fixtures/mana-base-deck";
import { buildManaBaseCheck } from "./mana-base-check";
import type { Deck } from "./types";

/** The colours' targets as the panel reads them from a Commander deck's check. */
function sourceTargetsOf(deck: Deck) {
  const check = buildManaBaseCheck({ deck, averageManaValue: 1.75 });
  if (check.kind !== "commander") throw new Error("not a Commander check");
  return checkColours(check.coloursInput).targets;
}

describe("buildManaBaseCheck: source targets (I-58 slice 3)", () => {
  it("names each colour's target and driver from the 99 and the commander", () => {
    const sourceTargets = sourceTargetsOf(aManaBaseDeck());

    expect(
      sourceTargets.colours.map(({ colour, target }) => [
        colour,
        target?.sources,
        target?.driver.name,
      ])
    ).toEqual([
      ["U", 19, "Brainstorm"],
      ["G", 19, "Llanowar Elves"],
    ]);
    expect(
      sourceTargets.colours[1]?.demand.flatMap((group) =>
        group.cards.map((card) => [card.name, card.commander])
      )
    ).toEqual([
      ["Llanowar Elves", false],
      ["Rampant Growth", false],
      ["Omnath, Locus of Mana", true],
      ["Cultivate", false],
    ]);
    expect(sourceTargets.notPlaced).toEqual([
      {
        reason: "x-cost",
        name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
        cost: "{X}{R}{R}",
      },
    ]);
  });

  it("reads both commanders, and never Considering, the sideboard or the companion", () => {
    const deck = aManaBaseDeck({
      commander: aDeckCard({
        name: "Selvala, Heart of the Wilds",
        manaCost: "{1}{G}{G}",
        category: "commander",
      }),
      partner: aDeckCard({
        name: "Ishai, Ojutai Dragonspeaker",
        manaCost: "{2}{W}{U}",
        category: "commander",
      }),
      companion: aDeckCard({
        name: "Lurrus of the Dream-Den",
        manaCost: "{1}{W/B}{W/B}",
        category: "companion",
      }),
    });
    deck.cards.push(
      aDeckCard({
        name: "Wrath of God",
        manaCost: "{2}{W}{W}",
        zone: "maybeboard",
      }),
      aDeckCard({ name: "Counterspell", manaCost: "{U}{U}", zone: "sideboard" })
    );

    const sourceTargets = sourceTargetsOf(deck);

    expect(
      sourceTargets.colours.map(({ colour, target }) => [
        colour,
        target?.sources,
        target?.driver.name,
      ])
    ).toEqual([
      ["W", 17, "Ishai, Ojutai Dragonspeaker"],
      ["U", 19, "Brainstorm"],
      ["G", 28, "Selvala, Heart of the Wilds"],
    ]);
    expect(sourceTargets.notPlaced.map(({ name }) => name)).toEqual([
      "Shatterskull Smashing // Shatterskull, the Hammer Pass",
    ]);
  });
});
