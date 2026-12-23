/**
 * What `POST /api/collection/import` answers and stores, with the real use case, the real rate
 * limit and the in-memory store in place of PostgreSQL: who may call it, what it refuses, and
 * the player's rows after each answer.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_IMPORT_BODY_BYTES, type ImportRequestBody } from "@/lib/collection/import/import-changes";
import { MAX_IMPORT_ROWS } from "@/lib/collection/import/import-file";
import { aNewCard } from "@/lib/collection/import/testing/import-store-contract";
import { inMemoryImportStore, type InMemoryImportStore } from "@/lib/collection/import/testing/in-memory-import-store";
import { checkRateLimit } from "@/lib/rate-limit";
import { collectionImportHandler, type ImportHandlerPorts } from "./handle-import";

let player = 0;
const SOL_RING = aNewCard();
const OPT = aNewCard({ scryfallId: "00000000-0000-4000-8000-000000000002", name: "Opt", quantity: 1 });

let collections: InMemoryImportStore;
let requireAuth: ImportHandlerPorts["requireAuth"];

function me(): string {
  return `me-${player}`;
}

const NEW_OPT: ImportRequestBody["create"][number] = [OPT.scryfallId, false, 1, "NM", "Opt", 1.5, OPT.imageUri];
/** Sol Ring from 2 to 4 copies, and Opt, new. */
const CHANGES: ImportRequestBody = { create: [NEW_OPT], update: [[SOL_RING.scryfallId, false, 2, 4]] };

function post(body: unknown): Promise<Response> {
  const handle = collectionImportHandler({
    requireAuth,
    store: collections.store,
    admit: (userId) => checkRateLimit(`collection-import-test:${userId}`, 10, 60_000),
  });
  return handle(new Request("http://localhost/api/collection/import", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
}

beforeEach(async () => {
  // A player of their own for each test: the rate limit counts per player.
  player += 1;
  collections = inMemoryImportStore();
  requireAuth = async () => ({ session: { user: { id: me() } } });
  await collections.seedCard(me(), SOL_RING);
  await collections.seedCard("someone-else", SOL_RING);
});

describe("POST /api/collection/import", () => {
  it("stores the new cards and the new counts of the signed-in player, and of nobody else", async () => {
    const response = await post(CHANGES);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ created: 1, changed: 1 });
    expect(collections.rowsOf(me())).toEqual([{ ...SOL_RING, quantity: 4 }, OPT]);
    expect(collections.rowsOf("someone-else")).toEqual([SOL_RING]);
  });

  it("takes the player from the session only, whatever user the body names", async () => {
    const response = await post({ ...CHANGES, userId: "someone-else" });

    expect(response.status).toBe(200);
    expect(collections.rowsOf("someone-else")).toEqual([SOL_RING]);
  });

  it("answers 401 to a guest and stores nothing", async () => {
    requireAuth = async () => ({ error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) });

    expect((await post(CHANGES)).status).toBe(401);
    expect(collections.rowsOf(me())).toEqual([SOL_RING]);
  });

  it("answers 409 and stores nothing when the collection is not the one the preview showed", async () => {
    await collections.setCountElsewhere(me(), { ...SOL_RING, quantity: 3 });

    const response = await post(CHANGES);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "collection-changed" });
    expect(collections.rowsOf(me())).toEqual([{ ...SOL_RING, quantity: 3 }]);
  });

  it("answers 409 to the same request sent twice, so nothing is added twice", async () => {
    await post(CHANGES);

    expect((await post(CHANGES)).status).toBe(409);
    expect(collections.rowsOf(me())).toEqual([{ ...SOL_RING, quantity: 4 }, OPT]);
  });

  it("answers 500 and leaves the collection as it was when a write fails", async () => {
    collections.failNextSetCounts();

    const response = await post(CHANGES);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to import the collection" });
    expect(collections.rowsOf(me())).toEqual([SOL_RING]);
  });

  it.each([
    ["a printing that is not a Scryfall id", { create: [["sol-ring", ...NEW_OPT.slice(1)]], update: [] }],
    ["a count of zero", { create: [], update: [[SOL_RING.scryfallId, false, 2, 0]] }],
    ["a count with a fraction", { create: [], update: [[SOL_RING.scryfallId, false, 2, 1.5]] }],
    ["a condition it does not know", { create: [[OPT.scryfallId, false, 1, "Sealed", "Opt", null, ""]], update: [] }],
    ["a name over 200 characters", { create: [[OPT.scryfallId, false, 1, null, "x".repeat(201), null, ""]], update: [] }],
    ["one card twice", { create: [NEW_OPT, NEW_OPT], update: [] }],
    ["one card both new and changed", { create: [NEW_OPT], update: [[OPT.scryfallId, false, 1, 2]] }],
    ["no change at all", { create: [], update: [] }],
    ["a body of another shape", { cards: [] }],
    ["a body that is not JSON", "{"],
  ])("answers 400 to %s and stores nothing", async (_name, body) => {
    expect((await post(body)).status).toBe(400);
    expect(collections.rowsOf(me())).toEqual([SOL_RING]);
  });

  it("answers 400 past the number of rows one import takes", async () => {
    const id = (index: number) => `00000000-0000-4000-9000-${String(index).padStart(12, "0")}`;
    const cards = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, index) => [id(index), false, 1, null, "Card", null, ""]);

    expect((await post({ create: cards, update: [] })).status).toBe(400);
    expect((await post({ create: cards.slice(1), update: [] })).status).toBe(200);
  });

  it("answers 413 to a body over the limit, before reading it as JSON", async () => {
    const response = await post(" ".repeat(MAX_IMPORT_BODY_BYTES + 1));

    expect(response.status).toBe(413);
  });

  it("answers 429 to a player who imports again and again", async () => {
    const answers = [];
    for (let attempt = 0; attempt < 11; attempt++) answers.push((await post({})).status);

    expect(answers).toEqual([...Array.from({ length: 10 }, () => 400), 429]);
  });
});
