// @vitest-environment node
/**
 * The builds open in the page (I-55 slice 3): an edit reaches the build it was made in, and an
 * outage, an ended session or a main build changed meanwhile lose none.
 *
 * Sociable with the real rules; the server is a small fake that stores with those same rules and
 * answers when the test says so.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { DeckBuildAnswer } from "@/lib/db/deck-build-api";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import {
  buildKey,
  createBuildEditor,
  shownBuild,
  type BuildAddress,
  type BuildEditor,
  type OpenBuild,
} from "./build-editor";
import type { BuildEdit } from "./build-edit";
import { editBuild } from "./build-edits";
import { reviewBuild } from "./build-review";
import { MAX_EDITS_PER_WRITE } from "./build-limits";
import { buildCardOf, type BuildChangeWithCard } from "./build-rows";
import { buildView } from "./build-view";
import { outcomeOf } from "./edit-outcome";

const card = (name: string, quantity = 1) =>
  buildCardOf(newDeckCard(name, { quantity, typeLine: "Artifact" }));
const MAIN = [card("Rhystic Study"), card("Sol Ring")];

const BUDGET = { deckId: "deck-1", slug: "budget" };
const TABLE = { deckId: "deck-1", slug: "table-b2" };

const add = (name: string): BuildEdit => ({
  kind: "setLine",
  name,
  zone: "main",
  quantity: 1,
  card: card(name),
});
const drop = (name: string): BuildEdit => ({
  kind: "setLine",
  name,
  zone: "main",
  quantity: 0,
  card: null,
});

/** The server: what it holds, and how it answers the next saves. */
let main: typeof MAIN;
let fingerprint: string;
let stored: Map<string, readonly BuildChangeWithCard[]>;
let failWith: unknown;
let unreadable: DeckApiError | null;
let requests: (readonly [buildId: string, edits: number])[];
/** Holds the saves until it is called. */
let release: (() => void) | null;
let failures: string[];
let editor: BuildEditor;

const answerFor = (buildId: string): DeckBuildAnswer => ({
  build: {
    id: buildId,
    slug: buildId,
    name: buildId,
    changeCount: 0,
    targetBracket: null,
    manualBracket: null,
  },
  deckName: "Atraxa",
  mainTargetBracket: 3,
  format: "commander",
  mainFingerprint: fingerprint,
  main,
  changes: stored.get(buildId) ?? [],
  reviewedSnapshotId: null,
});

beforeEach(() => {
  main = MAIN;
  fingerprint = "first";
  stored = new Map([
    ["budget", []],
    ["table-b2", []],
  ]);
  failWith = null;
  unreadable = null;
  requests = [];
  release = null;
  failures = [];
  editor = createBuildEditor({
    read: async ({ slug }) => {
      if (unreadable) throw unreadable;
      return stored.has(slug) ? answerFor(slug) : null;
    },
    save: async ({ buildId }, { edits, mainFingerprint }) => {
      requests.push([buildId, edits.length]);
      if (release) {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
      }
      if (failWith) throw failWith;
      if (mainFingerprint !== fingerprint) throw new DeckApiError("save", 409);
      const changes = stored.get(buildId) ?? [];
      const result = editBuild({ format: "commander", main, changes }, edits);
      if (result.kind === "refused") throw new DeckApiError("save", 422);
      stored.set(buildId, result.changes);
      return result.changes;
    },
    review: async ({ buildId }, { decisions, mainFingerprint }) => {
      if (failWith) throw failWith;
      if (mainFingerprint !== fingerprint) throw new DeckApiError("save", 409);
      const changes = stored.get(buildId) ?? [];
      const result = reviewBuild(
        { format: "commander", main, changes },
        decisions
      );
      if (result.kind === "refused") throw new DeckApiError("save", 422);
      stored.set(buildId, result.changes);
      return result.changes;
    },
    markReviewed: async (_build, mainFingerprint) => {
      if (failWith) throw failWith;
      if (mainFingerprint !== fingerprint) throw new DeckApiError("save", 409);
      return `version-of-${mainFingerprint}`;
    },
    pause: async () => undefined,
    onFailure: ({ slug }) => failures.push(slug),
  });
});

