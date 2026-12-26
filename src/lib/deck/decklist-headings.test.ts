/**
 * Solitary tests of the headings a decklist can hold, a pure policy both parsers read
 * (`parseTextDecklist` for a pasted text, `parsePlainTextDecklist` for a site's). The French words
 * are those the site shows and prints: a French player who copies them back had each one taken for
 * a card, and the first for the partner.
 */
import { describe, expect, it } from "vitest";
import enBuilder from "@/messages/en/builder.json";
import enDeck from "@/messages/en/deck.json";
import frBuilder from "@/messages/fr/builder.json";
import frDeck from "@/messages/fr/deck.json";
import { sectionAfterHeading } from "./decklist-headings";

describe("sectionAfterHeading", () => {
  it.each([
    ["Commander", "commander"],
    ["Commandant", "commander"],
    ["Commandants (2)", "commander"],
    ["Partenaire", "partner"],
    ["Compagnon", "companion"],
    ["Deck", "main"],
    ["99", "main"],
    ["Deck principal", "main"],
    ["Principal", "main"],
    ["Sideboard", "sideboard"],
    ["Réserve", "sideboard"],
    ["Considering", "maybeboard"],
    ["À considérer", "maybeboard"],
    ["Maybeboard", "maybeboard"],
    ["Rampe", "main"],
    ["Accélération de mana (10)", "main"],
  ])("%s opens the %s section", (heading, section) => {
    expect(sectionAfterHeading(heading, "main")).toBe(section);
  });

  it.each([
    ["RÉSERVE", "in capitals"],
    ["Reserve", "without its accent"],
    ["Re\u0301serve", "with a combining accent"],
    ["Réserve:", "with a colon"],
    ["Réserve\u00a0:", "with French spacing before the colon"],
    ["Réserve (15)", "with its count"],
    ["Réserve (15) :", "with its count and a colon"],
    ["  Réserve ", "with spaces around it"],
  ])("reads %s, %s", (heading) => {
    expect(sectionAfterHeading(heading, "main")).toBe("sideboard");
  });

  it.each([
    ["English", enBuilder],
    ["French", frBuilder],
  ])(
    "reads every category the site shows, in %s",
    (_, { categories: { commander, companion, ...groups } }) => {
      expect(sectionAfterHeading(commander, "main")).toBe("commander");
      expect(sectionAfterHeading(companion, "main")).toBe("companion");
      for (const heading of Object.values(groups)) {
        expect([heading, sectionAfterHeading(heading, "commander")]).toEqual([
          heading,
          "main",
        ]);
      }
    }
  );

  it.each([
    ["English", enDeck],
    ["French", frDeck],
  ])(
    "reads the places the import names, in %s",
    (
      _,
      {
        import: {
          offers: { place },
        },
      }
    ) => {
      const read = Object.values(place).map((heading) =>
        sectionAfterHeading(heading, "sideboard")
      );

      expect(new Set(read)).toEqual(
        new Set([
          "commander",
          "partner",
          "companion",
          "main",
          "sideboard",
          "maybeboard",
        ])
      );
    }
  );

  it.each([
    ["commander", "main"],
    ["partner", "main"],
    ["companion", "main"],
    ["main", "main"],
    ["sideboard", "sideboard"],
    ["maybeboard", "maybeboard"],
  ] as const)(
    "a card type under the %s heading files its cards in %s",
    (section, expected) => {
      expect(sectionAfterHeading("Terrains (37)", section)).toBe(expected);
    }
  );

  it.each(["Battle", "Battles", "Bataille", "Batailles"])(
    "reads the card type %s, which the site has no category for",
    (heading) => {
      expect(sectionAfterHeading(heading, "commander")).toBe("main");
    }
  );

  it.each([
    "1 Commandant",
    "Terrain Generator",
    "Commander's Sphere",
    "Réserve du dragon",
    "Creature Bond",
    "Ritual",
    "Land Tax",
    "Sol Ring (1)",
    "Side:board",
    "Side(2)board",
    "",
    "(3)",
  ])("takes %j for a card, not a heading", (line) => {
    expect(sectionAfterHeading(line, "main")).toBeNull();
  });
});
