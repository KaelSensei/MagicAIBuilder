import { describe, expect, it } from "vitest";
import { deckImagePath, deckImageVersion } from "./deck-image";

/** A public deck as the deck page receives it, reduced to what the image prints. */
const DECK = {
  name: "Atraxa Superfriends",
  format: "commander",
  targetBracket: 3,
  user: { name: "Kael", username: "kael" },
  cards: [
    {
      name: "Atraxa, Praetors' Voice",
      quantity: 1,
      colorIdentity: ["G", "W", "U", "B"],
      isCommander: true,
      isPartner: false,
    },
    {
      name: "Forest",
      quantity: 99,
      colorIdentity: [],
      isCommander: false,
      isPartner: false,
    },
  ],
};

describe("deckImageVersion", () => {
  it("is the same for the same printed content", () => {
    expect(deckImageVersion(DECK, null)).toBe(
      deckImageVersion(structuredClone(DECK), null)
    );
  });

  it("changes when the deck is renamed", () => {
    expect(deckImageVersion({ ...DECK, name: "Atraxa Infect" }, null)).not.toBe(
      deckImageVersion(DECK, null)
    );
  });

  it("changes when the commander changes", () => {
    const [commander, ...rest] = DECK.cards;
    const swapped = {
      ...DECK,
      cards: [{ ...commander, name: "Tymna the Weaver" }, ...rest],
    };

    expect(deckImageVersion(swapped, null)).not.toBe(
      deckImageVersion(DECK, null)
    );
  });

  it("changes when the card count changes", () => {
    const [commander, forest] = DECK.cards;
    const smaller = {
      ...DECK,
      cards: [commander, { ...forest, quantity: 98 }],
    };

    expect(deckImageVersion(smaller, null)).not.toBe(
      deckImageVersion(DECK, null)
    );
  });

  it("changes when the author's display name changes", () => {
    const renamed = { ...DECK, user: { name: "Kael S.", username: "kael" } };

    expect(deckImageVersion(renamed, null)).not.toBe(
      deckImageVersion(DECK, null)
    );
  });

  it("changes when the author sets another target bracket", () => {
    expect(deckImageVersion({ ...DECK, targetBracket: 4 }, null)).not.toBe(
      deckImageVersion(DECK, null)
    );
  });

  it("ignores the bracket of a format that has none, which the image does not print", () => {
    const modern = { ...DECK, format: "modern" };

    expect(deckImageVersion({ ...modern, targetBracket: 4 }, null)).toBe(
      deckImageVersion(modern, null)
    );
  });

  it("changes when the fork's credit appears, is renamed or loses its author", () => {
    const credits = [
      null,
      { name: "Turbo Naus", author: "Alex" },
      { name: "Turbo Naus 2", author: "Alex" },
      { name: "Turbo Naus", author: null },
    ];

    const tokens = credits.map((credit) => deckImageVersion(DECK, credit));

    expect(new Set(tokens).size).toBe(credits.length);
  });

  it("keeps the token of an unchanged deck from release to release (pinned)", () => {
    // A chat app caches the preview by URL: a new token for the same deck
    // makes every shared link fetch its image again. The pinned value changed
    // once, when the image began to print the target bracket (I-36 3.1).
    expect(deckImageVersion(DECK, null)).toBe("169ayco");
  });

  it("ignores the order the commander's colour identity is stored in", () => {
    const [commander, forest] = DECK.cards;
    const reordered = {
      ...DECK,
      cards: [{ ...commander, colorIdentity: ["U", "B", "W", "G"] }, forest],
    };

    expect(deckImageVersion(reordered, null)).toBe(
      deckImageVersion(DECK, null)
    );
  });

  it("falls back to the username when the display name is blank", () => {
    const blank = { ...DECK, user: { name: "  ", username: "kael" } };
    const unnamed = { ...DECK, user: { name: null, username: "kael" } };

    expect(deckImageVersion(blank, null)).toBe(deckImageVersion(unnamed, null));
    expect(deckImageVersion(blank, null)).not.toBe(
      deckImageVersion({ ...DECK, user: null }, null)
    );
  });

  it("ignores a non-commander swap the image does not print", () => {
    const [commander, forest] = DECK.cards;
    const swapped = {
      ...DECK,
      cards: [commander, { ...forest, name: "Island" }],
    };

    expect(deckImageVersion(swapped, null)).toBe(deckImageVersion(DECK, null));
  });
});

describe("deckImagePath", () => {
  it("puts the version in the query string of the deck's image path", () => {
    expect(deckImagePath("deck 1", "abc123")).toBe(
      "/og/deck/deck%201?v=abc123"
    );
  });
});