function openBuild(address: BuildAddress): OpenBuild {
  const entry = editor.entries.getState()[buildKey(address)];
  if (entry?.kind !== "open") throw new Error(entry?.kind ?? "never opened");
  return entry.build;
}
const namesIn = (address: BuildAddress) =>
  buildView(shownBuild(openBuild(address))).lines.map(
    ({ card: { name } }) => name
  );
const namesStored = (buildId: string) =>
  buildView({ main, changes: stored.get(buildId) ?? [] }).lines.map(
    ({ card: { name } }) => name
  );
/** Lets the promises of the page run until nothing moves. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("editing a build in the page", () => {
  it("shows an edit at once, then stores it in that build alone", async () => {
    await editor.open(TABLE);

    expect(editor.edit(TABLE, drop("Rhystic Study"))).toBeNull();
    expect(namesIn(TABLE)).toEqual(["Sol Ring"]);
    expect(namesStored("table-b2")).toHaveLength(2);

    await settled();
    expect(namesStored("table-b2")).toEqual(["Sol Ring"]);
    expect(namesStored("budget")).toHaveLength(2);
    expect(openBuild(TABLE)).toMatchObject({ waiting: [], failure: null });
  });

  it("keeps an edit for its own build when the player opens another one meanwhile", async () => {
    release = () => undefined;
    await editor.open(TABLE);
    editor.edit(TABLE, drop("Rhystic Study"));
    await settled();

    await editor.open(BUDGET);
    editor.edit(BUDGET, add("Mystic Remora"));
    await settled();
    const releaseSecond = release;
    release = null;
    releaseSecond();
    await settled();

    // The first request still waits for its answer, and its build still shows the edit.
    expect(namesStored("budget")).toContain("Mystic Remora");
    expect(namesStored("budget")).toContain("Rhystic Study");
    expect(namesIn(TABLE)).toEqual(["Sol Ring"]);
    expect(requests).toEqual([
      ["table-b2", 1],
      ["budget", 1],
    ]);
  });

  it("sends the edits made during a request in the next one", async () => {
    await editor.open(TABLE);
    release = () => undefined;
    editor.edit(TABLE, add("Mystic Remora"));
    await settled();
    editor.edit(TABLE, add("Opt"));
    editor.edit(TABLE, add("Ponder"));
    const answer = release;
    release = null;
    answer();
    await settled();

    expect(requests.map(([, edits]) => edits)).toEqual([1, 2]);
    expect(namesStored("table-b2")).toHaveLength(5);
  });

  it("cuts a long line of edits into requests the route takes", async () => {
    await editor.open(TABLE);
    for (let index = 0; index < 60; index++) {
      editor.edit(TABLE, add(`Card ${index}`));
    }
    await settled();

    expect(requests.map(([, edits]) => edits)).toEqual([50, 10]);
  });

  it("refuses at once what the rules refuse, and sends nothing", async () => {
    await editor.open(TABLE);

    expect(
      editor.edit(TABLE, {
        kind: "setLine",
        name: "Sol Ring",
        zone: "main",
        quantity: 2,
        card: null,
      })
    ).toEqual({ reason: "copy-limit", subject: "Sol Ring" });
    await settled();
    expect(requests).toEqual([]);
  });

  it("takes the last edits back, one by one, without naming their details", async () => {
    await editor.open(TABLE);
    editor.edit(TABLE, drop("Rhystic Study"));
    editor.edit(TABLE, add("Opt"));
    const ruled = { ...card("Opt"), scryfallId: "ruled" };
    editor.complete(TABLE, {
      kind: "setLine",
      name: "Opt",
      zone: "main",
      quantity: 1,
      card: ruled,
    });

    editor.undo(TABLE);
    expect(namesIn(TABLE)).toEqual(["Sol Ring"]);
    editor.undo(TABLE);
    expect(namesIn(TABLE)).toEqual(["Rhystic Study", "Sol Ring"]);
    expect(editor.undo(TABLE)).toBeNull();
    await settled();
    expect(stored.get("table-b2")).toEqual([]);
  });
});

describe("a build that cannot be saved", () => {
  it.each([
    ["noAnswer", new TypeError("Failed to fetch")],
    ["noAnswer", new DeckApiError("save", 500)],
    ["signedOut", new DeckApiError("save", 401)],
    ["tooMany", new DeckApiError("save", 429)],
    // Sent again as it is, it would be refused again: the player is told, and may drop it.
    ["refused", new DeckApiError("save", 400)],
  ])("keeps the edits, says %s, and stores them later", async (kind, error) => {
    await editor.open(TABLE);
    failWith = error;
    editor.edit(TABLE, drop("Rhystic Study"));
    await settled();

    expect(openBuild(TABLE).failure).toBe(kind);
    expect(failures).toEqual(["table-b2"]);
    expect(namesIn(TABLE)).toEqual(["Sol Ring"]);
    // Opened again, it does not read the stored build over them.
    await editor.open(TABLE);
    expect(namesIn(TABLE)).toEqual(["Sol Ring"]);

    failWith = null;
    editor.retry(TABLE);
    await settled();
    expect(openBuild(TABLE)).toMatchObject({ waiting: [], failure: null });
    expect(namesStored("table-b2")).toEqual(["Sol Ring"]);
  });

  it("shows what is stored once the player drops the edits", async () => {
    await editor.open(TABLE);
    failWith = new TypeError("Failed to fetch");
    editor.edit(TABLE, drop("Rhystic Study"));
    await settled();

    editor.dropWaiting(TABLE);

    expect(namesIn(TABLE)).toHaveLength(2);
    expect(openBuild(TABLE)).toMatchObject({ failure: null, undo: [] });
  });

  it("says so when the build was deleted elsewhere", async () => {
    await editor.open(TABLE);
    failWith = new DeckApiError("save", 404);
    editor.edit(TABLE, drop("Sol Ring"));
    await settled();

    expect(openBuild(TABLE).failure).toBe("gone");
  });
});

describe("when the main build changed meanwhile", () => {
  beforeEach(async () => {
    await editor.open(TABLE);
    // Another tab added Opt to the main build, and took Sol Ring out.
    main = [card("Opt"), card("Rhystic Study")];
    fingerprint = "second";
    editor.edit(TABLE, drop("Rhystic Study"));
    await settled();
  });

  it("shows the new main build with the edits over it, and stores nothing yet", () => {
    expect(openBuild(TABLE)).toMatchObject({ failure: "mainChanged" });
    expect(namesIn(TABLE)).toEqual(["Opt"]);
    expect(stored.get("table-b2")).toEqual([]);
  });

  it("waits for the player, even when they go on editing", async () => {
    const sent = requests.length;
    editor.edit(TABLE, add("Ponder"));
    await settled();

    expect(requests).toHaveLength(sent);
    expect(namesIn(TABLE)).toEqual(["Opt", "Ponder"]);

    editor.retry(TABLE);
    await settled();
    expect(namesStored("table-b2")).toEqual(["Opt", "Ponder"]);
  });
});

it("names the edits that no longer fit the main build, and keeps the others", async () => {
  await editor.open(TABLE);
  editor.edit(TABLE, add("Opt"));
  editor.edit(TABLE, {
    kind: "setLine",
    name: "Mystic Remora",
    zone: "main",
    quantity: 1,
    card: card("Mystic Remora"),
  });
  main = [...MAIN, { ...card("Opt"), zone: "sideboard" }];
  fingerprint = "second";
  await settled();

  expect(openBuild(TABLE).dropped).toEqual(["Opt"]);
  expect(namesIn(TABLE)).toContain("Mystic Remora");
});

describe("opening a build", () => {
  it("says when there is none at that address", async () => {
    await editor.open({ deckId: "deck-1", slug: "nowhere" });

    expect(editor.entries.getState()["deck-1/nowhere"]).toEqual({
      kind: "gone",
    });
  });

  it("says when it could not be read, and whether the session ended", async () => {
    unreadable = new DeckApiError("read", 500);
    await editor.open(TABLE);
    expect(editor.entries.getState()["deck-1/table-b2"]).toEqual({
      kind: "failed",
      isSignedOut: false,
    });

    unreadable = new DeckApiError("read", 401);
    await editor.open(TABLE);
    expect(editor.entries.getState()["deck-1/table-b2"]).toEqual({
      kind: "failed",
      isSignedOut: true,
    });
  });

  it("forgets a deleted build and renames one in place", async () => {
    await editor.open(TABLE);
    editor.describe(TABLE, { name: "Shop night" });
    expect(openBuild(TABLE).build.name).toBe("Shop night");

    editor.forget(TABLE);
    expect(editor.entries.getState()).toEqual({});
  });
});

describe("edits made together, such as a saved list", () => {
  const many = Array.from(
    { length: MAX_EDITS_PER_WRITE + 10 },
    (_, index) => `Card ${index}`
  );
  const list = (...names: readonly string[]): BuildEdit => ({
    kind: "together",
    edits: names.map((name) => ({
      kind: "setLine",
      name,
      zone: "main",
      quantity: 1,
      card: card(name),
    })),
  });

  it("leave whole, in a request of their own, in the order they were made", async () => {
    await editor.open(TABLE);
    editor.edit(TABLE, drop("Sol Ring"));
    editor.edit(TABLE, list(...many));
    editor.edit(TABLE, drop("Card 0"));
    await settled();

    expect(requests).toEqual([
      ["table-b2", 1],
      ["table-b2", 1],
      ["table-b2", 1],
    ]);
    expect(namesStored("table-b2")).toHaveLength(many.length);
  });

  it("are undone in one step", async () => {
    await editor.open(TABLE);
    editor.edit(TABLE, list(...many));

    editor.undo(TABLE);

    expect(namesIn(TABLE)).toEqual(["Rhystic Study", "Sol Ring"]);
    expect(openBuild(TABLE).undo).toEqual([]);
  });

  it("are dropped whole when one no longer fits, and name it", async () => {
    await editor.open(TABLE);
    editor.edit(TABLE, list("Ponder", "Opt"));
    main = [...MAIN, { ...card("Opt"), zone: "sideboard" }];
    fingerprint = "second";
    await settled();

    expect(openBuild(TABLE)).toMatchObject({
      dropped: [],
      droppedTogether: ["Opt"],
      waiting: [],
    });
    expect(namesIn(TABLE)).not.toContain("Ponder");
  });

  describe("tell the dialog that waits for them", () => {
    const outcome = (edit: BuildEdit) => {
      expect(editor.edit(TABLE, edit)).toBeNull();
      return outcomeOf(editor.entries, TABLE, edit);
    };

    beforeEach(() => editor.open(TABLE));

    it("once they are stored, even after an outage", async () => {
      expect(await outcome(list("Ponder"))).toBe("saved");

      failWith = new TypeError("Failed to fetch");
      editor.edit(TABLE, drop("Sol Ring"));
      await settled();
      failWith = null;
      expect(await outcome(list("Opt"))).toBe("saved");
    });

    it("when they wait for the network, or for the player's answer", async () => {
      failWith = new TypeError("Failed to fetch");
      expect(await outcome(list("Ponder"))).toBe("waiting");

      await settled();
      failWith = null;
      fingerprint = "second";
      editor.retry(TABLE);
      await settled();
      expect(openBuild(TABLE).failure).toBe("mainChanged");
      expect(await outcome(list("Opt"))).toBe("waiting");
    });

    it("when they are dropped, or the build is", async () => {
      const unfit = list("Ponder", "Opt");
      main = [...MAIN, { ...card("Opt"), zone: "sideboard" }];
      fingerprint = "second";
      expect(await outcome(unfit)).toBe("dropped");

      editor.dropWaiting(TABLE);
      const last = outcome(list("Brainstorm"));
      editor.forget(TABLE);
      expect(await last).toBe("dropped");
    });
  });
});

describe("a build with a change to review", () => {
  const island = { name: "Island", zone: "main" } as const;
  const copies = (quantity: number): BuildEdit => ({
    kind: "setLine",
    ...island,
    quantity,
    card: null,
  });
  const withIslands = (quantity: number) => [
    ...MAIN,
    { ...card("Island", quantity), typeLine: "Basic Land — Island" },
  ];
  const islandsIn = (address: BuildAddress) =>
    buildView(shownBuild(openBuild(address))).lines.find(
      (line) => line.card.name === "Island"
    )?.card.quantity;

  /** The build wants 4 Islands of 6; the main build then goes to 8. */
  beforeEach(async () => {
    main = withIslands(6);
    await editor.open(TABLE);
    editor.edit(TABLE, copies(4));
    await settled();
    main = withIslands(8);
    fingerprint = "second";
    requests = [];
  });

  it("takes no edit, whatever card it is about, until the player has chosen", async () => {
    await editor.open(TABLE);

    expect(editor.edit(TABLE, drop("Sol Ring"))).toEqual({
      reason: "held",
      subject: "Island",
    });
    await settled();
    expect(requests).toEqual([]);
    expect(openBuild(TABLE)).toMatchObject({ waiting: [], failure: null });

    expect(
      await editor.review(TABLE, [{ kind: "keepMine", place: island }])
    ).toBeNull();
    expect(islandsIn(TABLE)).toBe(4);
    expect(editor.edit(TABLE, drop("Sol Ring"))).toBeNull();
    await settled();
    expect(namesStored("table-b2")).toEqual(["Island", "Rhystic Study"]);
  });

  it("keeps the edits made meanwhile, sent only once the player asks", async () => {
    editor.edit(TABLE, drop("Sol Ring"));
    await settled();
    expect(openBuild(TABLE).failure).toBe("mainChanged");

    // Pressed too early, nothing leaves: it could only be refused.
    editor.retry(TABLE);
    await settled();
    expect(requests).toHaveLength(1);
    expect(openBuild(TABLE).waiting).toHaveLength(1);

    await editor.review(TABLE, [{ kind: "takeMain", place: island }]);
    expect(islandsIn(TABLE)).toBe(8);
    expect(openBuild(TABLE)).toMatchObject({
      failure: "mainChanged",
      waiting: [{ name: "Sol Ring" }],
    });

    editor.retry(TABLE);
    await settled();
    expect(namesStored("table-b2")).toEqual(["Island", "Rhystic Study"]);
    expect(openBuild(TABLE)).toMatchObject({ failure: null, waiting: [] });
  });

  it("keeps the last state stored when a choice is not saved", async () => {
    await editor.open(TABLE);
    failWith = new TypeError("Failed to fetch");

    expect(
      await editor.review(TABLE, [{ kind: "takeMain", place: island }])
    ).toBe("noAnswer");
    expect(buildView(shownBuild(openBuild(TABLE))).held).toHaveLength(1);
    // The choice is told where it was made: there is no edit waiting to be sent.
    expect(openBuild(TABLE).failure).toBeNull();
  });

  it("shows the main build of now when it moved again under the review", async () => {
    await editor.open(TABLE);
    main = withIslands(9);
    fingerprint = "third";

    expect(
      await editor.review(TABLE, [{ kind: "keepMine", place: island }])
    ).toBe("mainChanged");
    expect(buildView(shownBuild(openBuild(TABLE))).held).toMatchObject([
      { mainQuantity: 9, wantedQuantity: 4 },
    ]);
    expect(openBuild(TABLE).failure).toBeNull();
  });

  it("remembers the main build the player reviewed", async () => {
    await editor.open(TABLE);
    failWith = new DeckApiError("save", 500);
    expect(await editor.markReviewed(TABLE)).toBe("noAnswer");
    expect(openBuild(TABLE).reviewedSnapshotId).toBeNull();

    failWith = null;
    expect(await editor.markReviewed(TABLE)).toBeNull();
    expect(openBuild(TABLE).reviewedSnapshotId).toBe("version-of-second");
  });
});

describe("a build read again after the main build moved from it", () => {
  it("shows what is stored, with nothing left to undo", async () => {
    await editor.open(BUDGET);
    editor.edit(BUDGET, drop("Sol Ring"));
    await settled();
    stored.set("budget", []);
    main = [card("Rhystic Study")];
    fingerprint = "second";

    await editor.refresh(BUDGET);

    expect(openBuild(BUDGET)).toMatchObject({
      mainFingerprint: "second",
      saved: [],
      undo: [],
      failure: null,
    });
  });

  it("offers to read it again when it could not be, and says when it is gone", async () => {
    await editor.open(BUDGET);
    unreadable = new DeckApiError("read", 500);
    await editor.refresh(BUDGET);
    expect(editor.entries.getState()[buildKey(BUDGET)]).toEqual({
      kind: "failed",
      isSignedOut: false,
    });

    unreadable = null;
    stored.delete("budget");
    await editor.refresh(BUDGET);
    expect(editor.entries.getState()[buildKey(BUDGET)]).toEqual({
      kind: "gone",
    });
  });
});
