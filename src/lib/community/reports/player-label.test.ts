import { describe, expect, it } from "vitest";
import { playerLabelOf } from "./player-label";

describe("playerLabelOf", () => {
  it.each([
    ["Ana", "ana_edh", "Ana (@ana_edh)"],
    ["Ana", null, "Ana"],
    [null, "ana_edh", "ana_edh"],
    ["  ", "ana_edh", "ana_edh"],
    ["ana", "ana", "ana"],
    [null, null, null],
  ])("names %o with the username %o as %o", (name, username, label) => {
    expect(playerLabelOf({ name, username })).toBe(label);
  });

  it("has no name for a deleted account", () => {
    expect(playerLabelOf(null)).toBeNull();
  });
});
