/**
 * What the folder client sends and how it reads the answers. The sentences a
 * player reads are tested through `DeckFolderControls.failures.test.tsx`.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import {
  createDeckFolder,
  deleteDeckFolder,
  fetchDeckFolders,
  moveDecksToFolder,
  renameDeckFolder,
} from "./deck-folder-client";

interface SentRequest {
  readonly line: string;
  readonly contentType: string | null;
  readonly body: unknown;
}

/** The requests the folder routes received, in order. */
let sent: SentRequest[] = [];

const server = setupMsw(
  http.all("/api/*", async ({ request }) => {
    const text = await request.text();
    sent.push({
      line: `${request.method} ${new URL(request.url).pathname}`,
      contentType: request.headers.get("Content-Type"),
      body: text === "" ? null : JSON.parse(text),
    });
    return HttpResponse.json({});
  })
);

beforeEach(() => {
  sent = [];
});

describe("a change to a folder", () => {
  it.each([
    [
      "a creation",
      () => createDeckFolder("Casual"),
      {
        line: "POST /api/deck-folders",
        contentType: "application/json",
        body: { name: "Casual" },
      },
    ],
    [
      "a rename",
      () => renameDeckFolder("f1", "Tribal"),
      {
        line: "PATCH /api/deck-folders/f1",
        contentType: "application/json",
        body: { name: "Tribal" },
      },
    ],
    [
      "a deletion",
      () => deleteDeckFolder("f1"),
      { line: "DELETE /api/deck-folders/f1", contentType: null, body: null },
    ],
  ])("%s is sent as the route reads it", async (_change, change, request) => {
    expect(await change()).toBeNull();
    expect(sent).toEqual([request]);
  });
});

describe("a move", () => {
  it("names the decks and the folder, and leaves none behind", async () => {
    expect(await moveDecksToFolder(["d1", "d2"], "f1")).toEqual([]);
    expect(sent).toEqual([
      {
        line: "PATCH /api/decks/folders",
        contentType: "application/json",
        body: { deckIds: ["d1", "d2"], folderId: "f1" },
      },
    ]);
  });
});

describe("the list of folders", () => {
  /** Serves `body` as the answer to the listing. */
  function serve(body: unknown) {
    server.use(
      http.get(
        "/api/deck-folders",
        () => new HttpResponse(JSON.stringify(body))
      )
    );
  }

  it("keeps the entries that are folders and drops the others", async () => {
    serve({
      folders: [
        { id: "f1", name: "Casual" },
        { id: 2, name: "Numbered" },
        { id: "f3", name: null },
        { id: "f4" },
        { name: "Without id" },
        null,
        "f5",
      ],
    });
    expect(await fetchDeckFolders()).toEqual([{ id: "f1", name: "Casual" }]);
  });

  it.each([null, "folders", {}, { folders: "f1" }])(
    "is unread when the answer is %j",
    async (body) => {
      serve(body);
      expect(await fetchDeckFolders()).toBeNull();
    }
  );

  it("is unread when the answer is not JSON", async () => {
    server.use(http.get("/api/deck-folders", () => new HttpResponse("<html>")));
    expect(await fetchDeckFolders()).toBeNull();
  });
});
