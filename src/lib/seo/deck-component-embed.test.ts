import { describe, expect, it } from "vitest";
import { createTranslator, type Messages } from "next-intl";
import { aDeckCard } from "@/test/builders/card";
import { testMessages, type TestLocale } from "@/test/intl-catalogs";
import {
  deckComponentEmbed,
  type ComponentEmbedDeck,
} from "./deck-component-embed";

/** Discord's cap on the payload, escapes included (I-46 source [2]). */
const PAYLOAD_BYTES = 3000;

const ATRAXA_IMAGE =
  "https://cards.scryfall.io/normal/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1599707796";
const URL = "https://magicaibuilder.app/deck/deck-1";

function deckMessages(locale: TestLocale) {
  const messages: Messages = testMessages(locale);
  return createTranslator({ locale, messages, namespace: "metadata.deck" });
}

/** The row of the deck's commander (CR 903.3). */
function aCommander(name: string, imageUri: string) {
  return {
    ...aDeckCard({ name, imageUri }),
    isCommander: true,
    isPartner: false,
  };
}

function aMainCard(name: string, quantity = 1) {
  return {
    ...aDeckCard({ name, quantity }),
    isCommander: false,
    isPartner: false,
  };
}

function aPublicDeck(
  overrides: Partial<ComponentEmbedDeck> = {}
): ComponentEmbedDeck {
  return {
    name: "Superfriends",
    author: "Kael",
    format: "commander",
    targetBracket: 3,
    updatedAt: "2026-12-01T10:00:00.000Z",
    cards: [
      aCommander("Atraxa, Praetors' Voice", ATRAXA_IMAGE),
      aMainCard("Forest", 99),
    ],
    ...overrides,
  };
}

function parsed(payload: string | null) {
  expect(payload).not.toBeNull();
  return JSON.parse(payload ?? "null");
}

const utf8 = new TextEncoder();

describe("deckComponentEmbed", () => {
  it("builds one accent-coloured container with the byline, the commander's image, the lines and an Open deck button", () => {
    const payload = parsed(
      deckComponentEmbed({
        deck: aPublicDeck(),
        url: URL,
        t: deckMessages("en"),
      })
    );

    expect(payload).toEqual({
      component: {
        type: 17,
        accent_color: 0x7c3aed,
        components: [
          {
            type: 9,
            components: [{ type: 10, content: "## Superfriends\nby Kael" }],
            accessory: { type: 11, media: { url: ATRAXA_IMAGE } },
          },
          {
            type: 10,
            content: "Target bracket 3\n100 cards\nUpdated <t:1796119200:D>",
          },
          {
            type: 1,
            components: [{ type: 2, style: 5, label: "Open deck", url: URL }],
          },
        ],
      },
    });
  });

  it("writes its lines in the reader's language", () => {
    const payload = parsed(
      deckComponentEmbed({
        deck: aPublicDeck(),
        url: URL,
        t: deckMessages("fr"),
      })
    );

    expect(payload.component.components[1].content).toBe(
      "Bracket cible 3\n100 cartes\nMis à jour <t:1796119200:D>"
    );
  });

  it("emits nothing for a private deck", () => {
    expect(
      deckComponentEmbed({
        deck: aPublicDeck({ isPublic: false }),
        url: URL,
        t: deckMessages("en"),
      })
    ).toBeNull();
  });

  it("keeps the byline as plain text when the deck has no commander image", () => {
    const payload = parsed(
      deckComponentEmbed({
        deck: aPublicDeck({ cards: [aMainCard("Forest", 100)] }),
        url: URL,
        t: deckMessages("en"),
      })
    );

    expect(payload.component.components[0]).toEqual({
      type: 10,
      content: "## Superfriends\nby Kael",
    });
  });

  it("counts the main deck and the commander, never the sideboard or the maybeboard", () => {
    const payload = parsed(
      deckComponentEmbed({
        deck: aPublicDeck({
          updatedAt: "not a date",
          cards: [
            aCommander("Atraxa, Praetors' Voice", ATRAXA_IMAGE),
            aMainCard("Forest", 99),
            { ...aMainCard("Island", 5), zone: "maybeboard" },
            { ...aMainCard("Swamp", 3), zone: "sideboard" },
          ],
        }),
        url: URL,
        t: deckMessages("en"),
      })
    );

    expect(payload.component.components[1].content).toBe(
      "Target bracket 3\n100 cards"
    );
  });

  it("drops the update line when the stored date is unreadable", () => {
    const payload = parsed(
      deckComponentEmbed({
        deck: aPublicDeck({ updatedAt: "not a date" }),
        url: URL,
        t: deckMessages("en"),
      })
    );

    expect(payload.component.components[1].content).toBe(
      "Target bracket 3\n100 cards"
    );
  });

  it("escapes Discord markdown in the deck's name so it prints as typed", () => {
    const payload = parsed(
      deckComponentEmbed({
        deck: aPublicDeck({ name: "*Bold* _deck_" }),
        url: URL,
        t: deckMessages("en"),
      })
    );

    expect(payload.component.components[0].components[0].content).toBe(
      "## \\*Bold\\* \\_deck\\_\nby Kael"
    );
  });

  it("holds no raw <, > or & so the inline script cannot be closed", () => {
    const payload = deckComponentEmbed({
      deck: aPublicDeck({ name: "</script><!-- & more" }),
      url: URL,
      t: deckMessages("en"),
    });

    expect(payload).not.toMatch(/[<>&]/);
  });

  it("stays within 3,000 bytes, escapes included, for a very long name and author", () => {
    const payload = deckComponentEmbed({
      deck: aPublicDeck({ name: "<".repeat(3000), author: "é".repeat(3000) }),
      url: URL,
      t: deckMessages("en"),
    });

    expect(utf8.encode(payload ?? "").length).toBeLessThanOrEqual(
      PAYLOAD_BYTES
    );
    expect(
      parsed(payload).component.components[0].components[0].content
    ).toMatch(/^## <+…\nby é+…$/);
  });
});

// Brackets are Commander's (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
describe("deckComponentEmbed of a deck without brackets", () => {
  it("leaves the bracket line out", () => {
    const payload = parsed(
      deckComponentEmbed({
        deck: aPublicDeck({ format: "modern" }),
        url: URL,
        t: deckMessages("en"),
      })
    );

    expect(payload.component.components[1].content).toBe(
      "100 cards\nUpdated <t:1796119200:D>"
    );
  });
});
