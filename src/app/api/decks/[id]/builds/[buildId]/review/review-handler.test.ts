// @vitest-environment node
/**
 * The review of a build whose main build moved (I-55 4.4, 4.6, 4.8): a player settles each change
 * set aside, edits wait until they have, and the main build they reviewed is kept.
 *
 * Sociable: the real handlers, use cases and rules on the in-memory store, which has the contract
 * of the PostgreSQL one.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import { buildView } from "@/lib/deck/builds/build-view";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { editBuildCardsRoute } from "@/app/api/decks/[id]/builds/[buildId]/cards/build-cards-handler";
import { reviewBuildRoute } from "./review-handler";

const DECK = { userId: "player-1", deckId: "deck-1" };
const ATRAXA = newDeckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const forests = (quantity: number) =>
  newDeckCard("Forest", { quantity, typeLine: "Basic Land — Forest" });
const swamps = (quantity: number) =>
  newDeckCard("Swamp", { quantity, typeLine: "Basic Land — Swamp" });
const STUDY = newDeckCard("Rhystic Study");

/** The build was made on 6 Forests and 6 Swamps, and holds 4 and 5; the main build then moved. */
const BEFORE = [ATRAXA, forests(6), swamps(6), STUDY];
const NOW = [ATRAXA, forests(8), swamps(9), STUDY];

const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((card, index) => ({
    notes: null,
    ...card,
    id: `row-${index}`,
    deckId: DECK.deckId,
  }));

let deck: InMemoryDeckBuilds;
let buildId: string;
let player: string;
let isAllowed: boolean;

beforeEach(async () => {
  player = DECK.userId;
  isAllowed = true;
  deck = inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    cards: stored(BEFORE),
  });
  const wanted = [ATRAXA, forests(4), swamps(5), STUDY];
  const created = await deck.store.create(DECK, {
    details: {
      name: "Table B2",
      description: null,
      targetBracket: null,
      manualBracket: null,
    },
    changes: changesBetween(BEFORE.map(buildCardOf), wanted.map(buildCardOf)),
    mainFingerprint: mainFingerprint(BEFORE),
  });
  if (created.kind !== "created") throw new Error(created.kind);
  buildId = created.summary.id;
  deck.setCards(stored(NOW));
});

const ports = () => ({
  store: deck.store,
  now: () => new Date("2026-12-28T14:32:10.000Z"),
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
});
const sent = (method: string, body: object) =>
  [
    new Request("http://localhost/api/decks/deck-1/builds/b/review", {
      method,
      body: JSON.stringify({ mainFingerprint: mainFingerprint(NOW), ...body }),
    }),
    { params: Promise.resolve({ id: DECK.deckId, buildId }) },
  ] as const;
const review = (body: object) =>
  reviewBuildRoute(ports())(...sent("POST", body));
const edit = (...edits: readonly object[]) =>
  editBuildCardsRoute(ports())(...sent("PATCH", { edits }));

const place = (name: string) => ({ name, zone: "main" });
const setLine = (name: string, quantity: number) => ({
  kind: "setLine",
  ...place(name),
  quantity,
  card: null,
});

/** The build as its owner sees it: "4 Forest", and what still waits for a decision. */
async function shown() {
  const found = await deck.store.find({ ...DECK, buildId });
  if (!found) throw new Error("No build");
  const view = buildView({
    main: found.main.cards.map(buildCardOf),
    changes: found.changes,
  });
  return {
    lines: view.lines.map(({ card }) => `${card.quantity} ${card.name}`),
    held: view.held.map((held) =>
      held.target === "line" ? held.name : held.slot
    ),
  };
}
const UNTOUCHED = {
  lines: ["8 Forest", "1 Rhystic Study", "9 Swamp"],
  held: ["Forest", "Swamp"],
};

describe("an edit of a build with changes to review", () => {
  it("is refused with 409 and stores nothing, whatever card it is about (4.4)", async () => {
    const response = await edit(setLine("Rhystic Study", 0));

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      reason: "held",
      subject: "Forest",
    });
    expect(await shown()).toEqual(UNTOUCHED);
  });

  it("is taken once every change is settled", async () => {
    await review({
      decisions: [
        { kind: "keepMine", place: place("Forest") },
        { kind: "takeMain", place: place("Swamp") },
      ],
    });

    expect((await edit(setLine("Rhystic Study", 0))).status).toBe(200);
    expect((await shown()).lines).toEqual(["4 Forest", "9 Swamp"]);
  });
});

