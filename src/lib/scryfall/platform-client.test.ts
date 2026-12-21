/**
 * The browser's platform read (I-50 slice 1, for the export context of 2.1):
 * it sends each well-formed printing once, in requests of at most 250 ids
 * sent together, and rejects a failed or malformed answer instead of
 * guessing.
 *
 * MSW serves `GET /api/cards/platform` with the route's own answer over
 * in-memory printings (`platformRouteStandIn`).
 */
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { MAX_PLATFORM_IDS } from "@/lib/scryfall/platform-ids";
import { platformRouteStandIn } from "@/lib/scryfall/testing/platform-route-handler";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { fetchCardPlatforms, platformRequestIds } from "./platform-client";

/** The `n`th well-formed printing id. */
function printingId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const PRINTINGS = Array.from({ length: MAX_PLATFORM_IDS + 1 }, (_, n) =>
  aScryfallCard({ id: printingId(n), name: `Card ${n}`, layout: "split" })
);
const route = platformRouteStandIn(PRINTINGS);
const server = setupMsw(route.handler);

describe("platformRequestIds", () => {
  it("keeps each well-formed printing once, sorted, and drops absent and malformed ids", () => {
    expect(
      platformRequestIds([
        printingId(2),
        undefined,
        "not-a-scryfall-id",
        printingId(1),
        printingId(2),
      ])
    ).toEqual([printingId(1), printingId(2)]);
  });
});

describe("fetchCardPlatforms", () => {
  it("reads 251 printings in two requests sent together, 250 ids and 1", async () => {
    const before = route.requests.length;
    const ids = PRINTINGS.map((card) => card.id);

    const facts = await fetchCardPlatforms(ids);

    expect(
      route.requests
        .slice(before)
        .map((request) => request.length)
        .sort((left, right) => left - right)
    ).toEqual([1, MAX_PLATFORM_IDS]);
    expect(facts.map((info) => info.scryfallId).sort()).toEqual(
      [...ids].sort()
    );
    expect(facts[0]?.layout).toBe("split");
  });

  it("keeps whether the route read each printing's platform set codes", async () => {
    const teferi = aScryfallCard({ id: printingId(1), set: "dom" });
    const nexus = aScryfallCard({ id: printingId(2), set: "spg" });
    server.use(
      platformRouteStandIn(
        [teferi, nexus],
        [{ code: "dom", arena_code: "dar", mtgo_code: "dar" }]
      ).handler
    );

    expect(await fetchCardPlatforms([teferi.id, nexus.id])).toEqual([
      expect.objectContaining({
        scryfallId: teferi.id,
        platformSetCodes: "read",
        arenaSetCode: "dar",
      }),
      expect.objectContaining({
        scryfallId: nexus.id,
        platformSetCodes: "unread",
        arenaSetCode: null,
      }),
    ]);
  });

  it("returns the facts of the tokens the printings make beside the printings' own", async () => {
    const treasure = aScryfallCard({ id: printingId(7), name: "Treasure" });
    const tithe = {
      ...aScryfallCard({ id: printingId(1), name: "Smothering Tithe" }),
      all_parts: [{ id: treasure.id, component: "token", name: "Treasure" }],
    };
    server.use(platformRouteStandIn([tithe, treasure]).handler);

    const facts = await fetchCardPlatforms([tithe.id]);

    expect(facts.map((info) => info.scryfallId)).toEqual([
      tithe.id,
      treasure.id,
    ]);
    expect(facts[0]?.related).toEqual([
      { role: "piece", scryfallId: treasure.id, name: "Treasure" },
    ]);
  });

  it("sends no request for no printings", async () => {
    const before = route.requests.length;

    expect(await fetchCardPlatforms([])).toEqual([]);
    expect(route.requests).toHaveLength(before);
  });

  it("rejects when the route answers an error status", async () => {
    server.use(
      http.get("*/api/cards/platform", () =>
        HttpResponse.json({ error: "platform-unavailable" }, { status: 500 })
      )
    );

    await expect(fetchCardPlatforms([printingId(1)])).rejects.toThrow(
      "Platform read failed with HTTP 500"
    );
  });

  it("rejects an answer whose printings do not have the route's shape", async () => {
    server.use(
      http.get("*/api/cards/platform", () =>
        HttpResponse.json({
          cards: [{ scryfallId: printingId(1) }],
          missing: [],
        })
      )
    );

    await expect(fetchCardPlatforms([printingId(1)])).rejects.toThrow(
      "Platform read sent an unexpected answer"
    );
  });
});
