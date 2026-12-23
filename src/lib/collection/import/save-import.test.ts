import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import { aCollectionCard } from "@/test/builders/collection";
import { setupMsw } from "@/test/msw";
import { importCards, planImport } from "./import-plan";
import { saveImport } from "./save-import";
import { aPrinting } from "./testing/in-memory-printing-catalog";

const server = setupMsw();
const PRINTING = aPrinting();

/** Sol Ring from 1 to 4 copies. */
const PLAN = planImport({
  owned: [aCollectionCard({ scryfallId: PRINTING.scryfallId })],
  cards: importCards([{ row: { line: 2, scryfallId: null, setCode: null, collectorNumber: null, name: "Sol Ring", quantity: 4, finish: "nonfoil", condition: null }, printing: PRINTING }]),
  mode: "replace",
});

/** What the server answers to the import, and how many copies it holds afterwards; null when it cannot be read. */
function serve(answer: () => Response, copiesAfter: number | null) {
  server.use(
    http.post("*/api/collection/import", answer),
    http.get("*/api/collection", () =>
      copiesAfter === null ? HttpResponse.error() : HttpResponse.json([aCollectionCard({ scryfallId: PRINTING.scryfallId, name: "Sol Ring", quantity: copiesAfter })])
    )
  );
}

const SAVED = () => HttpResponse.json({ created: 0, changed: 1 });
const copiesShown = () => useCollectionStore.getState().collectionCards[PRINTING.scryfallId]?.quantity;

beforeEach(() => useCollectionStore.setState(useCollectionStore.getInitialState()));

describe("saveImport", () => {
  it("shows the stored collection once it is saved", async () => {
    serve(SAVED, 4);

    expect(await saveImport(PLAN)).toMatchObject({ status: "saved", created: 0, changed: 1 });
    expect(copiesShown()).toBe(4);
  });

  it("holds isSyncing for the whole write, so the committed copies are read again after it", async () => {
    serve(SAVED, 4);
    const syncing: boolean[] = [];
    const stop = useCollectionStore.subscribe((state) => syncing.push(state.isSyncing));

    await saveImport(PLAN);
    stop();

    expect(syncing[0]).toBe(true);
    expect(syncing.at(-1)).toBe(false);
    expect(syncing.indexOf(false)).toBe(syncing.length - 1);
  });

  it("says saved when the answer was lost but the collection holds every change", async () => {
    serve(() => HttpResponse.error(), 4);

    expect(await saveImport(PLAN)).toMatchObject({ status: "saved", changed: 1 });
  });

  it("says failed, with the unchanged collection, when nothing was written", async () => {
    serve(() => HttpResponse.json({ error: "x" }, { status: 500 }), 1);

    const result = await saveImport(PLAN);

    expect(result.status).toBe("failed");
    expect(result.owned).toEqual([expect.objectContaining({ quantity: 1 })]);
  });

  it("says it does not know when the collection cannot be read after a failure", async () => {
    serve(() => HttpResponse.error(), null);

    expect(await saveImport(PLAN)).toEqual({ status: "unknown", owned: null });
  });

  it("brings the collection as it is now when it is not the one the preview showed", async () => {
    serve(() => HttpResponse.json({ error: "x", reason: "collection-changed" }, { status: 409 }), 2);

    expect(await saveImport(PLAN)).toMatchObject({ status: "collection-changed", owned: [{ quantity: 2 }] });
    expect(copiesShown()).toBe(2);
  });

  it("says saved when a second try is refused because the first one had been stored", async () => {
    serve(() => HttpResponse.json({ error: "x", reason: "collection-changed" }, { status: 409 }), 4);

    expect(await saveImport(PLAN)).toMatchObject({ status: "saved", changed: 1 });
  });

  it("marks the page's collection as not refreshed when it is saved but cannot be read", async () => {
    serve(SAVED, null);

    expect(await saveImport(PLAN)).toMatchObject({ status: "saved", owned: null });
    expect(useCollectionStore.getState().loadError).toBe(true);
  });
});
