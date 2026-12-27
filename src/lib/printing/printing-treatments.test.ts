// @vitest-environment node
/** The names a printing's treatments are read out by (I-57 requirement 7.1). */
import { describe, expect, it } from "vitest";
import type { PrintingFacts } from "./choose-printing";
import { printingTreatments } from "./printing-treatments";

const printing = (facts: Partial<PrintingFacts>): PrintingFacts => ({
  id: "a printing",
  ...facts,
});

describe("the treatments of a printing", () => {
  it.each<[string, Partial<PrintingFacts>, readonly string[]]>([
    ["an ordinary one", { set: "fdc", frame: "2015" }, []],
    ["one with no facts", {}, []],
    ["borderless", { border_color: "borderless" }, ["borderless"]],
    ["a black border", { border_color: "black" }, []],
    ["full art", { full_art: true }, ["fullArt"]],
    ["showcase", { frame_effects: ["legendary", "showcase"] }, ["showcase"]],
    ["extended art", { frame_effects: ["extendedart"] }, ["extendedArt"]],
    ["the 1993 frame", { frame: "1993" }, ["classicFrame"]],
    ["the 1997 frame", { frame: "1997" }, ["classicFrame"]],
    ["a crossover", { promo_types: ["universesbeyond"] }, ["universesBeyond"]],
    ["The List", { set: "plst" }, ["theList"]],
    ["a promo", { promo: true }, ["promo"]],
    [
      "several, the look first",
      { set: "sld", border_color: "borderless", full_art: true },
      ["borderless", "fullArt", "secretLair"],
    ],
  ])("are named: %s", (_label, facts, treatments) => {
    expect(printingTreatments(printing(facts))).toEqual(treatments);
  });
});
