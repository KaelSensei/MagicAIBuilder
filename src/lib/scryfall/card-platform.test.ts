/**
 * I-50 slice 1: the platform facts an export needs, without inventing an
 * Arena code from the Scryfall set code, and saying whether the set's codes
 * were read: a null Arena code means "the set has none" only once they were.
 */
import { describe, expect, it } from "vitest";
import { cardPlatformInfo } from "./card-platform";

const DOMINARIA = {
  id: "dom-card",
  oracle_id: "oracle-1",
  set: "dom",
  collector_number: "1",
  games: ["paper", "arena", "astral"],
  arena_id: 67001,
  artist: "Adam Paquette",
  layout: "normal",
  legalities: { brawl: "legal" },
  image_uris: {
    jpeg: "https://cards.scryfall.io/normal/front/d/0/dom-card.jpg?1",
  },
};

const DOM_SET = { code: "dom", arena_code: "dar", mtgo_code: "dar" };

describe("cardPlatformInfo", () => {
  it("uses the set's Arena and MTGO codes, and drops a game Scryfall does not play", () => {
    expect(cardPlatformInfo(DOMINARIA, DOM_SET)).toEqual({
      kind: "known",
      scryfallId: "dom-card",
      oracleId: "oracle-1",
      setCode: "dom",
      collectorNumber: "1",
      games: ["paper", "arena"],
      arenaId: 67001,
      mtgoId: null,
      platformSetCodes: "read",
      arenaSetCode: "dar",
      mtgoSetCode: "dar",
      brawlLegal: true,
      artist: "Adam Paquette",
      layout: "normal",
      pictures: [
        {
          imageUrl: "https://cards.scryfall.io/normal/front/d/0/dom-card.jpg?1",
          artist: "Adam Paquette",
        },
      ],
      related: [],
    });
  });

  it("does not treat a missing Arena id as zero, or a missing Brawl legality as illegal", () => {
    const info = cardPlatformInfo(
      { ...DOMINARIA, arena_id: undefined, legalities: {} },
      DOM_SET
    );
    expect(info).toMatchObject({
      kind: "known",
      arenaId: null,
      brawlLegal: null,
    });
  });

  it("does not copy the Scryfall set code into the Arena code when the set is unknown", () => {
    const info = cardPlatformInfo(DOMINARIA, null);
    expect(info).toMatchObject({
      kind: "known",
      setCode: "dom",
      arenaSetCode: null,
      mtgoSetCode: null,
    });
  });

  it("says the platform set codes were not read when the set could not be loaded", () => {
    expect(cardPlatformInfo(DOMINARIA, null)).toMatchObject({
      platformSetCodes: "unread",
      arenaSetCode: null,
    });
  });

  it("says the platform set codes were read when the set has no Arena code", () => {
    const set = { code: "dom", arena_code: null, mtgo_code: null };

    expect(cardPlatformInfo(DOMINARIA, set)).toMatchObject({
      platformSetCodes: "read",
      arenaSetCode: null,
    });
  });

  it("says the platform set codes were not read when the set loaded is another one", () => {
    const otherSet = { code: "m10", arena_code: null, mtgo_code: "m10" };

    expect(cardPlatformInfo(DOMINARIA, otherSet)).toMatchObject({
      platformSetCodes: "unread",
      mtgoSetCode: null,
    });
  });

  it("refuses a card with no Scryfall id", () => {
    expect(cardPlatformInfo({ ...DOMINARIA, id: "" }, DOM_SET)).toEqual({
      kind: "rejected",
      reason: "missing-id",
    });
  });
});
