// @vitest-environment node
/**
 * I-50 slice 1: the platform route lists the printings it could read and
 * refuses an empty, malformed or oversized id list before asking for cards.
 *
 * Sociable from the route's answer down: `platformResponse` runs the real
 * platform lookup over the in-memory card and set readers, which pass the
 * readers' shared contract (`testing/platform-reader-contract.ts`).
 */
import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { PlatformCardSource } from "@/lib/scryfall/card-platform";
import type { PlatformSetReader } from "@/lib/scryfall/card-platform-lookup";
import { MAX_PLATFORM_IDS } from "@/lib/scryfall/platform-ids";
import { platformResponse } from "@/lib/scryfall/platform-response";
import {
  inMemoryPlatformCards,
  inMemoryPlatformSets,
} from "@/lib/scryfall/testing/in-memory-platform-readers";

/** The `n`th well-formed printing id. */
function printingId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const DOMINARIA_CARD = aScryfallCard({
  id: "d0d0d0d0-e1f2-4a3b-8c4d-5e6f7a8b9c0d",
  name: "Llanowar Elves",
  oracle_id: "oracle-1",
  set: "dom",
  collector_number: "168",
  games: ["paper", "arena", "mtgo"],
  arena_id: 67001,
  artist: "Chris Rahn",
  layout: "normal",
  legalities: { brawl: "legal" },
});
const DOMINARIA_SET = { code: "dom", arena_code: "dar", mtgo_code: "dar" };
/** A well-formed id Scryfall has no printing for. */
const UNKNOWN_ID = printingId(404);

function platformUrl(ids: readonly string[]): URL {
  const url = new URL("http://localhost/api/cards/platform");
  for (const id of ids) url.searchParams.append("id", id);
  return url;
}

function readersHolding(...cards: PlatformCardSource[]) {
  return {
    cards: inMemoryPlatformCards(cards),
    sets: inMemoryPlatformSets([DOMINARIA_SET]),
  };
}

