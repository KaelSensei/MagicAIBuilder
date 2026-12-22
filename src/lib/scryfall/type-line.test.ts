/** Solitary tests for the land rules read from a card's type line (CR 205.4c, 305.6). */
import { describe, expect, it } from "vitest";
import { hasBasicLandType, isBasicLand } from "./type-line";

describe("isBasicLand", () => {
  it("treats a Snow-Covered basic as a basic land", () => {
    expect(isBasicLand("Basic Snow Land — Forest")).toBe(true);
  });

  it.each([
    ["Forest", "Basic Land — Forest"],
    ["Wastes", "Basic Land"],
    ["Snow-Covered Wastes", "Basic Snow Land"],
  ])("treats %s as a basic land", (_name, typeLine) => {
    expect(isBasicLand(typeLine)).toBe(true);
  });

  // CR 205.4c: a land without the basic supertype is nonbasic, even with a basic land type.
  it.each([
    ["Dryad Arbor", "Land Creature — Forest Dryad"],
    ["Arctic Treeline", "Snow Land — Forest Plains"],
    ["Command Tower", "Land"],
    ["Sol Ring", "Artifact"],
    ["a row saved without a type line", ""],
  ])("treats %s as not a basic land", (_name, typeLine) => {
    expect(isBasicLand(typeLine)).toBe(false);
  });
});

// CR 305.6: the basic land types are Plains, Island, Swamp, Mountain and Forest.
describe("hasBasicLandType", () => {
  it.each([
    ["Plains", "Basic Land — Plains"],
    ["Island", "Basic Land — Island"],
    ["Swamp", "Basic Land — Swamp"],
    ["Mountain", "Basic Land — Mountain"],
    ["Snow-Covered Forest", "Basic Snow Land — Forest"],
    ["Breeding Pool", "Land — Forest Island"],
    ["Dryad Arbor", "Land Creature — Forest Dryad"],
  ])("finds a basic land type on %s", (_name, typeLine) => {
    expect(hasBasicLandType(typeLine)).toBe(true);
  });

  it.each([
    ["Wastes, basic without a basic land type", "Basic Land"],
    ["Command Tower", "Land"],
    ["Urza's Tower", "Land — Urza’s Tower"],
    ["Llanowar Elves", "Creature — Elf Druid"],
    ["a row saved without a type line", ""],
    // CR 712.6a: in the library, a double-faced card has only its front face's characteristics.
    [
      "a double-faced card with a Forest on its back",
      "Sorcery // Land — Forest",
    ],
  ])("finds none on %s", (_name, typeLine) => {
    expect(hasBasicLandType(typeLine)).toBe(false);
  });
});
