/**
 * I-50 slice 1: the platform route lists the printings it could read and
 * refuses an empty or oversized id list before asking for cards.
 */
import { describe, expect, it, vi } from "vitest";
import { MAX_PLATFORM_IDS, platformResponse } from "@/lib/scryfall/platform-response";

const DOMINARIA = {
  id: "dom-card",
  oracle_id: "oracle-1",
  set: "dom",
  collector_number: "1",
  games: ["paper", "arena"],
  arena_id: 67001,
  artist: "Adam Paquette",
  layout: "normal",
  legalities: { brawl: "legal" },
};

describe("platformResponse", () => {
  it("refuses an empty id list before reading a card", async () => {
    const loadCard = vi.fn();
    const response = await platformResponse(
      new URL("http://localhost/api/cards/platform"),
      loadCard,
      async () => null
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "missing-ids" });
    expect(loadCard).not.toHaveBeenCalled();
  });

  it("refuses more than 250 ids", async () => {
    const ids = Array.from({ length: MAX_PLATFORM_IDS + 1 }, (_, index) => `id-${index}`);
    const url = new URL("http://localhost/api/cards/platform");
    for (const id of ids) url.searchParams.append("id", id);
    const loadCard = vi.fn();
    const response = await platformResponse(url, loadCard, async () => null);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "too-many-ids" });
    expect(loadCard).not.toHaveBeenCalled();
  });

  it("returns Dominaria's Arena code and skips a printing it could not read", async () => {
    const url = new URL("http://localhost/api/cards/platform?id=dom-card&id=missing");
    const response = await platformResponse(
      url,
      async (id) => (id === "dom-card" ? DOMINARIA : null),
      async () => ({ code: "dom", arena_code: "dar", mtgo_code: "dar" })
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.cards).toHaveLength(1);
    expect(body.cards[0].arenaSetCode).toBe("dar");
    expect(body.cards[0].mtgoId).toBeNull();
  });
});
