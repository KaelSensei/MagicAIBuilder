/**
 * I-50 slice 1: the platform facts an export needs, without inventing an
 * Arena code from the Scryfall set code.
 */
import { describe, expect, it } from "vitest";
import { cardPlatformInfo, rememberSetCodes } from "./card-platform";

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
      arenaSetCode: "dar",
      mtgoSetCode: "dar",
      brawlLegal: true,
      artist: "Adam Paquette",
      layout: "normal",
    });
  });

  it("does not treat a missing Arena id as zero, or a missing Brawl legality as illegal", () => {
    const info = cardPlatformInfo(
      { ...DOMINARIA, arena_id: undefined, legalities: {} },
      DOM_SET
    );
    expect(info).toMatchObject({ kind: "known", arenaId: null, brawlLegal: null });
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

  it("refuses a card with no Scryfall id", () => {
    expect(cardPlatformInfo({ ...DOMINARIA, id: "" }, DOM_SET)).toEqual({
      kind: "rejected",
      reason: "missing-id",
    });
  });
});

describe("rememberSetCodes", () => {
  it("asks the source once inside 24 hours and again after it expires", async () => {
    let now = 0;
    let calls = 0;
    const lookup = rememberSetCodes(async (code) => {
      calls += 1;
      return { code, arena_code: "dar", mtgo_code: "dar" };
    }, () => now);

    expect(await lookup("dom")).toEqual({ code: "dom", arena_code: "dar", mtgo_code: "dar" });
    now = 23 * 60 * 60 * 1000;
    expect(await lookup("dom")).toEqual({ code: "dom", arena_code: "dar", mtgo_code: "dar" });
    expect(calls).toBe(1);

    now = 24 * 60 * 60 * 1000;
    await lookup("dom");
    expect(calls).toBe(2);
  });

  it("does not remember a set the source could not find", async () => {
    let calls = 0;
    const lookup = rememberSetCodes(async () => {
      calls += 1;
      return null;
    }, () => 0);

    expect(await lookup("zzz")).toBeNull();
    expect(await lookup("zzz")).toBeNull();
    expect(calls).toBe(2);
  });
});
