/** Solitary tests of the played deck's counts. */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { copiesWhere, countPlayedCards } from "./played-deck-counts";

describe("copiesWhere", () => {
  it("adds up the copies of the rows that pass, not the rows", () => {
    const rows = [
      aDeckCard({ id: "a", name: "Forest", quantity: 10 }),
      aDeckCard({ id: "b", name: "Forest", quantity: 7 }),
      aDeckCard({ id: "c", name: "Island", quantity: 5 }),
    ];

    expect(copiesWhere(rows, ({ name }) => name === "Forest")).toBe(17);
    expect(copiesWhere(rows, () => false)).toBe(0);
  });
});

describe("countPlayedCards", () => {
  it("counts each role's copies by the category the player filed them under", () => {
    const counts = countPlayedCards([
      aDeckCard({ id: "1", category: "creature", quantity: 1 }),
      aDeckCard({ id: "2", category: "ramp", quantity: 2 }),
      aDeckCard({ id: "3", category: "draw", quantity: 3 }),
      aDeckCard({ id: "4", category: "removal", quantity: 4 }),
      aDeckCard({ id: "5", category: "boardWipe", quantity: 5 }),
      aDeckCard({ id: "6", category: "artifact", quantity: 6 }),
    ]);

    expect(counts).toMatchObject({
      totalCards: 21,
      creatures: 1,
      ramp: 2,
      draw: 3,
      removal: 4,
      boardWipes: 5,
    });
  });

  it("counts lands by their card type, whatever their category, and not a spell with a land back (I-58 requirement 2.7)", () => {
    const { lands } = countPlayedCards([
      aDeckCard({
        id: "wilds",
        typeLine: "Land",
        category: "ramp",
        quantity: 2,
      }),
      aDeckCard({ id: "ritual", typeLine: "Instant", category: "land" }),
      aDeckCard({
        id: "smashing",
        typeLine: "Sorcery // Land",
        category: "land",
      }),
    ]);

    expect(lands).toBe(2);
  });

  it("counts the copies of the Game Changers", () => {
    const { gameChangersCount } = countPlayedCards([
      aDeckCard({ id: "study", isGameChanger: true, quantity: 3 }),
      aDeckCard({ id: "opt", isGameChanger: false }),
    ]);

    expect(gameChangersCount).toBe(3);
  });

  it("counts a card's mana symbols once per copy, half for each side of a two-colour hybrid", () => {
    const { colorDistribution } = countPlayedCards([
      aDeckCard({ id: "spell", manaCost: "{2}{U}{U}", quantity: 2 }),
      aDeckCard({ id: "keruga", manaCost: "{3}{G/U}", quantity: 1 }),
    ]);

    expect(colorDistribution).toEqual({ U: 4.5, G: 0.5 });
  });

  it("counts the colour identity of a card without a mana cost, colourless left out", () => {
    const { colorDistribution } = countPlayedCards([
      aDeckCard({
        id: "vision",
        manaCost: "",
        colorIdentity: ["U", "C"],
        category: "draw",
        quantity: 3,
      }),
    ]);

    expect(colorDistribution).toEqual({ U: 3 });
  });

  it("leaves the cards filed as lands out of the colours", () => {
    const { colorDistribution } = countPlayedCards([
      aDeckCard({
        id: "island",
        manaCost: "",
        colorIdentity: ["U"],
        category: "land",
        quantity: 9,
      }),
    ]);

    expect(colorDistribution).toEqual({});
  });
});
