// @vitest-environment node
/**
 * The cards of a saved version, zone by zone, for a comparison with a build (I-55 3.8): the owner
 * reads them, nobody else, and never the private notes.
 *
 * Sociable: the real handler and use case on the in-memory build store, which has the contract of
 * the PostgreSQL one.
 */
import { NextResponse } from "next/server";
import { expect, it, vi } from "vitest";
import { inMemoryDeckBuildStore } from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import { logger } from "@/lib/logger";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { readSnapshotCards } from "./snapshot-cards-handler";

const OWNER = "player-1";
const DECK_ID = "deck-1";
const FOREST = newDeckCard("Forest", { quantity: 6 });
const LURRUS = newDeckCard("Lurrus of the Dream-Den", {
  category: "companion",
});

function open(player: string | null = OWNER) {
  const deck = inMemoryDeckBuildStore({
    userId: OWNER,
    deckId: DECK_ID,
    name: "Atraxa counters",
    format: "commander",
    cards: [FOREST, LURRUS].map((card, index) => ({
      notes: null,
      ...card,
      id: `row-${index}`,
      deckId: DECK_ID,
    })),
  });
  const read = (snapshotId: string, id = DECK_ID) =>
    readSnapshotCards({
      store: deck.store,
      requireAuth: async () =>
        player === null
          ? {
              error: NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
              ),
            }
          : {
              session: {
                user: {
                  id: player,
                  createdAt: new Date("2026-01-01T00:00:00.000Z"),
                  onboardingDone: true,
                },
              },
            },
    })(new Request("http://localhost"), {
      params: Promise.resolve({ id, snapshotId }),
    });
  return { deck, read };
}

it("answers every card with its zone, and no private note", async () => {
  const { deck, read } = open();
  const id = deck.addSnapshot([
    { ...FOREST, notes: "Secret plan" },
    newDeckCard("Opt", { zone: "sideboard" }),
  ]);

  const response = await read(id);

  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const text = await response.text();
  expect(text).not.toContain("Secret plan");
  expect(JSON.parse(text).cards).toMatchObject([
    { name: "Forest", quantity: 6, zone: "main" },
    { name: "Opt", quantity: 1, zone: "sideboard" },
  ]);
});

it("gives a version too old to name its companion the main build's, as a build made from it", async () => {
  const { deck, read } = open();
  const { category: _, ...row } = FOREST;

  const { cards } = await (await read(deck.addSnapshot([row]))).json();

  expect(cards.map(({ name }: { name: string }) => name)).toEqual([
    "Forest",
    LURRUS.name,
  ]);
});

it.each([
  ["a version that does not exist", OWNER, DECK_ID, "nowhere", 404],
  ["another deck", OWNER, "deck-2", "snapshot-1", 404],
  ["another player", "player-2", DECK_ID, "snapshot-1", 404],
  ["a guest", null, DECK_ID, "snapshot-1", 401],
])("refuses %s", async (_what, player, deckId, snapshotId, status) => {
  const { deck, read } = open(player);
  deck.addSnapshot([FOREST]);

  expect((await read(snapshotId, deckId)).status).toBe(status);
});

it("fails without the stored text when the version cannot be read", async () => {
  const logged = vi.spyOn(logger, "error").mockImplementation(() => undefined);
  const { deck, read } = open();

  const response = await read(deck.addSnapshot("garbage"));

  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("garbage");
  logged.mockRestore();
});
