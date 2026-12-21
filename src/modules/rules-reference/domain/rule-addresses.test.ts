/** Rule addresses and cross-references (I-47 3.3 and 3.4). */
import { describe, expect, it } from "vitest";
import {
  chapterOfRule,
  ruleAnchorId,
  ruleTextSegments,
} from "./rule-addresses";

describe("chapterOfRule", () => {
  it.each([
    ["903.9a", "903"],
    ["704", "704"],
    ["100.1", "100"],
  ])("puts %s in chapter %s", (rule, chapter) => {
    expect(chapterOfRule(rule)).toBe(chapter);
  });

  it.each(["", "glossary", "9a", "1000.1", "903.9a; drop"])(
    "reads %j as no rule",
    (rule) => {
      expect(chapterOfRule(rule)).toBeNull();
    }
  );
});

describe("ruleAnchorId", () => {
  it("gives a rule an id a fragment can name", () => {
    expect(ruleAnchorId("903.9a")).toBe("rule-903-9a");
  });
});

const linkedRulesOf = (text: string) =>
  ruleTextSegments(text).flatMap(({ rule }) => rule ?? []);

describe("ruleTextSegments", () => {
  it("turns each rule a text refers to into a link, lists included", () => {
    expect(
      ruleTextSegments(
        "See rule 704, “State-Based Actions,” and rules 702.140 and 601.2a."
      )
    ).toEqual([
      { text: "See rule " },
      { text: "704", rule: "704" },
      { text: ", “State-Based Actions,” and rules " },
      { text: "702.140", rule: "702.140" },
      { text: " and " },
      { text: "601.2a", rule: "601.2a" },
      { text: "." },
    ]);
  });

  it.each([
    ["rules 100.1, 100.2, or 100.3", ["100.1", "100.2", "100.3"]],
    ["rules 100.1 or 100.2a, and 704", ["100.1", "100.2a", "704"]],
    ["rule 704 and rule 903.9a", ["704", "903.9a"]],
  ])("reads every rule in %j", (text, rules) => {
    expect(linkedRulesOf(text)).toEqual(rules);
  });

  it.each([
    ["rule 704. 100 cards", ["704"]],
    ["rule 704 to 100 cards", ["704"]],
    ["rule 704, 20 life and 100 cards", ["704"]],
    ["overrule 704", []],
    ["Rule 704", []],
  ])("stops at what is not a list of rules in %j", (text, rules) => {
    expect(linkedRulesOf(text)).toEqual(rules);
  });

  it("leaves a number that is not a rule reference as text", () => {
    expect(
      ruleTextSegments("100.1. A game has 20 life and 100 cards.")
    ).toEqual([{ text: "100.1. A game has 20 life and 100 cards." }]);
  });
});
