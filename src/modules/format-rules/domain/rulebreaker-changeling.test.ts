/**
 * A changeling under a rulebreaker commander that admits a creature type
 * (CR 903.5e). Changeling "means 'This object is every creature type.' This
 * ability works everywhere, even outside the game" (CR 702.73a), so a
 * changeling card is an Angel card and a Phyrexian card during deck
 * construction (CR 205.3m lists both as creature types).
 *
 * Solitary: a pure function of the command zone and the card's front face.
 * The commanders are the recorded Scryfall cards of
 * `fixtures/rulebreaker-cards-v1.ts`.
 */
import { describe, expect, it } from "vitest";
import { RECORDED_RULEBREAKER_CARDS } from "./fixtures/rulebreaker-cards-v1";
import {
  rulebreakerAdmission,
  type CommandZoneCard,
  type ConstructionCard,
} from "./rulebreakers";

const { everforger, seluma, unluckiestPlaneswalker, valko } =
  RECORDED_RULEBREAKER_CARDS;

/** A stored command-zone card: no Oracle id, found by its exact name. */
function commander(name: string): CommandZoneCard {
  return { oracleId: null, name };
}

/** Taurean Mauler, a mono-red Shapeshifter with changeling ({2}{R}{R}). */
const TAUREAN_MAULER: ConstructionCard = {
  typeLine: "Creature — Shapeshifter",
  manaValue: 4,
  oracleText:
    "Changeling (This card is every creature type.)\nWhenever an opponent casts a spell, you may put a +1/+1 counter on Taurean Mauler.",
};

/** A mono-red Human, constructed: its text gives changeling but it has none. */
const CHANGELING_GIVER: ConstructionCard = {
  typeLine: "Creature — Human Wizard",
  manaValue: 2,
  oracleText: "Other creatures you control have changeling.",
};

/** A mono-red changeling, constructed: its keyword line lists changeling beside flying. */
const LISTED_CHANGELING: ConstructionCard = {
  typeLine: "Creature — Shapeshifter",
  manaValue: 3,
  oracleText: "Flying, changeling",
};

describe("a changeling under a rulebreaker that admits a creature type (CR 702.73a)", () => {
  it("is an Angel card Seluma admits whatever its colour identity", () => {
    expect(
      rulebreakerAdmission([commander(seluma.name)], TAUREAN_MAULER)
    ).toEqual({
      rulebreaker: "Seluma, Light of Aysen",
      exception: "ignore-identity-for",
    });
  });

  it("is read from a keyword line that lists changeling beside another keyword", () => {
    expect(
      rulebreakerAdmission([commander(seluma.name)], LISTED_CHANGELING)
        ?.exception
    ).toBe("ignore-identity-for");
  });

  it("is not a card whose text only gives changeling to other creatures", () => {
    expect(
      rulebreakerAdmission([commander(seluma.name)], CHANGELING_GIVER)
    ).toBeUndefined();
  });

  it("is a Phyrexian card Valko admits whatever its colour identity", () => {
    expect(
      rulebreakerAdmission([commander(valko.name)], TAUREAN_MAULER)
    ).toEqual({
      rulebreaker: "Valko Indorian",
      exception: "ignore-identity-for",
    });
  });

  it("is no Aura or Equipment card: those subtypes are not creature types (CR 205.3m)", () => {
    for (const rulebreaker of [unluckiestPlaneswalker, everforger]) {
      expect(
        rulebreakerAdmission([commander(rulebreaker.name)], TAUREAN_MAULER)
      ).toBeUndefined();
    }
  });
});
