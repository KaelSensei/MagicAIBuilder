/**
 * A card that is every creature type through its own characteristic-defining
 * ability, under a rulebreaker commander that admits a creature type
 * (CR 903.5e). "Characteristic-defining abilities function everywhere, even
 * outside the game and before the game begins" (CR 113.6a, 604.3), so Mistform
 * Ultimus is an Angel card and a Phyrexian card during deck construction, as a
 * changeling is (CR 702.73a, 205.3m).
 *
 * Solitary: a pure function of the command zone and the card's front face.
 * The commanders are the recorded Scryfall cards of
 * `fixtures/rulebreaker-cards-v1.ts`; the three cards below were read from
 * https://api.scryfall.com/cards/search?q=o%3A%22is+every+creature+type%22 on
 * 2026-12-11.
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

/** Mistform Ultimus, a mono-blue Illusion that is every creature type ({3}{U}). */
const MISTFORM_ULTIMUS: ConstructionCard = {
  typeLine: "Legendary Creature — Illusion",
  manaValue: 4,
  oracleText:
    "Mistform Ultimus is every creature type (even if this card isn't on the battlefield).",
};

/**
 * Dr. Julius Jumblemorph, a green-white Legendary Creature with no creature
 * type on its type line ({2}{G}{W}): its own line comes before another
 * ability. Not legal in Commander, which the rulebreaker table never reads
 * (CR 113.6n).
 */
const DR_JULIUS_JUMBLEMORPH: ConstructionCard = {
  typeLine: "Legendary Creature",
  manaValue: 4,
  oracleText:
    "Dr. Julius Jumblemorph is every creature type (even if this card isn't on the battlefield).\nWhenever a host you control enters, you may search your library and/or graveyard for a card with augment and combine it with that host. If you search your library this way, shuffle.",
};

/** Arachnoform, a mono-green Aura: the creature it enchants is every creature type ({1}{G}). */
const ARACHNOFORM: ConstructionCard = {
  typeLine: "Enchantment — Aura",
  manaValue: 2,
  oracleText:
    "Enchant creature\nEnchanted creature gets +2/+2, has reach, and is every creature type.",
};

/** Omo, Queen of Vesuva, a green-blue Shapeshifter Noble that makes other creatures every creature type ({1}{G}{U}). */
const OMO: ConstructionCard = {
  typeLine: "Legendary Creature — Shapeshifter Noble",
  manaValue: 3,
  oracleText:
    "Whenever Omo enters or attacks, put an everything counter on each of up to one target land and up to one target creature.\nEach land with an everything counter on it is every land type in addition to its other types.\nEach nonland creature with an everything counter on it is every creature type.",
};

describe("a card that is every creature type by its own ability, under a rulebreaker that admits a creature type (CR 604.3)", () => {
  it("is an Angel card Seluma admits whatever its colour identity", () => {
    expect(
      rulebreakerAdmission([commander(seluma.name)], MISTFORM_ULTIMUS)
    ).toEqual({
      rulebreaker: "Seluma, Light of Aysen",
      exception: "ignore-identity-for",
    });
  });

  it("is a Phyrexian card Valko admits whatever its colour identity", () => {
    expect(
      rulebreakerAdmission([commander(valko.name)], MISTFORM_ULTIMUS)
    ).toEqual({
      rulebreaker: "Valko Indorian",
      exception: "ignore-identity-for",
    });
  });

  it("is read from its own line among the card's other lines", () => {
    expect(
      rulebreakerAdmission([commander(valko.name)], DR_JULIUS_JUMBLEMORPH)
        ?.exception
    ).toBe("ignore-identity-for");
  });

  it("is not an Aura whose text makes the creature it enchants every creature type", () => {
    expect(
      rulebreakerAdmission([commander(seluma.name)], ARACHNOFORM)
    ).toBeUndefined();
  });

  it("is not a creature whose text makes other creatures every creature type", () => {
    expect(rulebreakerAdmission([commander(valko.name)], OMO)).toBeUndefined();
  });

  it("is no Aura or Equipment card: those subtypes are not creature types (CR 205.3m)", () => {
    for (const rulebreaker of [unluckiestPlaneswalker, everforger]) {
      expect(
        rulebreakerAdmission([commander(rulebreaker.name)], MISTFORM_ULTIMUS)
      ).toBeUndefined();
    }
  });
});
