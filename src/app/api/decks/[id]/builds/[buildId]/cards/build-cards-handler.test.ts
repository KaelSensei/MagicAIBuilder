// @vitest-environment node
/**
 * `PATCH /api/decks/[id]/builds/[buildId]/cards` (I-55 slice 3): an edit of a build's cards leaves
 * the main build alone, and every refusal stores nothing.
 *
 * Sociable: the real handler, use case and rules on the in-memory store, which has the contract of
 * the PostgreSQL one.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_EDITS_PER_WRITE } from "@/lib/deck/builds/build-limits";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { editBuildCardsRoute } from "./build-cards-handler";

const OWNER = "player-1";
const DECK_ID = "deck-1";
const MAIN = [
  newDeckCard("Atraxa, Praetors' Voice", {
    isCommander: true,
    category: "commander",
  }),
  newDeckCard("Forest", { quantity: 6, typeLine: "Basic Land — Forest" }),
  newDeckCard("Rhystic Study"),
];
const REMORA = {
  ...newDeckCard("Mystic Remora", { price: 4.25, colorIdentity: ["U"] }),
  scryfallId: "00000000-0000-4000-8000-000000000001",
};

const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((card, index) => ({
    notes: null,
    ...card,
    id: `row-${index}`,
    deckId: DECK_ID,
  }));

let deck: InMemoryDeckBuilds;
let buildId: string;
let player: string;
let isAllowed: boolean;

beforeEach(async () => {
  player = OWNER;
  isAllowed = true;
  deck = inMemoryDeckBuildStore({
    userId: OWNER,
    deckId: DECK_ID,
    name: "Atraxa counters",
    format: "commander",
    cards: stored(MAIN),
  });
  const created = await deck.store.create(
    { userId: OWNER, deckId: DECK_ID },
    {
      details: {
        name: "Table B2",
        description: null,
        targetBracket: null,
        manualBracket: null,
      },
      changes: [],
      mainFingerprint: mainFingerprint(MAIN),
    }
  );
  if (created.kind !== "created") throw new Error(created.kind);
  buildId = created.summary.id;
});

const line = (name: string, quantity: number, card: unknown = null) => ({
  kind: "setLine",
  name,
  zone: "main",
  quantity,
  card,
});

const patch = (body: object, id = DECK_ID) =>
  editBuildCardsRoute({
    store: deck.store,
    requireAuth: async () => ({
      session: {
        user: {
          id: player,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          onboardingDone: true,
        },
      },
    }),
    cardsBudget: async () => ({
      allowed: isAllowed,
      retryAfterMs: isAllowed ? 0 : 5_000,
    }),
  })(
    new Request("http://localhost/api/decks/deck-1/builds/b/cards", {
      method: "PATCH",
      body: JSON.stringify({
        mainFingerprint: mainFingerprint(MAIN),
        ...body,
      }),
    }),
    { params: Promise.resolve({ id, buildId }) }
  );

const stand = async () =>
  (await deck.store.find({ userId: OWNER, deckId: DECK_ID, buildId }))?.changes;

describe("PATCH /api/decks/[id]/builds/[buildId]/cards", () => {
  it("stores the edits in the build, and leaves the main build as it is", async () => {
    const response = await patch({
      edits: [line("Rhystic Study", 0), line("Mystic Remora", 1, REMORA)],
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const { changes } = await response.json();
    expect(changes).toEqual(await stand());
    expect(changes).toMatchObject([
      { change: { name: "Rhystic Study", value: null }, card: null },
      { change: { name: "Mystic Remora" }, card: { price: 4.25 } },
    ]);
    const main = await deck.store.readMain({ userId: OWNER, deckId: DECK_ID });
    expect(main && mainFingerprint(main.cards)).toBe(mainFingerprint(MAIN));
  });

  it("answers the same to the same edits sent again after a lost answer", async () => {
    const edits = [line("Mystic Remora", 1, REMORA)];
    const first = await (await patch({ edits })).json();

    expect(await (await patch({ edits })).json()).toEqual(first);
  });

  it("follows the main build again, for a line and for a slot", async () => {
    await patch({ edits: [line("Forest", 4)] });

    const response = await patch({
      edits: [
        { kind: "followMainLine", name: "Forest", zone: "main" },
        { kind: "followMainSlot", slot: "commander" },
      ],
    });

    expect((await response.json()).changes).toEqual([]);
  });

  it("refuses an edit made against a main build that changed since", async () => {
    deck.setCards(stored(MAIN.slice(0, 2)));

    const response = await patch({ edits: [line("Forest", 4)] });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "main-changed" });
    expect(await stand()).toEqual([]);
  });

  it("refuses every edit of a request when one cannot be made, and names it", async () => {
    const response = await patch({
      edits: [line("Forest", 4), line("Rhystic Study", 2)],
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      reason: "copy-limit",
      subject: "Rhystic Study",
    });
    expect(await stand()).toEqual([]);
  });

  it("answers another player as if there were no such build", async () => {
    player = "somebody-else";
    expect((await patch({ edits: [line("Forest", 4)] })).status).toBe(404);

    player = OWNER;
    expect(
      (await patch({ edits: [line("Forest", 4)] }, "another-deck")).status
    ).toBe(404);
    expect(await stand()).toEqual([]);
  });

  it("refuses past the player's budget", async () => {
    isAllowed = false;

    expect((await patch({ edits: [line("Forest", 4)] })).status).toBe(429);
  });

  it.each([
    ["no edit", { edits: [] }],
    [
      "too many edits",
      {
        edits: Array.from({ length: MAX_EDITS_PER_WRITE + 1 }, () =>
          line("Forest", 4)
        ),
      },
    ],
    ["a negative number of copies", { edits: [line("Forest", -1)] }],
    ["100 copies", { edits: [line("Forest", 100)] }],
    ["an unknown kind", { edits: [{ kind: "drop", name: "Forest" }] }],
    [
      "a field it does not know",
      { edits: [{ ...line("Forest", 4), price: 0 }] },
    ],
    [
      "a card with a private note",
      { edits: [line("Mystic Remora", 1, { ...REMORA, notes: "mine" })] },
    ],
    [
      "a card that would lead the deck",
      { edits: [line("Mystic Remora", 1, { ...REMORA, isCommander: true })] },
    ],
    [
      "a card filed as a companion",
      {
        edits: [line("Mystic Remora", 1, { ...REMORA, category: "companion" })],
      },
    ],
    [
      "a card sent under another card's name",
      { edits: [line("Mystic Remora", 1, { ...REMORA, name: "Sol Ring" })] },
    ],
    [
      "a two-faced card sent under one of its faces",
      { edits: [line("Fire", 1, { ...REMORA, name: "Fire // Ice" })] },
    ],
    [
      "no fingerprint",
      { edits: [line("Forest", 4)], mainFingerprint: undefined },
    ],
  ])("refuses %s", async (_what, body) => {
    expect((await patch(body)).status).toBe(400);
    expect(await stand()).toEqual([]);
  });

  it("takes a two-faced card's name however it is spaced or capitalised", async () => {
    const response = await patch({
      edits: [line("fire //  ice", 1, { ...REMORA, name: "Fire // Ice" })],
    });

    expect(response.status).toBe(200);
    expect(await stand()).toMatchObject([{ change: { name: "Fire // Ice" } }]);
  });

  it("refuses a body over 256 KiB", async () => {
    const response = await patch({
      edits: [line("a".repeat(256 * 1024), 1)],
    });

    expect(response.status).toBe(413);
  });
});
