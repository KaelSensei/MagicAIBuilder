/**
 * The cut a card name gets inside a rejection rule (I-02 slice 3): one limit and one mark
 * wherever a rule's name is cut, so every reader of a rule shows the same name.
 */
import { describe, expect, it } from "vitest";
import { CARD_NAME_LIMIT, cutCardName } from "./rejection-rule-card-name";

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
