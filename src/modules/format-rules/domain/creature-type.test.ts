import { describe, expect, it } from "vitest";
import { hasCreatureType } from "./creature-type";

describe("hasCreatureType", () => {
  // CR 205.3h, Comprehensive Rules of 2026-11-06.
  it.each([
    "Aura",
    "Background",
    "Cartouche",
    "Case",
    "Class",
    "Curse",
    "Plan",
    "Role",
    "Room",
    "Rune",
    "Saga",
    "Shard",
    "Shrine",
  ])("reads %s as an enchantment type, not a creature type", (subtype) => {
    expect(hasCreatureType(`Enchantment Creature — ${subtype}`)).toBe(false);
  });

  it.each([
    { typeLine: "Legendary Creature", expected: false },
    { typeLine: "", expected: false },
    { typeLine: "Legendary Creature — Elf Scout", expected: true },
    { typeLine: "Legendary Creature — Time Lord", expected: true },
    { typeLine: "Enchantment Creature — Shrine Spirit", expected: true },
    {
      typeLine: "Enchantment — Saga // Enchantment Creature — Human Monk",
      expected: true,
    },
    {
      typeLine: "Enchantment — Saga // Enchantment Creature — Shrine",
      expected: false,
    },
  ])("answers $expected for “$typeLine”", ({ typeLine, expected }) => {
    expect(hasCreatureType(typeLine)).toBe(expected);
  });
});
