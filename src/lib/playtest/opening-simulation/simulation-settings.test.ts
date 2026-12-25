/**
 * The table and the keep rule a run is played with (I-21 requirements 3.1 and 3.4): the format's
 * own until the player chooses, and again when a choice does not fit the format.
 */
import { describe, expect, it } from "vitest";
import { settingsFor } from "./simulation-settings";

describe("settingsFor", () => {
  it.each([
    { format: "commander", table: "multiplayer" },
    { format: "duel", table: "two-player" },
    { format: "modern", table: "two-player" },
  ] as const)("starts $format at a $table table by 2 to 5 lands", (example) => {
    expect(settingsFor(example.format, null)).toEqual({
      table: example.table,
      policy: "lands",
    });
  });

  it("keeps what the player chose while the format offers it", () => {
    const chosen = { table: "two-player", policy: 4 } as const;
    expect(settingsFor("commander", chosen)).toEqual(chosen);
  });

  it("keeps the table of a format without bracket rules, and drops the bracket", () => {
    expect(settingsFor("brawl", { table: "two-player", policy: 4 })).toEqual({
      table: "two-player",
      policy: "lands",
    });
  });

  it("plays a duel format for two whatever was chosen before", () => {
    expect(settingsFor("modern", { table: "multiplayer", policy: 2 })).toEqual({
      table: "two-player",
      policy: "lands",
    });
  });
});
