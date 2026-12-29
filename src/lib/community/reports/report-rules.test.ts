import { describe, expect, it } from "vitest";
import { canReport, type ReportTargetFacts } from "./report-rules";

const PUBLIC: ReportTargetFacts = {
  authorId: "author",
  isPublic: true,
  alsoSeenBy: "deck-owner",
};
const PRIVATE: ReportTargetFacts = { ...PUBLIC, isPublic: false };
const NOBODYS = { authorId: null, alsoSeenBy: null };

describe("canReport", () => {
  it.each([
    ["a stranger, a public item", PUBLIC, "stranger", "allowed"],
    ["its author, a public item", PUBLIC, "author", "own"],
    ["a stranger, a private item", PRIVATE, "stranger", "hidden"],
    ["its author, a private item", PRIVATE, "author", "hidden"],
    [
      "the deck's owner, a comment on their private deck",
      PRIVATE,
      "deck-owner",
      "allowed",
    ],
    [
      "anyone, a public item with no author",
      { ...PUBLIC, ...NOBODYS },
      "stranger",
      "allowed",
    ],
    [
      "anyone, a private item with no author",
      { ...PRIVATE, ...NOBODYS },
      "stranger",
      "hidden",
    ],
  ])("%s", (_case, facts, reporterId, expected) => {
    expect(canReport(facts, reporterId)).toBe(expected);
  });

  it("refuses a deck owner the report of their own comment on their private deck", () => {
    expect(
      canReport({ ...PRIVATE, authorId: "deck-owner" }, "deck-owner")
    ).toBe("own");
  });
});
