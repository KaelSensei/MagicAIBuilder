/**
 * The colour check counts a deck's sources now toward each colour's driver, so a driver the player
 * skips as not needed on curve changes what counts (I-58 requirements 3.3, 3.5 and 3.6).
 */
import { describe, expect, it } from "vitest";

import { checkColours } from "./colour-check";
import { aManaBaseDeck } from "./fixtures/mana-base-deck";
import { buildManaBaseCheck } from "./mana-base-check";

/** The colour check of the mana base deck once the player skipped the named cards. */
function checkWithout(...notOnCurve: readonly string[]) {
  const check = buildManaBaseCheck({
    deck: aManaBaseDeck(),
    averageManaValue: 1.75,
  });
  if (check.kind !== "commander") throw new Error("not a Commander check");
  return checkColours(check.coloursInput, new Set(notOnCurve));
}

/** Green's mana dork line: counted toward its driver or not, and why. */
function greenDorksOf(check: ReturnType<typeof checkWithout>) {
  return check.partialSources.colours
    .find(({ colour }) => colour === "G")
    ?.lines.find(({ kind }) => kind === "manaDork")?.status;
}

describe("checkColours: cards not needed on curve (I-58 requirement 3.3)", () => {
  it("counts the sources now toward the next driver", () => {
    expect(greenDorksOf(checkWithout())).toEqual({
      kind: "not-counted",
      reason: "one-mana-driver",
    });
    // Rampant Growth, at two mana, is next: a dork played on turn 1 helps to pay for it
    expect(greenDorksOf(checkWithout("Llanowar Elves"))).toEqual({
      kind: "counted",
      sources: 0.5,
    });
  });

  it("counts no source toward a colour left without a target", () => {
    const { targets, landSources, partialSources } = checkWithout("Brainstorm");

    expect(
      targets.colours.map(({ colour, target }) => [colour, target !== null])
    ).toEqual([
      ["U", false],
      ["G", true],
    ]);
    expect(landSources.colours.map(({ colour }) => colour)).toEqual(["G"]);
    expect(partialSources.colours.map(({ colour }) => colour)).toEqual(["G"]);
  });
});
