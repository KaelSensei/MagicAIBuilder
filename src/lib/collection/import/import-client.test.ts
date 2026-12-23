import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { fetchCollection, postImport } from "./import-client";
import { MAX_IMPORT_BODY_BYTES } from "./import-changes";
import { importCards, planImport } from "./import-plan";
import { aPrinting } from "./testing/in-memory-printing-catalog";

const server = setupMsw();

function aPlan(name = "Sol Ring") {
  const printing = aPrinting({ name });
  const row = { line: 2, scryfallId: null, setCode: null, collectorNumber: null, name, quantity: 2, finish: "foil", condition: "NM" } as const;
  return planImport({ owned: [], cards: importCards([{ row, printing }]), mode: "replace" });
}

function answer(response: () => Response) {
  const bodies: unknown[] = [];
  server.use(
    http.post("*/api/collection/import", async ({ request }) => {
      bodies.push(await request.json());
      return response();
    })
  );
  return bodies;
}

describe("postImport", () => {
  it("sends the plan's changes and reads what was stored", async () => {
    const bodies = answer(() => HttpResponse.json({ created: 1, changed: 0 }));

    expect(await postImport(aPlan())).toEqual({ status: "saved", created: 1, changed: 0 });
    const { scryfallId, imageUri } = aPrinting();
    expect(bodies).toEqual([{ create: [[scryfallId, true, 2, "NM", "Sol Ring", 1.5, imageUri]], update: [] }]);
  });

  it.each([
    ["collection-changed", () => HttpResponse.json({ error: "x", reason: "collection-changed" }, { status: 409 })],
    ["collection-full", () => HttpResponse.json({ error: "x", reason: "collection-full" }, { status: 409 })],
    ["too-large", () => new HttpResponse(null, { status: 413 })],
    ["failed", () => HttpResponse.json({ error: "x" }, { status: 500 })],
    ["failed", () => HttpResponse.error()],
    ["failed", () => HttpResponse.json({ saved: true })],
  ])("reports %s", async (status, response) => {
    answer(response);

    expect(await postImport(aPlan())).toEqual({ status });
  });

  it("does not send a body the server would refuse for its size", async () => {
    const bodies = answer(() => HttpResponse.json({ created: 1, changed: 0 }));

    expect(await postImport(aPlan("é".repeat(MAX_IMPORT_BODY_BYTES / 2)))).toEqual({ status: "too-large" });
    expect(bodies).toEqual([]);
  });
});

describe("fetchCollection", () => {
  it("returns the stored rows, and rejects when they cannot be read", async () => {
    server.use(http.get("*/api/collection", () => HttpResponse.json([{ id: "row-1" }])));
    expect(await fetchCollection()).toEqual([{ id: "row-1" }]);

    server.use(http.get("*/api/collection", () => HttpResponse.json({ error: "x" }, { status: 500 })));
    await expect(fetchCollection()).rejects.toThrow();

    server.use(http.get("*/api/collection", () => HttpResponse.json({ rows: [] })));
    await expect(fetchCollection()).rejects.toThrow();
  });
});
