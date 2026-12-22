/**
 * The creature-type half of the commander rules check (I-03 slice 8, AC-03-124):
 * Roaming Throne under a commander that has no creature type to choose.
 *
 * Oracle text and type lines below are copied from Scryfall (2026-12-22), so a
 * pattern that drifts from Oracle fails here first.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import type { Deck } from "./types";
import {
  COMMANDER_RULE_CITATIONS,
  getCommanderRuleIssues,
} from "./commander-rules-check";

const ROAMING_THRONE = aDeckCard({
  id: "roaming-throne",
  name: "Roaming Throne",
  typeLine: "Artifact Creature — Golem",
  oracleText:
    "Ward {2}\nAs this creature enters, choose a creature type.\nThis creature is the chosen type in addition to its other types.\nIf a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.",
});

/** A creature whose only subtype, Shrine, is an enchantment type (CR 205.3h). */
const GO_SHINTAI = aDeckCard({
  id: "go-shintai",
  name: "Go-Shintai of Life's Origin",
  manaCost: "{3}{G}",
  typeLine: "Legendary Enchantment Creature — Shrine",
  category: "commander",
  oracleText:
    "{W}{U}{B}{R}{G}, {T}: Return target enchantment card from your graveyard to the battlefield.\nWhenever Go-Shintai of Life's Origin or another nontoken Shrine you control enters, create a 1/1 colorless Shrine enchantment creature token.",
  colorIdentity: ["W", "U", "B", "R", "G"],
});

/** The names flagged under Go-Shintai with Roaming Throne, except where `deck` says otherwise. */
function flaggedNames(deck: Partial<Deck>): readonly string[] {
  return getCommanderRuleIssues(
    aDeck({ commander: GO_SHINTAI, cards: [ROAMING_THRONE], ...deck })
  ).map((issue) => issue.cardName);
}

describe("getCommanderRuleIssues: a chosen creature type the commander cannot have", () => {
  it("flags Roaming Throne under Go-Shintai, whose Shrine is not a creature type", () => {
    const deck = aDeck({ commander: GO_SHINTAI, cards: [ROAMING_THRONE] });

    expect(getCommanderRuleIssues(deck)).toEqual([
      {
        cardId: "roaming-throne",
        cardName: "Roaming Throne",
        rule: "commander-without-creature-type",
      },
    ]);
  });

  it.each([
    {
      label: "a commander with a creature type beside an enchantment type",
      commander: {
        ...GO_SHINTAI,
        typeLine: "Legendary Enchantment Creature — Shrine Spirit",
      },
    },
    {
      label: "a commander whose back face has a creature type",
      commander: {
        ...GO_SHINTAI,
        typeLine:
          "Legendary Enchantment — Saga // Enchantment Creature — Human Monk",
      },
    },
    {
      label: "a commander stored without its type line",
      commander: { ...GO_SHINTAI, typeLine: "" },
    },
    {
      label:
        "a commander that is no creature, whose text may say which one it becomes",
      commander: {
        ...GO_SHINTAI,
        typeLine: "Legendary Enchantment — Background",
      },
    },
    {
      label: "Dr. Julius Jumblemorph, which is every creature type",
      commander: aDeckCard({
        id: "dr-julius",
        name: "Dr. Julius Jumblemorph",
        typeLine: "Legendary Creature",
        category: "commander",
        oracleText:
          "Dr. Julius Jumblemorph is every creature type (even if this card isn't on the battlefield).\nWhenever a host you control enters, you may search your library and/or graveyard for a card with augment and combine it with that host. If you search your library this way, shuffle.",
      }),
    },
  ])("does not flag Roaming Throne with $label", ({ commander }) => {
    expect(flaggedNames({ commander })).toEqual([]);
  });

  it("does not flag Roaming Throne when the second commander has a creature type", () => {
    const partner = aDeckCard({
      id: "sythis",
      name: "Sythis, Harvest's Hand",
      typeLine: "Legendary Enchantment Creature — Nymph",
      category: "commander",
    });

    expect(flaggedNames({ partner })).toEqual([]);
  });

  // Cards that can give the commander the chosen type, so that Roaming Throne works.
  it.each([
    {
      name: "Arcane Adaptation",
      oracleText:
        "As this enchantment enters, choose a creature type.\nCreatures you control are the chosen type in addition to their other types. The same is true for creature spells you control and creature cards you own that aren't on the battlefield.",
    },
    {
      name: "Xenograft",
      oracleText:
        "As this enchantment enters, choose a creature type.\nEach creature you control is the chosen type in addition to its other types.",
    },
    {
      name: "Rukarumel, Biologist",
      oracleText:
        "As Rukarumel enters, choose a creature type.\nSlivers you control and nontoken creatures you control are the chosen type in addition to their other creature types. The same is true for creature spells you control and creature cards you own that aren't on the battlefield.\n{3}, {T}: Create a 1/1 colorless Sliver creature token.",
    },
    {
      name: "Maskwood Nexus",
      oracleText:
        "Creatures you control are every creature type. The same is true for creature spells you control and creature cards you own that aren't on the battlefield.\n{3}, {T}: Create a 2/2 blue Shapeshifter creature token with changeling. (It is every creature type.)",
    },
    {
      name: "Runed Stalactite",
      oracleText:
        "Equipped creature gets +1/+1 and is every creature type.\nEquip {2}",
    },
  ])(
    "does not flag Roaming Throne beside $name, which can give the commander a type",
    ({ name, oracleText }) => {
      const giver = aDeckCard({ id: "giver", name, oracleText });

      expect(flaggedNames({ cards: [ROAMING_THRONE, giver] })).toEqual([]);
    }
  );

  it("still flags Roaming Throne when the card that gives types is outside the main deck", () => {
    const giver = aDeckCard({
      id: "giver",
      name: "Maskwood Nexus",
      oracleText: "Creatures you control are every creature type.",
      zone: "sideboard",
    });

    expect(flaggedNames({ cards: [ROAMING_THRONE, giver] })).toEqual([
      "Roaming Throne",
    ]);
  });

  // Chosen-type cards that give the commander no type, and still work with other creatures.
  it.each([
    {
      name: "Adaptive Automaton",
      oracleText:
        "As this creature enters, choose a creature type.\nThis creature is the chosen type in addition to its other types.\nOther creatures you control of the chosen type get +1/+1.",
    },
    {
      name: "Realmwright",
      oracleText:
        "As this creature enters, choose a basic land type.\nLands you control are the chosen type in addition to their other types.",
    },
    {
      name: "Mistform Ultimus",
      oracleText:
        "Mistform Ultimus is every creature type (even if this card isn't on the battlefield).",
    },
    {
      name: "Vanquisher's Banner",
      oracleText:
        "As this artifact enters, choose a creature type.\nCreatures you control of the chosen type get +1/+1.\nWhenever you cast a creature spell of the chosen type, draw a card.",
    },
  ])(
    "flags Roaming Throne beside $name, and not $name",
    ({ name, oracleText }) => {
      const other = aDeckCard({ id: "other", name, oracleText });

      expect(flaggedNames({ cards: [ROAMING_THRONE, other] })).toEqual([
        "Roaming Throne",
      ]);
    }
  );

  it("cites the rules on chosen, enchantment and creature types", () => {
    expect(COMMANDER_RULE_CITATIONS["commander-without-creature-type"]).toEqual(
      ["205.3e", "205.3h", "205.3m"]
    );
  });
});
