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

  it("leaves a number that is not a rule reference as text", () => {
    expect(
      ruleTextSegments("100.1. A game has 20 life and 100 cards.")
    ).toEqual([{ text: "100.1. A game has 20 life and 100 cards." }]);
  });
});
