/**
 * The authored explanations and their sources (I-27 slices 2 and 4), checked against what the
 * repository holds: the bundled Comprehensive Rules and the dated Commander lists.
 */
import { describe, expect, it } from "vitest";
import enTexts from "@/messages/en/rule-explanations.json";
import frTexts from "@/messages/fr/rule-explanations.json";
import {
  BUNDLED_RULES_EFFECTIVE_ON,
  type RulesChapter,
} from "@/modules/rules-reference";
import { loadComprehensiveRules } from "@/modules/rules-reference/server";
import { commanderRulesOn } from "@/modules/format-rules";
import { ruleToExplain, type ExplainedRule } from "./explained-rules";
import { ALL_FORMATS, type DeckFormat } from "./formats";
import {
  explanationSource,
  explanationText,
  RULES_READ_ON,
  type ExplanationTexts,
} from "./rule-explanations";

/** One warning class for each explained rule. */
const WARNING_OF = {
  colorIdentity: "colorIdentity",
  singleton: "copies",
  banList: "banned",
  deckSize: "size",
} as const satisfies Record<ExplainedRule, string>;

const RULES: readonly ExplainedRule[] = [
  "colorIdentity",
  "singleton",
  "banList",
  "deckSize",
];

const EVERY_PAIR = ALL_FORMATS.flatMap((format) =>
  RULES.map((rule) => ({ format, rule }))
);
const EXPLAINED = EVERY_PAIR.filter(
  ({ format, rule }) => ruleToExplain(WARNING_OF[rule], format) === rule
);

/** What each cited rule must say for the explanations that cite it to be true. */
const CITED_WORDS: Readonly<Record<string, string>> = {
  "101.1":
    "Whenever a card’s text directly contradicts these rules, the card takes precedence.",
  "702.124b":
    "Your deck must contain exactly 100 cards, including its two commanders.",
  "903.4":
    "The color identity of a card is the color or colors of any mana symbols in that card’s mana cost or rules text, plus any colors defined by its characteristic-defining abilities (see rule 604.3) or color indicator (see rule 204).",
  "903.5a":
    "Each deck must contain exactly 100 cards, including its commander.",
  "903.5b":
    "Other than basic lands, each card in a Commander deck must have a different English name.",
  "903.5c":
    "A card can be included in a Commander deck only if every color in its color identity is also found in the color identity of the deck’s commander.",
  "903.5d":
    "A card with a basic land type may be included in a Commander deck only if each color of mana it could produce is included in the commander’s color identity.",
  "903.12a":
    "Brawl games use the normal rules for the Commander variant with the following modifications.",
  "903.12d":
    "A player’s deck must contain exactly 60 cards, including its commander.",
  "903.12e":
    "If a player’s commander has no colors in its color identity, that player’s deck may contain any number of basic lands of one basic land type of their choice.",
};

function chapters(): readonly RulesChapter[] {
  return loadComprehensiveRules().sections.flatMap(
    (section) => section.chapters
  );
}

/** The text of one rule in the bundled Comprehensive Rules, "" when it is not there. */
function bundledRule(rule: string): string {
  return (
    chapters()
      .flatMap((chapter) => chapter.paragraphs)
      .find((paragraph) => paragraph.ref === rule)?.text ?? ""
  );
}

function rulesCitedBy(
  format: DeckFormat,
  rule: ExplainedRule
): readonly string[] {
  const source = explanationSource(format, rule);
  return source?.kind === "comprehensiveRules" ? source.rules : [];
}

describe("the authored explanations", () => {
  it.each<[string, ExplanationTexts]>([
    ["English", enTexts],
    ["French", frTexts],
  ])(
    "gives a text in %s and a source to each rule a warning offers, and to no other",
    (_language, texts) => {
      expect(
        EVERY_PAIR.filter(
          ({ format, rule }) => explanationText(texts, format, rule) !== null
        )
      ).toEqual(EXPLAINED);
      expect(
        EVERY_PAIR.filter(
          ({ format, rule }) => explanationSource(format, rule) !== null
        )
      ).toEqual(EXPLAINED);
    }
  );

  it.each([
    ["commander", "colorIdentity", ["903.4", "903.5c", "903.5d"]],
    ["commander", "singleton", ["903.5b", "101.1"]],
    ["commander", "deckSize", ["903.5a", "702.124b"]],
    [
      "brawl",
      "colorIdentity",
      ["903.12a", "903.4", "903.5c", "903.5d", "903.12e"],
    ],
    ["brawl", "singleton", ["903.12a", "903.5b", "101.1"]],
    ["brawl", "deckSize", ["903.12d"]],
  ] as const)("cites the rules of %s on %s", (format, rule, cited) => {
    expect(rulesCitedBy(format, rule)).toEqual(cited);
  });

  it("cites only rules whose words, in the bundled edition, were checked", () => {
    const cited = new Set(
      EXPLAINED.flatMap(({ format, rule }) => rulesCitedBy(format, rule))
    );

    expect([...cited].toSorted()).toEqual(Object.keys(CITED_WORDS).toSorted());
    for (const rule of cited) {
      expect(bundledRule(rule), rule).toContain(CITED_WORDS[rule]);
    }
  });

  // A new edition fails here: read the cited rules again, then move the date.
  it("was read against the edition the product ships", () => {
    expect(RULES_READ_ON).toBe(BUNDLED_RULES_EFFECTIVE_ON);
  });

  it("takes its example of a color identity from rule 903.4", () => {
    const examples = chapters()
      .flatMap((chapter) => chapter.paragraphs)
      .map((paragraph) => paragraph.text);

    expect(examples.join("\n")).toMatch(
      /Bosh, Iron Golem is a legendary artifact creature with mana cost \{8\}.+Bosh’s color identity is red\./
    );
  });

  it("dates the ban list from the last announcement that changed it, and its example too", () => {
    expect(explanationSource("commander", "banList")).toEqual({
      kind: "commanderBanList",
      changedOn: "2026-12-14",
    });
    expect(commanderRulesOn("2026-12-13")?.banned).toContain("Griselbrand");
    expect(commanderRulesOn("2026-12-14")?.banned).not.toContain("Griselbrand");
  });
});
