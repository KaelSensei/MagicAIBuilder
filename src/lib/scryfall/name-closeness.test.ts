import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { closestName, isCloseToCard } from "./name-closeness";

/** A card, and the name printed on the printing Scryfall matched when it is in another language. */
const matched = (name: string, printedName?: string) =>
  aScryfallCard({ name, ...(printedName && { printed_name: printedName }) });

describe("a card Scryfall answers for a misspelt name", () => {
  it.each([
    // A few letters wrong.
    ["Arcane Signnet", "Arcane Signet"],
    ["Swords to Plowshare", "Swords to Plowshares"],
    ["Lightning Bol", "Lightning Bolt"],
    ["Asmoranomardicadaistinaculdacr", "Asmoranomardicadaistinaculdacar"],
    // One letter in four: two swapped letters of eight, one letter of four.
    ["Sol Rign", "Sol Ring"],
    ["Bot", "Bolt"],
    // Every word of a partial name.
    ["Talrand", "Talrand, Sky Summoner"],
    ["ring sol", "Sol Ring"],
    // Case, accents, ligatures and punctuation do not count.
    ["LIM DUL'S VAULT", "Lim-Dûl's Vault"],
    ["Æther Vial", "Aether Vial"],
    ["Atraxa Praetors’ Voice", "Atraxa, Praetors' Voice"],
    // The front face stands for the card, on both sides.
    ["Delvr of Secrets", "Delver of Secrets // Insectile Aberration"],
    [
      "Delvr of Secrets // Insects",
      "Delver of Secrets // Insectile Aberration",
    ],
  ])("is close when %s answers %s", (typed, name) => {
    expect(isCloseToCard(typed, matched(name))).toBe(true);
  });

  it.each([
    // More than one letter in four.
    ["Sool Rign", "Sol Ring"],
    ["Otp", "Opt"],
    // A word the name does not hold, or only begins with.
    ["Sol Talisman", "Sol Ring"],
    ["Tal Sky", "Talrand, Sky Summoner"],
    // Another card of the same family.
    ["Sword of Fire and Ice", "Sword of War and Peace"],
    // The back face alone.
    ["Insectile Aberration", "Delver of Secrets // Insectile Aberration"],
    // No letter at all.
    ["???", "Sol Ring"],
  ])("is not when %s answers %s", (typed, name) => {
    expect(isCloseToCard(typed, matched(name))).toBe(false);
  });

  it("is close by the name printed on the printing matched", () => {
    expect(
      isCloseToCard("Aneau solaire", matched("Sol Ring", "Anneau solaire"))
    ).toBe(true);
    expect(isCloseToCard("Aneau solaire", matched("Sol Ring"))).toBe(false);
  });

  // The live answer to `fuzzy=Sol Rng` on 2026-12-23, through the Portuguese name.
  it("is not when neither its name nor its printed name is close", () => {
    expect(
      isCloseToCard("Sol Rng", matched("Oathsworn Giant", "Soldado Jurado"))
    ).toBe(false);
  });

  it("is close by the name printed on the front face of a double-faced card", () => {
    const delver = aScryfallCard({
      name: "Delver of Secrets // Insectile Aberration",
      card_faces: [
        { name: "Delver of Secrets", printed_name: "Sondeur de secrets" },
        { name: "Insectile Aberration", printed_name: "Aberration insectile" },
      ],
    });

    expect(isCloseToCard("Sondeur de secret", delver)).toBe(true);
    expect(isCloseToCard("Aberration insectile", delver)).toBe(false);
  });
});

describe("the closest of several names", () => {
  // Scryfall's own answer to `autocomplete?q=Sol`, 2026-12-23, in part.
  const SOL = ["Soliton", "Sol Ring", "Sold Out", "Sol Grail", "Sol Talisman"];

  it("is the one with the fewest letters wrong, wherever it stands", () => {
    expect(closestName("Sol Rng", [...SOL, "Sol Ring // Sol Ring"])).toBe(
      "Sol Ring"
    );
    expect(closestName("Sol Rng", SOL.toReversed())).toBe("Sol Ring");
    expect(closestName("Boot", ["Boot", "Boat"])).toBe("Boot");
  });

  it("is none when none is within a few letters, a partial name included", () => {
    expect(closestName("Sol", SOL)).toBeNull();
    expect(closestName("Sol Rng", [])).toBeNull();
  });

  it("is none when two different names are as close", () => {
    expect(closestName("Boot", ["Boat", "Bolt", "Soot"])).toBeNull();
    expect(closestName("Boot", ["Boat", "Bolt", "Boot"])).toBe("Boot");
  });
});
