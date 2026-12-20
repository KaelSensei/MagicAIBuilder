import { describe, expect, it } from "vitest";
import {
  withCurrentCommanderStatus,
  withPreviousCommanderStatus,
} from "./commander-card-status";

// Card moves: the announcements of `commander-rules-versions.ts`, whose test holds their sources.

const NEITHER = { isGameChanger: false, isBanned: false };

function statusOf(
  name: string,
  stored: { isGameChanger: boolean; isBanned?: boolean },
  format = "commander"
) {
  const { cards } = withCurrentCommanderStatus({
    format,
    cards: [{ name, ...stored }],
  });
  return cards[0];
}

describe("a stored card's status under today's Commander rules (I-48 slice 2)", () => {
  it("makes Farewell a Game Changer in a deck saved before 9 February 2026", () => {
    expect(statusOf("Farewell", NEITHER)).toMatchObject({
      isGameChanger: true,
    });
  });

  it("drops Food Chain, a Game Changer from April to October 2025 only", () => {
    expect(
      statusOf("Food Chain", { isGameChanger: true, isBanned: false })
    ).toMatchObject(NEITHER);
  });

  it("turns a card stored as banned into the Game Changer it became", () => {
    expect(
      statusOf("Griselbrand", { isGameChanger: false, isBanned: true })
    ).toMatchObject({ isGameChanger: true, isBanned: false });
  });

  it("no longer calls Lutri banned, since only the companion slot refuses it", () => {
    expect(
      statusOf("Lutri, the Spellchaser", {
        isGameChanger: false,
        isBanned: true,
      })
    ).toMatchObject(NEITHER);
  });

  it("keeps the stored status of a card no announcement moved", () => {
    const newerThanThisBuild = { isGameChanger: true, isBanned: true };

    expect(statusOf("Sol Ring", newerThanThisBuild)).toMatchObject(
      newerThanThisBuild
    );
    expect(statusOf("Arcane Signet", NEITHER)).toMatchObject(NEITHER);
  });

  it("marks a Game Changer and a banned card that were saved without their mark", () => {
    expect(statusOf("Rhystic Study", NEITHER)).toMatchObject({
      isGameChanger: true,
      isBanned: false,
    });
    expect(statusOf("Balance", NEITHER)).toMatchObject({
      isGameChanger: false,
      isBanned: true,
    });
  });

  it("finds a double-faced or flip card, which the lists name by its front", () => {
    expect(
      statusOf("Tergrid, God of Fright // Tergrid's Lantern", NEITHER)
    ).toMatchObject({ isGameChanger: true });
    expect(
      statusOf("Erayo, Soratami Ascendant // Erayo's Essence", NEITHER)
    ).toMatchObject({ isBanned: true });
  });

  it("leaves the decks of other formats alone", () => {
    expect(
      statusOf("Biorhythm", { isGameChanger: false, isBanned: true }, "legacy")
    ).toMatchObject({ isGameChanger: false, isBanned: true });
  });

  it("adds no banned status to a row read without one", () => {
    expect(statusOf("Farewell", { isGameChanger: false })).toEqual({
      name: "Farewell",
      isGameChanger: true,
    });
  });

  it("keeps the deck's other fields and its card order", () => {
    const deck = {
      id: "deck-1",
      format: "commander",
      cards: [
        { name: "Sol Ring", ...NEITHER },
        { name: "Farewell", ...NEITHER },
      ],
    };

    expect(withCurrentCommanderStatus(deck)).toEqual({
      ...deck,
      cards: [deck.cards[0], { ...deck.cards[1], isGameChanger: true }],
    });
  });
});

describe("a stored card's status just before the newest announcement (I-48 slice 5)", () => {
  const before = (name: string, stored: typeof NEITHER) =>
    withPreviousCommanderStatus({
      format: "commander",
      cards: [{ name, ...stored }],
    }).cards[0];

  it("takes back what the announcement of 14 December 2026 did", () => {
    const gameChanger = { isGameChanger: true, isBanned: false };

    expect(before("Mana Drain", gameChanger)).toMatchObject(NEITHER);
    expect(before("Griselbrand", gameChanger)).toMatchObject({
      isGameChanger: false,
      isBanned: true,
    });
  });

  it("keeps what older announcements did, and the cards none moved", () => {
    const gameChanger = { isGameChanger: true, isBanned: false };

    expect(before("Food Chain", gameChanger)).toMatchObject(NEITHER);
    expect(before("Seedborn Muse", NEITHER)).toMatchObject(gameChanger);
    expect(before("Rhystic Study", gameChanger)).toMatchObject(gameChanger);
  });
});