describe("POST /api/decks/[id]/builds/[buildId]/review", () => {
  it("keeps mine, against the main build of now, and leaves the other change alone", async () => {
    const response = await review({
      decisions: [{ kind: "keepMine", place: place("Forest") }],
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).changes).toMatchObject([
      { change: { name: "Forest", expected: { quantity: 8 } } },
      { change: { name: "Swamp", expected: { quantity: 6 } } },
    ]);
    expect(await shown()).toEqual({
      lines: ["4 Forest", "1 Rhystic Study", "9 Swamp"],
      held: ["Swamp"],
    });
  });

  it("takes the main build's, or another number of copies", async () => {
    await review({
      decisions: [
        { kind: "takeMain", place: place("Forest") },
        { kind: "edit", edit: setLine("Swamp", 7) },
      ],
    });

    expect(await shown()).toEqual({
      lines: ["8 Forest", "1 Rhystic Study", "7 Swamp"],
      held: [],
    });
  });

  it("answers the same to a review sent again after a lost answer", async () => {
    const decisions = [
      { kind: "keepMine", place: place("Forest") },
      { kind: "edit", edit: setLine("Swamp", 7) },
    ];
    const first = await (await review({ decisions })).json();

    expect(await (await review({ decisions })).json()).toEqual(first);
  });

  it("stores no decision when one of them cannot be made", async () => {
    deck.setCards(stored([ATRAXA, swamps(9), STUDY]));

    // Nobody holds a Forest any more, so there is no card to keep.
    const response = await review({
      mainFingerprint: mainFingerprint([ATRAXA, swamps(9), STUDY]),
      decisions: [
        { kind: "takeMain", place: place("Swamp") },
        { kind: "keepMine", place: place("Forest") },
      ],
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      reason: "no-such-card",
      subject: "Forest",
    });
    expect((await shown()).held).toEqual(["Forest", "Swamp"]);
  });

  it("never lets an edit of another card through", async () => {
    await review({
      decisions: [{ kind: "edit", edit: setLine("Rhystic Study", 0) }],
    });

    expect(await shown()).toEqual(UNTOUCHED);
  });

  it("refuses a review of a main build that changed since (4.8)", async () => {
    const response = await review({
      mainFingerprint: mainFingerprint(BEFORE),
      decisions: [{ kind: "keepMine", place: place("Forest") }],
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "main-changed" });
    expect(await shown()).toEqual(UNTOUCHED);
  });

  it("records the main build reviewed, once nothing is left to settle (4.6)", async () => {
    const early = await review({ reviewed: true });
    expect(early.status).toBe(409);
    expect(await early.json()).toMatchObject({ reason: "held" });

    await review({
      decisions: ["Forest", "Swamp"].map((name) => ({
        kind: "keepMine",
        place: place(name),
      })),
    });
    const response = await review({ reviewed: true });

    expect(response.status).toBe(200);
    const { reviewedSnapshotId } = await response.json();
    const found = await deck.store.find({ ...DECK, buildId });
    expect(found?.reviewedSnapshotId).toBe(reviewedSnapshotId);
    expect(
      await deck.store.readSnapshot(DECK, reviewedSnapshotId)
    ).toMatchObject({ cardList: NOW.map(({ name }) => ({ name })) });
  });

  it("answers another player as if there were no such build", async () => {
    player = "somebody-else";

    const decisions = [{ kind: "takeMain", place: place("Forest") }];
    expect((await review({ decisions })).status).toBe(404);
    expect((await review({ reviewed: true })).status).toBe(404);

    player = DECK.userId;
    expect(await shown()).toEqual(UNTOUCHED);
  });

  it("refuses past the player's budget", async () => {
    isAllowed = false;

    expect((await review({ reviewed: true })).status).toBe(429);
  });

  it.each([
    ["nothing to do", {}],
    ["no decision", { decisions: [] }],
    [
      "both at once",
      {
        decisions: [{ kind: "keepMine", place: place("Forest") }],
        reviewed: true,
      },
    ],
    [
      "an unknown choice",
      { decisions: [{ kind: "guess", place: place("Forest") }] },
    ],
    [
      "an unknown zone",
      {
        decisions: [
          { kind: "keepMine", place: { name: "Forest", zone: "hand" } },
        ],
      },
    ],
    [
      "an edit that follows the main build",
      {
        decisions: [
          {
            kind: "edit",
            edit: { kind: "followMainLine", ...place("Forest") },
          },
        ],
      },
    ],
  ])("refuses %s", async (_what, body) => {
    expect((await review(body)).status).toBe(400);
    expect(await shown()).toEqual(UNTOUCHED);
  });
});
