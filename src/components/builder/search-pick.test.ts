/**
 * Solitary tests of the builder search panel's pick toggle, a pure policy. The page's sociable
 * tests (`page.search-query.test.tsx`) check that the toggles and the tabs apply it.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { pickIsSeated, togglePick, type SearchPick } from "./search-pick";

describe("togglePick", () => {
  it.each<[SearchPick]>([["commander"], ["partner"], ["companion"]])(
    "starts the %s pick when no pick is on",
    (pressed) => {
      expect(togglePick(null, pressed)).toBe(pressed);
    }
  );

  it.each<[SearchPick]>([["commander"], ["partner"], ["companion"]])(
    "ends the %s pick when its own toggle is pressed again",
    (pressed) => {
      expect(togglePick(pressed, pressed)).toBeNull();
    }
  );

  it.each<[SearchPick, SearchPick]>([
    ["commander", "partner"],
    ["partner", "companion"],
    ["companion", "commander"],
  ])("replaces the %s pick with the %s pick", (current, pressed) => {
    expect(togglePick(current, pressed)).toBe(pressed);
  });
});

describe("pickIsSeated", () => {
  const talrand = aDeckCard({ name: "Talrand, Sky Summoner" });

  it.each([
    ["commander", "commander"],
    // CR 702.124k: a Background picked in the commander search joins as the second commander.
    ["commander", "partner"],
    ["partner", "partner"],
    ["companion", "companion"],
  ] as const)(
    "is over for a %s pick once the %s slot holds the card",
    (pick, slot) => {
      expect(pickIsSeated(pick, aDeck({ [slot]: talrand }), talrand)).toBe(
        true
      );
    }
  );

  it.each([
    ["partner", "commander"],
    ["companion", "commander"],
    ["commander", "companion"],
    ["companion", "partner"],
  ] as const)("goes on for a %s pick when only the %s slot holds it", (pick, slot) => {
    expect(pickIsSeated(pick, aDeck({ [slot]: talrand }), talrand)).toBe(false);
  });

  it("goes on when the deck refused the card, or is no longer open", () => {
    const gandalf = aDeckCard({ name: "Gandalf the Grey" });
    expect(
      pickIsSeated("commander", aDeck({ commander: talrand }), gandalf)
    ).toBe(false);
    expect(pickIsSeated("commander", null, gandalf)).toBe(false);
  });
});
