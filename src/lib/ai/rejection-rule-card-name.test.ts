/**
 * The cut a card name gets inside a rejection rule or a correction (I-02 slice 3): one limit and
 * one mark wherever such a name is cut, so every reader shows the same name.
 */
import { describe, expect, it } from "vitest";
import {
  CARD_NAME_LIMIT,
  cutCardName,
  withCutCardName,
} from "./rejection-rule-card-name";

describe("cutCardName", () => {
  it("keeps a card name as written", () => {
    expect(cutCardName("Atraxa, Praetors' Voice")).toBe(
      "Atraxa, Praetors' Voice"
    );
  });

  it("keeps a name exactly at the limit", () => {
    const name = "A".repeat(CARD_NAME_LIMIT);

    expect(cutCardName(name)).toBe(name);
  });

  it("cuts a name one character past the limit, and marks the cut", () => {
    expect(cutCardName("A".repeat(CARD_NAME_LIMIT + 1))).toBe(
      `${"A".repeat(CARD_NAME_LIMIT)}…`
    );
  });

  it("counts characters, not UTF-16 units, so a cut never splits one in two", () => {
    expect(cutCardName("🂡".repeat(CARD_NAME_LIMIT + 1))).toBe(
      `${"🂡".repeat(CARD_NAME_LIMIT)}…`
    );
  });

  it("keeps 80 characters, the cut the wizard has always made", () => {
    expect(CARD_NAME_LIMIT).toBe(80);
  });
});

describe("withCutCardName", () => {
  it("cuts the card name a correction carries and keeps every other field", () => {
    const correction = {
      action: "removed",
      name: "A".repeat(CARD_NAME_LIMIT + 1),
      quantity: 2,
      reason: "unknown_card",
    };

    expect(withCutCardName(correction)).toEqual({
      ...correction,
      name: `${"A".repeat(CARD_NAME_LIMIT)}…`,
    });
    expect(correction.name).toHaveLength(CARD_NAME_LIMIT + 1);
  });
});