describe("platformResponse", () => {
  it("refuses an empty id list before reading a card", async () => {
    const readers = readersHolding(DOMINARIA_CARD);

    const response = await platformResponse(platformUrl([]), readers);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "missing-ids" });
    expect(readers.cards.asked).toEqual([]);
  });

  it("refuses more than 250 ids", async () => {
    const ids = Array.from({ length: MAX_PLATFORM_IDS + 1 }, (_, n) =>
      printingId(n)
    );
    const readers = readersHolding(DOMINARIA_CARD);

    const response = await platformResponse(platformUrl(ids), readers);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "too-many-ids" });
    expect(readers.cards.asked).toEqual([]);
  });

  it("refuses a malformed id with 400 before reading a card", async () => {
    const readers = readersHolding(DOMINARIA_CARD);

    const response = await platformResponse(
      platformUrl([DOMINARIA_CARD.id, "not-a-printing-id"]),
      readers
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid-id" });
    expect(readers.cards.asked).toEqual([]);
  });

  it("asks once for a printing named twice, in either letter case", async () => {
    const readers = readersHolding(DOMINARIA_CARD);

    const response = await platformResponse(
      platformUrl([
        DOMINARIA_CARD.id,
        DOMINARIA_CARD.id.toUpperCase(),
        DOMINARIA_CARD.id,
      ]),
      readers
    );

    expect(readers.cards.asked).toEqual([[DOMINARIA_CARD.id]]);
    expect((await response.json()).cards).toHaveLength(1);
  });

  it("accepts 250 distinct ids however often each is repeated", async () => {
    const ids = Array.from({ length: MAX_PLATFORM_IDS }, (_, n) =>
      printingId(n)
    );
    const readers = readersHolding(DOMINARIA_CARD);

    const response = await platformResponse(
      platformUrl([...ids, ids[0] ?? ""]),
      readers
    );

    expect(response.status).toBe(200);
    expect(readers.cards.asked[0]).toHaveLength(MAX_PLATFORM_IDS);
  });

  it("returns Dominaria's Arena code and lists a printing it could not read as missing", async () => {
    const response = await platformResponse(
      platformUrl([DOMINARIA_CARD.id, UNKNOWN_ID]),
      readersHolding(DOMINARIA_CARD)
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.cards).toHaveLength(1);
    expect(body.cards[0].arenaSetCode).toBe("dar");
    expect(body.cards[0].mtgoId).toBeNull();
    expect(body.missing).toEqual([UNKNOWN_ID]);
  });

  it("lists nothing as missing when every printing was read", async () => {
    const response = await platformResponse(
      platformUrl([DOMINARIA_CARD.id]),
      readersHolding(DOMINARIA_CARD)
    );

    expect(await response.json()).toMatchObject({ missing: [] });
  });

  it("answers 503 with Retry-After while Scryfall refuses the card reads", async () => {
    const readers = {
      cards: inMemoryPlatformCards([], { blockedForMs: 12_000 }),
      sets: inMemoryPlatformSets([DOMINARIA_SET]),
    };

    const response = await platformResponse(
      platformUrl([DOMINARIA_CARD.id]),
      readers
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("12");
    expect(await response.json()).toEqual({ error: "scryfall-unavailable" });
    expect(readers.sets.asked).toEqual([]);
  });

  it("answers 503 with Retry-After while Scryfall refuses the sets list", async () => {
    const response = await platformResponse(platformUrl([DOMINARIA_CARD.id]), {
      cards: inMemoryPlatformCards([DOMINARIA_CARD]),
      sets: inMemoryPlatformSets([], { blockedForMs: 2_500 }),
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("3");
  });

  it("reads every card in one call and every set in one call", async () => {
    const readers = readersHolding(DOMINARIA_CARD);

    await platformResponse(
      platformUrl([DOMINARIA_CARD.id, UNKNOWN_ID]),
      readers
    );

    expect(readers.cards.asked).toEqual([[DOMINARIA_CARD.id, UNKNOWN_ID]]);
    expect(readers.sets.asked).toEqual([["dom"]]);
  });
});

/** A related part of a printing, as Scryfall's `all_parts` lists it. */
function tokenPart(card: { readonly id: string; readonly name: string }) {
  return {
    object: "related_card",
    id: card.id,
    component: "token",
    name: card.name,
    type_line: "Token",
  };
}

const TREASURE = aScryfallCard({ id: printingId(7), name: "Treasure" });
const SOLDIER = aScryfallCard({ id: printingId(8), name: "Soldier" });
/** Smothering Tithe, which makes Treasure. */
const TITHE = {
  ...aScryfallCard({ id: printingId(1), name: "Smothering Tithe" }),
  all_parts: [tokenPart(TREASURE)],
};

describe("platformResponse, related printings", () => {
  it("answers the facts of the tokens the asked printings make, beside the asked printings", async () => {
    const response = await platformResponse(
      platformUrl([TITHE.id]),
      readersHolding(TITHE, TREASURE, SOLDIER)
    );

    const body = await response.json();
    expect(body.cards.map(idOf)).toEqual([TITHE.id]);
    expect(body.related.map(idOf)).toEqual([TREASURE.id]);
    expect(body.missing).toEqual([]);
  });

  it("reads again no related printing that was asked", async () => {
    const readers = readersHolding(TITHE, TREASURE);

    const response = await platformResponse(
      platformUrl([TITHE.id, TREASURE.id]),
      readers
    );

    expect(readers.cards.asked).toEqual([[TITHE.id, TREASURE.id]]);
    const body = await response.json();
    expect(body.cards.map(idOf)).toEqual([TITHE.id, TREASURE.id]);
    expect(body.related).toEqual([]);
  });

  it("reads the first 75 related printings, one Scryfall collection request", async () => {
    const tokens = Array.from({ length: 80 }, (_, n) =>
      aScryfallCard({ id: printingId(100 + n), name: `Token ${n}` })
    );
    const maker = { ...TITHE, all_parts: tokens.map(tokenPart) };
    const readers = readersHolding(maker, ...tokens);

    const response = await platformResponse(platformUrl([maker.id]), readers);

    const firstTokens = tokens.slice(0, 75).map((token) => token.id);
    expect(readers.cards.asked[1]).toEqual(firstTokens);
    expect((await response.json()).related.map(idOf)).toEqual(firstTokens);
  });

  it("still answers the asked printings when Scryfall refuses the related read", async () => {
    const readers = {
      cards: inMemoryPlatformCards([TITHE, TREASURE], {
        blockedForMs: 12_000,
        blockedFromRead: 2,
      }),
      sets: inMemoryPlatformSets([DOMINARIA_SET]),
    };

    const response = await platformResponse(
      platformUrl([TITHE.id, UNKNOWN_ID]),
      readers
    );

    expect(readers.cards.asked).toHaveLength(2);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      cards: [expect.objectContaining({ scryfallId: TITHE.id })],
      missing: [UNKNOWN_ID],
      related: [],
    });
  });

  // Scryfall's rate limit covers every request: once it refuses one, it refuses the next ones
  // for its wait too. The sets list is the asked printings' own, so it is read first.
  it("reads the sets list before the related printings, so a refused related read never refuses the answer", async () => {
    const cards = inMemoryPlatformCards([TITHE, TREASURE], {
      blockedForMs: 12_000,
      blockedFromRead: 2,
    });
    const held = inMemoryPlatformSets([DOMINARIA_SET]);
    const sets: PlatformSetReader = {
      read: (codes) =>
        cards.asked.length >= 2
          ? Promise.resolve({ kind: "blocked", retryAfterMs: 12_000 })
          : held.read(codes),
    };

    const response = await platformResponse(platformUrl([TITHE.id]), {
      cards,
      sets,
    });

    expect(response.status).toBe(200);
    expect((await response.json()).related).toEqual([]);
  });

  it("answers the related printings it found, and lists none of the others as missing", async () => {
    const maker = { ...TITHE, all_parts: [TREASURE, SOLDIER].map(tokenPart) };

    const response = await platformResponse(
      platformUrl([maker.id]),
      readersHolding(maker, SOLDIER)
    );

    const body = await response.json();
    expect(body.cards.map(idOf)).toEqual([maker.id]);
    expect(body.related.map(idOf)).toEqual([SOLDIER.id]);
    expect(body.missing).toEqual([]);
  });
});

function idOf(info: { readonly scryfallId: string }): string {
  return info.scryfallId;
}
