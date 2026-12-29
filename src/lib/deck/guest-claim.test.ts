/**
 * The idempotency key a guest-deck claim sends. The server stores it on the
 * saved deck, so a retry sent after a release must send the same key.
 *
 * The claim goes through the real deck API client; only `fetch`, the HTTP
 * boundary, is replaced. It answers 503, so the claim fails before it would
 * forget the browser copy.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { aDeckCard } from "@/test/builders/card";
import { claimGuestDeck } from "./guest-claim";
import type { Deck } from "./types";

/** A guest deck whose name holds a character outside the BMP. */
const DRAGONS: Deck = {
  id: "guest",
  name: "Dragons 🐉",
  commander: null,
  partner: null,
  companion: null,
  pairingType: "none",
  cards: [],
  maybeboard: [],
  format: "commander",
  cardRowCount: 0,
  targetBracket: 3,
  manualBracket: null,
  budget: null,
  description: "",
  tags: [],
  shareToken: null,
  shareEnabled: false,
  isPublic: false,
  isAIGenerated: false,
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
  updatedAt: new Date("2026-11-01T00:00:00.000Z"),
};

/**
 * Claims `deck` once and reads the key its request carried.
 *
 * @param deck - the guest deck to claim
 * @returns the `Idempotency-Key` header of the claim request, or null
 */
async function keySentToClaim(deck: Deck): Promise<string | null> {
  return (await claimSent(deck)).headers.get("Idempotency-Key");
}

/** Claims `deck` once and gives back the request that claim sent. */
async function claimSent(deck: Deck): Promise<Request> {
  const fetchStub = vi.fn<typeof fetch>(
    async () => new Response(null, { status: 503 })
  );
  vi.stubGlobal("fetch", fetchStub);

  await claimGuestDeck(deck);

  const [, init] = fetchStub.mock.calls[0] ?? [];
  return new Request("http://localhost/api/decks", init);
}

describe("claimGuestDeck — idempotency key", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the same key for a deck named with an emoji from release to release (pinned)", async () => {
    expect(await keySentToClaim(DRAGONS)).toBe("guest-claim-0anmy1qga1r");
  });

  it("sends another key once the deck changes", async () => {
    const renamed = { ...DRAGONS, name: "Dragons 🐲" };

    expect(await keySentToClaim(renamed)).not.toBe(
      await keySentToClaim(DRAGONS)
    );
  });

  // I-57 2.4: a card saved before rows recorded a reason must not change the key.
  it("sends the same key for a card saved without its printing's reason (pinned)", async () => {
    const deck = { ...DRAGONS, cards: [aDeckCard({ name: "Sol Ring" })] };

    expect(await keySentToClaim(deck)).toBe("guest-claim-1juap1ugah1");
  });

  // I-102 slice 2: a deck saved before themes, or whose theme was removed.
  it("sends the same key for a deck without a theme (pinned)", async () => {
    expect(await keySentToClaim({ ...DRAGONS, theme: null })).toBe(
      "guest-claim-0anmy1qga1r"
    );
  });

  it("claims the deck's theme, as this browser holds it", async () => {
    const theme = {
      handles: [{ kind: "creatureType", value: "Dragon" }],
      match: "any",
      countBasics: false,
    };

    const sent = await claimSent({ ...DRAGONS, theme });

    expect(await sent.json()).toMatchObject({ theme });
  });

  // I-96 slice 4
  it("claims each card's euros beside its dollars", async () => {
    const priced = aDeckCard({ name: "Sol Ring", price: 1.25, priceEur: 0.9 });

    const sent = await claimSent({ ...DRAGONS, cards: [priced] });

    expect(await sent.json()).toMatchObject({
      cards: [{ name: "Sol Ring", price: 1.25, priceEur: 0.9 }],
    });
  });

  it("claims why each card has its printing", async () => {
    const picked = aDeckCard({ name: "Sol Ring", printingSource: "explicit" });

    const sent = await claimSent({ ...DRAGONS, cards: [picked] });

    expect(await sent.json()).toMatchObject({
      cards: [{ name: "Sol Ring", printingSource: "explicit" }],
    });
  });
});
