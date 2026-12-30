/**
 * Which warnings explain the rule behind them (I-27 slice 1): every class of warning the product
 * can raise is either explained or listed here as left out on purpose.
 *
 * The classes come from two places that cannot drift from the code: the types, which `tsc` checks
 * against `NOT_EXPLAINED`, and the message catalogue, where each class has its sentence.
 */
import { describe, expect, it } from "vitest";
import enCommanderRules from "@/messages/en/commander-rules.json";
import enDeck from "@/messages/en/deck.json";
import {
  RULE_BEHIND_WARNING,
  ruleToExplain,
  type WarningClass,
} from "./explained-rules";
import { ALL_FORMATS } from "./formats";

const COMPANION = "the companion's own row says what its rule asks for";
const STRATEGY = "advice about strategy, not a rule of the game";

/** The classes with no explanation, each with the reason. `tsc` refuses a class missing here. */
const NOT_EXPLAINED: Readonly<
  Record<Exclude<WarningClass, keyof typeof RULE_BEHIND_WARNING>, string>
> = {
  lowRamp: STRATEGY,
  lowDraw: STRATEGY,
  lowLands: STRATEGY,
  companion: COMPANION,
  companionBanned: COMPANION,
  companionNotInFormat: COMPANION,
  companionColors: COMPANION,
  companionManaValue: COMPANION,
  companionLowManaValue: COMPANION,
  companionOddManaValue: COMPANION,
  companionEvenManaValue: COMPANION,
  companionRepeatedSymbol: COMPANION,
  companionCreatureType: COMPANION,
  companionNoSharedType: COMPANION,
  companionFixedDeckSize: COMPANION,
  companionTooFewCards: COMPANION,
  companionMulticolor: COMPANION,
  companionNonlandLimit: COMPANION,
  banned_as_commander: "a list of Duel Commander, which has no explanation yet",
  bannedAsCommander: "a list of Duel Commander, which has no explanation yet",
  not_legal: "which sets a format takes is not in the Comprehensive Rules",
  preview: "the sentence already names the release day",
  restricted_over_limit: "Vintage only, which has no explanation yet",
  unverified: "missing card data, not a rule",
  "colorless-identity-mana": "the rules check gives its reason and citation",
  "commander-without-creature-type":
    "the rules check gives its reason and citation",
};

describe("the warnings that explain their rule", () => {
  it("covers every class the catalogue words, or leaves it out on purpose", () => {
    const worded = [
      ...Object.keys(enDeck.deckWarning),
      ...Object.keys(enDeck.cardLegality.reasons),
      ...Object.keys(enCommanderRules.reasons),
    ];
    const known = new Set([
      ...Object.keys(RULE_BEHIND_WARNING),
      ...Object.keys(NOT_EXPLAINED),
    ]);

    expect(worded.filter((warning) => !known.has(warning))).toEqual([]);
  });

  it.each([
    ["colorIdentity", "colorIdentity"],
    ["copies", "singleton"],
    ["banned", "banList"],
    ["bannedCards", "banList"],
    ["incompleteDeck", "deckSize"],
    ["size", "deckSize"],
    ["gameChangers", "gameChangers"],
    ["gameChangerFloor", "gameChangers"],
    ["twoCardCombos", "twoCardCombos"],
    ["targetMismatch", "targetBracket"],
  ] as const)("explains %s in a Commander deck by %s", (warning, rule) => {
    expect(ruleToExplain(warning, "commander")).toBe(rule);
  });

  // Wizards describes the brackets for Commander games only (`formatReadsGameChangers`).
  it("explains the brackets in Commander alone", () => {
    const explaining = ALL_FORMATS.filter((format) =>
      (
        [
          "gameChangers",
          "gameChangerFloor",
          "twoCardCombos",
          "targetMismatch",
        ] as const
      ).some((warning) => ruleToExplain(warning, format) !== null)
    );

    expect(explaining).toEqual(["commander"]);
  });

  it("explains nothing about a class left out on purpose", () => {
    expect(ruleToExplain("lowLands", "commander")).toBeNull();
  });

  // Scryfall's Brawl list is the source there, not the Commander list of Wizards' announcements.
  it("explains Brawl's rules, but not its ban list", () => {
    expect(ruleToExplain("colorIdentity", "brawl")).toBe("colorIdentity");
    expect(ruleToExplain("banned", "brawl")).toBeNull();
  });

  it.each(["duel", "oathbreaker", "modern", "vintage"] as const)(
    "explains nothing in %s, whose rules differ and are not written yet",
    (format) => {
      expect(ruleToExplain("copies", format)).toBeNull();
      expect(ruleToExplain("banned", format)).toBeNull();
    }
  );
});
