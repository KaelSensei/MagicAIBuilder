import { describe, expect, it } from "vitest";
import { createTranslator, type Messages } from "next-intl";
import { aDeckCard } from "@/test/builders/card";
import { testMessages, type TestLocale } from "@/test/intl-catalogs";
import { deckPreviewDescription } from "./deck-preview-description";

/** A main-deck row of a stored deck, with no command-zone flag. */
function aMainCard(name: string, quantity = 1) {
  return {
    ...aDeckCard({ name, quantity }),
    isCommander: false,
    isPartner: false,
  };
}

/** The row of the deck's commander (CR 903.3). */
function aCommander(name: string) {
  return { ...aDeckCard({ name }), isCommander: true, isPartner: false };
}

/** The row of the commander's partner: a second commander (CR 702.124a). */
function aPartner(name: string) {
  return { ...aDeckCard({ name }), isCommander: true, isPartner: true };
}

/**
 * The deck page's `metadata.deck` translator, on the real catalogs. Typed with
 * the app's `Messages`, as `getTranslations` types the page's own.
 */
function deckMessages(locale: TestLocale) {
  const messages: Messages = testMessages(locale);
  return createTranslator({ locale, messages, namespace: "metadata.deck" });
}

const ATRAXA = "Atraxa, Praetors' Voice";

describe("deckPreviewDescription", () => {
  it("names the commander, counts the cards and labels the bracket as the deck's target", () => {
    const description = deckPreviewDescription(
      {
        cards: [aCommander(ATRAXA), aMainCard("Forest", 30)],
        format: "commander",
        targetBracket: 3,
      },
      deckMessages("en")
    );

    expect(description).toBe(
      "Commander: Atraxa, Praetors' Voice · 31 cards · Target bracket 3"
    );
  });

  it("counts the main deck and the commander, never the sideboard or the maybeboard", () => {
    const description = deckPreviewDescription(
      {
        cards: [
          aCommander(ATRAXA),
          aMainCard("Forest", 99),
          { ...aMainCard("Island", 5), zone: "maybeboard" },
          { ...aMainCard("Swamp", 3), zone: "sideboard" },
        ],
        format: "commander",
        targetBracket: 3,
      },
      deckMessages("en")
    );

    expect(description).toBe(
      "Commander: Atraxa, Praetors' Voice · 100 cards · Target bracket 3"
    );
  });

  it("names both partners, the commander first whatever the row order", () => {
    const description = deckPreviewDescription(
      {
        cards: [
          aPartner("Thrasios, Triton Hero"),
          aCommander("Tymna the Weaver"),
        ],
        format: "commander",
        targetBracket: 4,
      },
      deckMessages("en")
    );

    expect(description).toBe(
      "Commanders: Tymna the Weaver and Thrasios, Triton Hero · 2 cards · Target bracket 4"
    );
  });

  it("describes partners, the card count and the target bracket in French", () => {
    const description = deckPreviewDescription(
      {
        cards: [
          aCommander("Tymna the Weaver"),
          aPartner("Thrasios, Triton Hero"),
          aMainCard("Forêt", 98),
        ],
        format: "commander",
        targetBracket: 4,
      },
      deckMessages("fr")
    );

    expect(description).toBe(
      "Commandants : Tymna the Weaver et Thrasios, Triton Hero · 100 cartes · Bracket cible 4"
    );
  });

  it("says a deck with no commander has none, and counts one card in the singular", () => {
    const description = deckPreviewDescription(
      { cards: [aMainCard("Sol Ring")], format: "commander", targetBracket: 2 },
      deckMessages("en")
    );

    expect(description).toBe("No commander · 1 card · Target bracket 2");
  });

  it("names a partner stored without a commander as the deck's commander", () => {
    const description = deckPreviewDescription(
      {
        cards: [aPartner("Thrasios, Triton Hero")],
        format: "commander",
        targetBracket: 3,
      },
      deckMessages("en")
    );

    expect(description).toBe(
      "Commander: Thrasios, Triton Hero · 1 card · Target bracket 3"
    );
  });

  it("cuts a long partner pair, not the card count or the bracket, to fit 350 bytes", () => {
    const first = "é".repeat(100); // 200 UTF-8 bytes
    const second = "è".repeat(100);

    const description = deckPreviewDescription(
      {
        cards: [aCommander(first), aPartner(second)],
        format: "commander",
        targetBracket: 3,
      },
      deckMessages("en")
    );

    expect(new TextEncoder().encode(description).length).toBeLessThanOrEqual(
      350
    );
    expect(description).toMatch(
      /^Commanders: é+ and è+… · 2 cards · Target bracket 3$/
    );
  });
});
