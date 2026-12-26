/**
 * The authored explanations and their sources (I-27 slices 2 and 4), checked against what the
 * repository holds: the bundled Comprehensive Rules, the dated Commander lists and the bracket table
 * the estimate reads (slice 5).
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
import {
  BRACKET_DEFINITIONS,
  BRACKET_LEVELS,
  BRACKET_RULES_SOURCE,
  PERMANENT_FAST_MANA,
} from "@/lib/constants/brackets";
import { ruleToExplain, type ExplainedRule } from "./explained-rules";
import { ALL_FORMATS, type DeckFormat } from "./formats";
import { assessed } from "./testing/bracket-assessments";
import { aBasicLand, cards } from "./testing/bracket-decks";
import { aDeck } from "@/test/builders/deck";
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
  gameChangers: "gameChangers",
  twoCardCombos: "twoCardCombos",
  targetBracket: "targetMismatch",
} as const satisfies Record<ExplainedRule, string>;

const RULES: readonly ExplainedRule[] = [
  "colorIdentity",
  "singleton",
  "banList",
  "deckSize",
  "gameChangers",
  "twoCardCombos",
  "targetBracket",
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

/** Wizards' bracket text the explanations were read against, `YYYY-MM-DD`. */
const BRACKETS_READ_ON = "2026-12-14";

const BRACKET_RULES = [
  "gameChangers",
  "twoCardCombos",
  "targetBracket",
] as const;

describe("the explanations of the brackets", () => {
  const words = {
    en: (rule: ExplainedRule) => enTexts.commander[rule],
    fr: (rule: ExplainedRule) => frTexts.commander[rule],
  };
  /** The brackets that allow no two-card combo, lowest first. */
  const comboFree = BRACKET_LEVELS.filter(
    (level) => BRACKET_DEFINITIONS[level].twoCardCombos === "none"
  );

  it.each(BRACKET_RULES)("cites Wizards' dated text on %s", (rule) => {
    expect(explanationSource("commander", rule)).toEqual({
      kind: "bracketText",
      ...BRACKET_RULES_SOURCE,
    });
  });

  // A new bracket text fails here: read it again, then the texts, and move the date.
  it("was read against the bracket text the estimate follows", () => {
    expect(BRACKETS_READ_ON).toBe(BRACKET_RULES_SOURCE.date);
  });

  it("gives the Game Changer limits the estimate applies", () => {
    const [none, stillNone, three, four, five] = BRACKET_LEVELS.map(
      (level) => BRACKET_DEFINITIONS[level]
    );

    expect([none.maxGameChangers, stillNone.maxGameChangers]).toEqual([0, 0]);
    expect(three.maxPermanentFastMana).toBe(0);
    expect(five.maxGameChangers).toBe(Infinity);
    expect(words.en("gameChangers")).toContain(
      `Brackets 1 and 2 allow none, Bracket 3 up to ${three.maxGameChangers}, Bracket 4 up to ${four.maxGameChangers} and Bracket 5 any number.`
    );
    expect(words.en("gameChangers")).toContain(
      `none in Bracket 3, up to ${four.maxPermanentFastMana} in Bracket 4.`
    );
    expect(words.fr("gameChangers")).toContain(
      `Les brackets 1 et 2 n’en autorisent aucun, le Bracket 3 jusqu’à ${three.maxGameChangers}, le Bracket 4 jusqu’à ${four.maxGameChangers} et le Bracket 5 autant que vous voulez.`
    );
    expect(words.fr("gameChangers")).toContain(
      `aucun en Bracket 3, jusqu’à ${four.maxPermanentFastMana} en Bracket 4.`
    );
  });

  it("takes its example of Permanent Fast Mana from Wizards' category", () => {
    expect(PERMANENT_FAST_MANA).toContain("Ancient Tomb");
    expect(words.en("gameChangers")).toContain("such as Ancient Tomb,");
    expect(words.fr("gameChangers")).toContain("comme Ancient Tomb,");
  });

  it("names the brackets without two-card combos, and the first that allows them", () => {
    const last = comboFree.at(-1) ?? 0;

    expect(comboFree).toEqual(BRACKET_LEVELS.slice(0, last));
    expect(words.en("twoCardCombos")).toContain(
      `Brackets 1 to ${last} allow none, so with one your deck is at least Bracket ${last + 1}.`
    );
    expect(words.fr("twoCardCombos")).toContain(
      `Les brackets 1 à ${last} n’en autorisent aucun : avec un seul, votre deck est au moins en Bracket ${last + 1}.`
    );
  });

  it("says from how many cards our own reading joins the estimate", () => {
    const readingOf = (count: number) =>
      assessed(aDeck({ commander: null, cards: cards(count, aBasicLand) }))
        .heuristicPart.kind;

    expect([readingOf(59), readingOf(60)]).toEqual(["tooFewCards", "scored"]);
    expect(words.en("targetBracket")).toContain("From 60 cards on");
    expect(words.fr("targetBracket")).toContain("À partir de 60 cartes");
  });

  it.each(BRACKET_RULES)(
    "says on %s that we estimate and that the table decides before the game",
    (rule) => {
      expect(words.en(rule)).toMatch(
        /This is an estimate, not a verdict: your table decides before the game \(Rule 0\)\.$/
      );
      expect(words.fr(rule)).toMatch(
        /C’est une estimation, pas un verdict : votre table décide avant la partie \(règle 0\)\.$/
      );
    }
  );
});
