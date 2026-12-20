import { describe, expect, it } from "vitest";
import { manaAbilityOf } from "./oracle-text";

describe("manaAbilityOf — reminder text", () => {
  it("reads no ability from a line that is only reminder text", () => {
    // A basic land's "({T}: Add {G}.)" is read from its land type, not its text (CR 305.6).
    expect(manaAbilityOf("({T}: Add {G}.)")).toBeUndefined();
  });

  it("reads the ability on a line after reminder text", () => {
    expect(
      manaAbilityOf(
        "Flying (This creature can't be blocked except by creatures with flying or reach.)\n{T}: Add {G}."
      )
    ).toEqual({
      produces: { kind: "colours", colours: ["G"] },
      dependsOnOpponents: false,
      out: 1,
      filters: false,
    });
  });

  it("removes each reminder text up to its own closing parenthesis", () => {
    expect(
      manaAbilityOf("(Reminder.) {T}: Add {U}. (Another reminder.)")
    ).toMatchObject({ produces: { kind: "colours", colours: ["U"] }, out: 1 });
  });

  it("keeps an unclosed parenthesis and the text after it", () => {
    expect(manaAbilityOf("{T}: Add {R}. (")).toMatchObject({
      produces: { kind: "colours", colours: ["R"] },
    });
    expect(manaAbilityOf("(no closing\n({T}: Add {R}.")).toMatchObject({
      produces: { kind: "colours", colours: ["R"] },
    });
  });
});

describe("manaAbilityOf — mana of any one color", () => {
  // Gilded Lotus' Oracle text, read 2026-12-20: each activation makes three mana of one colour,
  // and that colour can be any of the five (CR 106.1a).
  it("reads any colour, with the amount one activation makes", () => {
    expect(manaAbilityOf("{T}: Add three mana of any one color.")).toEqual({
      produces: { kind: "any" },
      dependsOnOpponents: false,
      out: 3,
      filters: false,
    });
  });

  // Oracle texts read 2026-12-20. Mana that costs the card, or that a Treasure makes, is not a
  // source the deck can count on every turn.
  it.each([
    [
      "Implements of Sacrifice",
      "{1}, {T}, Sacrifice this artifact: Add two mana of any one color.",
    ],
    [
      "Lotus Blossom",
      "{T}, Sacrifice this artifact: Add X mana of any one color, where X is the number of petal counters on this artifact.",
    ],
    [
      "Goldspan Dragon",
      'Treasures you control have "{T}, Sacrifice this artifact: Add two mana of any one color."',
    ],
  ])("reads no colour on %s, which asks for more than a tap", (_name, text) => {
    expect(manaAbilityOf(text)?.produces).toEqual({
      kind: "colours",
      colours: [],
    });
  });
});

describe("manaAbilityOf — mana that depends on the opponents' libraries (I-58 requirement 3.9)", () => {
  // Selvala, Explorer Returned's Oracle text as Scryfall prints it, read 2026-12-16.
  const SELVALA =
    "Parley — {T}: Each player reveals the top card of their library. For each nonland card revealed this way, add {G} and you gain 1 life. Then each player draws a card.";

  it("reads the mana of a parley ability as not checked, with no amount invented", () => {
    expect(manaAbilityOf(SELVALA)).toEqual({
      produces: { kind: "colours", colours: ["G"] },
      dependsOnOpponents: true,
      out: 0,
      filters: false,
    });
  });

  it("reads no ability from a reveal that adds no mana", () => {
    expect(
      manaAbilityOf(
        "{T}: Each player reveals the top card of their library. Then each player draws a card."
      )
    ).toBeUndefined();
  });
});
