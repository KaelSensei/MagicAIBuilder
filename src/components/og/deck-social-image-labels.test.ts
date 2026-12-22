import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import type { DeckImage } from "@/lib/deck/social-image";
import deck from "@/messages/en/deck.json";
import { deckSocialImageLabels } from "./deck-social-image-labels";

/** The words around a deck's stored data on its image, from the real catalog. */

const messages: Messages = { deck };
const t = createTranslator({
  locale: "en",
  messages,
  namespace: "deck.socialImage",
});

const DECK: DeckImage = {
  name: "Turbo Naus, faster",
  commanders: ["Tymna the Weaver"],
  colorIdentity: ["W", "B"],
  cardCount: 100,
  author: "Kael",
  targetBracket: 4,
  forkedFrom: { name: "Turbo Naus", author: "Alex" },
};

describe("deckSocialImageLabels", () => {
  it("names the author, the card count, the target bracket and the original of a fork", () => {
    expect(deckSocialImageLabels(DECK, t)).toEqual({
      byAuthor: "by Kael",
      facts: ["100 cards", "Target bracket 4"],
      forkedFrom: "Forked from Turbo Naus by Alex",
    });
  });

  it("names the original alone when it has no author to name", () => {
    const orphan = {
      ...DECK,
      forkedFrom: { name: "Turbo Naus", author: null },
    };

    expect(deckSocialImageLabels(orphan, t).forkedFrom).toBe(
      "Forked from Turbo Naus"
    );
  });

  it("says nothing of an author, a bracket or an original the deck does not have", () => {
    const bare = {
      ...DECK,
      author: null,
      targetBracket: null,
      forkedFrom: null,
    };

    expect(deckSocialImageLabels(bare, t)).toEqual({
      byAuthor: null,
      facts: ["100 cards"],
      forkedFrom: null,
    });
  });
});
