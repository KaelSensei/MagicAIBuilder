/**
 * The shared contract of the deck build port (ADR 0005): what every `DeckBuildStore` must do, on
 * the fake and on PostgreSQL.
 *
 * Callers: `deck-build-store.test.ts` and `prisma-deck-build-store.prisma.test.ts`.
 *
 * @module deck/builds/testing/deck-build-store-contract
 */
import { beforeEach, describe, expect, it } from "vitest";
import { editBuild } from "@/lib/deck/builds/build-edits";
import { MAX_BUILDS_PER_DECK } from "@/lib/deck/builds/build-limits";
import {
  buildCardOf,
  changesBetween,
  type BuildCard,
} from "@/lib/deck/builds/build-rows";
import type {
  BuildCardsEdit,
  DeckBuildStore,
  MainReviewed,
  MainRewrite,
  MainRewriteRequest,
  NewBuild,
  PlayerBuild,
  PlayerDeck,
} from "@/lib/deck/builds/deck-build-store";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import { listsFingerprint } from "@/lib/deck/builds/lists-fingerprint";
import { mainWrite } from "@/lib/deck/builds/main-write";
import type {
  CommandZoneFields,
  NewDeckCard,
} from "@/lib/deck/deck-repository-port";
import { restoredDeckCards } from "@/lib/deck/snapshot-restore";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";

/** One deck in a store of its own. */
export interface DeckBuildHarness {
  readonly store: DeckBuildStore;
  readonly deck: PlayerDeck;
  /** Replaces the deck's cards, as another write would. */
  readonly setCards: (cards: readonly NewDeckCard[]) => Promise<void>;
  /** @returns the deck's own record of its command zone, and its version */
  readonly readDeck: () => Promise<
    Required<CommandZoneFields> & { readonly version: number }
  >;
  /** @returns the id of a snapshot of this deck */
  readonly addSnapshot: (cardList: readonly NewDeckCard[]) => Promise<string>;
}

/** The main build of the contract. */
export const MAIN: readonly NewDeckCard[] = [
  newDeckCard("Atraxa, Praetors' Voice", {
    isCommander: true,
    category: "commander",
  }),
  newDeckCard("Forest", { quantity: 6 }),
  newDeckCard("Rhystic Study", { isGameChanger: true }),
];

const REMORA = newDeckCard("Mystic Remora", {
  price: 4.25,
  colorIdentity: ["U"],
});

const details = (name: string) => ({
  name,
  description: null,
  targetBracket: null,
  manualBracket: null,
});

const cardsOf = (rows: readonly NewDeckCard[]): readonly BuildCard[] =>
  rows.map(buildCardOf);

/** One card out, one card in, four Forests in place of six. */
const CHANGES = changesBetween(
  cardsOf(MAIN),
  cardsOf([MAIN[0], { ...MAIN[1], quantity: 4 }, REMORA])
);

/** One card in, in a printing of its own. */
const [ADDED] = changesBetween([], cardsOf([REMORA]));

/** An edit that keeps every change but the first. */
const dropFirstChange = (): BuildCardsEdit => ({
  mainFingerprint: mainFingerprint(MAIN),
  edit: ({ changes }) => ({
    kind: "edited",
    changes: changes.slice(1).map(({ change, card }, position) => ({
      change: change.target === "line" ? { ...change, position } : change,
      card,
    })),
  }),
});

/** The main build given, reviewed by the player. */
const asReviewed = (
  main: readonly NewDeckCard[] = MAIN,
  refusal: MainReviewed["refusal"] = () => null
): MainReviewed => ({
  mainFingerprint: mainFingerprint(main),
  refusal,
  snapshotName: "Review",
});

/**
 * Registers the contract cases.
 *
 * @param seed - stores a new deck of a new player with these cards
 */
export function describeDeckBuildStoreContract(
  seed: (cards: readonly NewDeckCard[]) => Promise<DeckBuildHarness>
): void {
  let harness: DeckBuildHarness;
  let elsewhere: readonly (readonly [string, PlayerDeck])[];

  beforeEach(async () => {
    harness = await seed(MAIN);
    elsewhere = [
      ["another player", { ...harness.deck, userId: "somebody-else" }],
      ["a deck that does not exist", { ...harness.deck, deckId: "no-deck" }],
    ];
  });

  const create = (name: string, overrides: Partial<NewBuild> = {}) =>
    harness.store.create(harness.deck, {
      details: details(name),
      changes: CHANGES,
      mainFingerprint: mainFingerprint(MAIN),
      ...overrides,
    });
  const created = async (name: string): Promise<PlayerBuild> => {
    const result = await create(name);
    if (result.kind !== "created") throw new Error(result.kind);
    return { ...harness.deck, buildId: result.summary.id };
  };
  const summaries = async () => {
    const { userId, deckId } = harness.deck;
    const [whole] = await harness.store.readWhole(userId, [deckId]);
    return whole.builds.map(({ summary }) => summary);
  };
  const readWhole = async () => {
    const { userId, deckId } = harness.deck;
    const [whole] = await harness.store.readWhole(userId, [deckId]);
    return whole;
  };
  const fingerprint = async () => listsFingerprint(await readWhole());
  const names = async () => (await summaries()).map(({ name }) => name);

  describe("who sees a build (9.1)", () => {
    const shown = () => {
      const { userId, deckId } = harness.deck;
      return harness.store.shownBuilds(userId, [deckId, "no-deck"]);
    };

    it("is its owner alone until they show it, and again once they hide it", async () => {
      const { store } = harness;
      const b2 = await created("Table B2");
      await created("Budget");
      expect(await shown()).toEqual([]);

      expect(await store.edit(b2, { visibility: "withDeck" })).toBe("edited");
      expect(await shown()).toEqual([b2.buildId]);

      // Another edit says nothing of who sees it.
      await store.edit(b2, { name: "B2", assembledSeparately: true });
      expect(await shown()).toEqual([b2.buildId]);

      await store.edit(b2, { visibility: "private" });
      expect(await shown()).toEqual([]);
    });

    it("is not told of a deck that is not the player's", async () => {
      const b2 = await created("Table B2");
      await harness.store.edit(b2, { visibility: "withDeck" });
      for (const [whose, { userId, deckId }] of elsewhere) {
        expect(
          await harness.store.shownBuilds(userId, [deckId]),
          whose
        ).toEqual([]);
      }
    });
  });

  describe("the count of copies", () => {
    const decks = () => [harness.deck.deckId, "no-deck"];
    const counted = () =>
      harness.store.countedBuilds(harness.deck.userId, decks());
    const separate = () =>
      harness.store.separateBuilds(harness.deck.userId, decks());

    it("reads each build with its changes, in the player's order", async () => {
      const { deckId } = harness.deck;
      expect(await counted()).toEqual([]);
      const first = await created("Table B2");
      const second = await created("Budget");

      expect(await counted()).toEqual([
        {
          deckId,
          id: first.buildId,
          name: "Table B2",
          assembledSeparately: false,
          changes: CHANGES,
        },
        {
          deckId,
          id: second.buildId,
          name: "Budget",
          assembledSeparately: false,
          changes: CHANGES,
        },
      ]);
      expect(await separate()).toEqual([]);
    });

    it("keeps the mark of a build assembled separately until the player takes it off", async () => {
      const { store } = harness;
      await created("Table B2");
      const paper = await created("Paper");
      const marks = async () =>
        (await counted()).map(({ name, assembledSeparately }) => [
          name,
          assembledSeparately,
        ]);

      expect(await store.edit(paper, { assembledSeparately: true })).toBe(
        "edited"
      );
      expect(await separate()).toEqual([paper.buildId]);
      expect(await marks()).toEqual([
        ["Table B2", false],
        ["Paper", true],
      ]);

      // Another edit says nothing of the mark, so it stays.
      await store.edit(paper, { name: "Paper deck" });
      expect(await separate()).toEqual([paper.buildId]);

      await store.edit(paper, { assembledSeparately: false });
      expect(await separate()).toEqual([]);
    });

    it("answers nothing about a deck that is not the player's", async () => {
      const paper = await created("Paper");
      await harness.store.edit(paper, { assembledSeparately: true });
      for (const [whose, { userId, deckId }] of elsewhere) {
        expect(
          await harness.store.countedBuilds(userId, [deckId]),
          whose
        ).toEqual([]);
        expect(
          await harness.store.separateBuilds(userId, [deckId]),
          whose
        ).toEqual([]);
      }
      expect(
        await harness.store.countedBuilds(harness.deck.userId, [])
      ).toEqual([]);
    });
  });

  describe("every build at once", () => {
    const both = () => [harness.deck.deckId, "no-deck"];

    it("names the decks that have a build besides the main one", async () => {
      const { userId } = harness.deck;
      expect(await harness.store.decksWithBuilds(userId, both())).toEqual([]);
      await create("Table B2");
      await create("Table B3");

      expect(await harness.store.decksWithBuilds(userId, both())).toEqual([
        harness.deck.deckId,
      ]);
    });

    it("reads a deck with its cards, its brackets and each build's changes", async () => {
      await create("Table B2");
      await create("Same cards", { changes: [] });

      const [read, ...others] = await harness.store.readWhole(
        harness.deck.userId,
        both()
      );

      expect(others).toEqual([]);
      expect(read).toMatchObject({
        deckId: harness.deck.deckId,
        main: { format: "commander", targetBracket: 3, manualBracket: null },
        builds: [
          { summary: { name: "Table B2" }, changes: CHANGES },
          { summary: { name: "Same cards" }, changes: [] },
        ],
      });
      expect(read.main.cards).toHaveLength(MAIN.length);
    });

    it("answers another player nothing", async () => {
      await create("Table B2");

      expect(
        await harness.store.decksWithBuilds("somebody-else", both())
      ).toEqual([]);
      expect(await harness.store.readWhole("somebody-else", both())).toEqual(
        []
      );
    });
  });

  describe("create", () => {
    it("stores a build that reads back with the same changes and cards", async () => {
      const result = await create("Table B2", {
        details: {
          name: "Table B2",
          description: "For the shop",
          targetBracket: 2,
          manualBracket: null,
        },
      });

      expect(result).toMatchObject({
        kind: "created",
        summary: {
          name: "Table B2",
          slug: "table-b2",
          description: "For the shop",
          targetBracket: 2,
          manualBracket: null,
          position: 0,
          changeCount: CHANGES.length,
        },
      });
      if (result.kind !== "created") throw new Error("Not created");
      const { summary } = result;
      const build = { ...harness.deck, buildId: summary.id };
      const found = await harness.store.find(build);
      expect(found?.summary).toEqual(summary);
      expect(found?.changes).toEqual(CHANGES);
      expect(found?.main.cards.map(({ name }) => name).toSorted()).toEqual(
        MAIN.map(({ name }) => name).toSorted()
      );
      expect(await summaries()).toEqual([summary]);
    });

    it("puts each build after the others, at an address of its own", async () => {
      await create("Table B2");
      await create("Table: B2");

      expect(
        (await summaries()).map(({ slug, position }) => [slug, position])
      ).toEqual([
        ["table-b2", 0],
        ["table-b2-2", 1],
      ]);
    });

    it("refuses a build computed against another main build", async () => {
      await harness.setCards([...MAIN, REMORA]);

      expect(await create("Table B2")).toEqual({ kind: "stale" });
      expect(await names()).toEqual([]);
    });

    it("stores one build of a name, however many ask at once", async () => {
      const results = await Promise.all(
        Array.from({ length: 4 }, () => create("Table B2"))
      );

      expect(results.map(({ kind }) => kind).toSorted()).toEqual([
        "created",
        "name-taken",
        "name-taken",
        "name-taken",
      ]);
      expect(await names()).toEqual(["Table B2"]);
    });

    it("never passes the limit of builds, however many ask at once", async () => {
      const upTo = Array.from({ length: MAX_BUILDS_PER_DECK - 1 }, (_, i) => i);
      for (const index of upTo) await create(`Build ${index}`);

      const results = await Promise.all(
        ["One", "Two", "Three"].map((name) => create(name))
      );

      expect(results.map(({ kind }) => kind).toSorted()).toEqual([
        "created",
        "too-many-builds",
        "too-many-builds",
      ]);
      expect(await names()).toHaveLength(MAX_BUILDS_PER_DECK);
    });
  });

  describe("another player's deck and one that does not exist", () => {
    it("answer the same to every call", async () => {
      const { buildId } = await created("Table B2");
      const snapshotId = await harness.addSnapshot(MAIN);
      const { store } = harness;

      for (const [whose, deck] of elsewhere) {
        const build = { ...deck, buildId };
        expect(
          {
            main: await store.readMain(deck),
            snapshot: await store.readSnapshot(deck, snapshotId),
            found: await store.find(build),
            created: await store.create(deck, {
              details: details("Mine now"),
              changes: [],
              mainFingerprint: mainFingerprint(MAIN),
            }),
            edited: await store.edit(build, { name: "Mine now" }),
            cards: await store.editCards(build, dropFirstChange()),
            reviewed: await store.markReviewed(build, asReviewed()),
            rewritten: await store.rewriteMain(build, {
              listsFingerprint: await fingerprint(),
              snapshotName: null,
              rewrite: () => ({ refusal: "asked" }),
            }),
            removed: await store.remove(build),
          },
          whose
        ).toEqual({
          main: null,
          snapshot: null,
          found: null,
          created: { kind: "not-found" },
          edited: "not-found",
          cards: { kind: "not-found" },
          reviewed: { kind: "not-found" },
          rewritten: { kind: "not-found" },
          removed: "not-found",
        });
      }
      expect(await names()).toEqual(["Table B2"]);
    });

    it("read a snapshot of this deck only", async () => {
      const snapshotId = await harness.addSnapshot([REMORA]);
      const { store, deck } = harness;

      expect(await store.readSnapshot(deck, snapshotId)).toMatchObject({
        cardList: [{ name: "Mystic Remora" }],
      });
      expect(await store.readSnapshot(deck, "no-snapshot")).toBeNull();
    });
  });

  describe("edit", () => {
    it("writes the details given and keeps the others, the address and the changes", async () => {
      const build = await created("Table B2");

      const edited = await harness.store.edit(build, {
        name: "Shop night",
        targetBracket: 2,
      });

      expect(edited).toBe("edited");
      const found = await harness.store.find(build);
      expect(found?.summary).toMatchObject({
        name: "Shop night",
        slug: "table-b2",
        description: null,
        targetBracket: 2,
      });
      expect(found?.changes).toEqual(CHANGES);
    });

    it("refuses the name of another build, not its own", async () => {
      const build = await created("Table B2");
      await created("Budget");

      expect(await harness.store.edit(build, { name: "Budget" })).toBe(
        "name-taken"
      );
      expect(await harness.store.edit(build, { name: "Table B2" })).toBe(
        "edited"
      );
      expect(await names()).toEqual(["Table B2", "Budget"]);
    });
  });

  describe("editCards", () => {
    it("gives the rule the build as stored, and stores what it answers", async () => {
      const build = await created("Table B2");
      const other = await created("Budget");
      let given: unknown;

      const result = await harness.store.editCards(build, {
        mainFingerprint: mainFingerprint(MAIN),
        edit: (stored) => {
          given = {
            format: stored.format,
            changes: stored.changes,
            main: stored.main.map(({ name }) => name).toSorted(),
          };
          return { kind: "edited", changes: [ADDED] };
        },
      });

      expect(given).toEqual({
        format: "commander",
        changes: CHANGES,
        main: MAIN.map(({ name }) => name).toSorted(),
      });
      expect(result).toEqual({ kind: "edited", changes: [ADDED] });
      const found = await harness.store.find(build);
      expect(found?.changes).toEqual([ADDED]);
      expect(found?.summary.changeCount).toBe(1);
      expect((await harness.store.find(other))?.changes).toEqual(CHANGES);
      const main = await harness.store.readMain(harness.deck);
      expect(main && mainFingerprint(main.cards)).toBe(mainFingerprint(MAIN));
    });

    it("stores nothing when the rule refuses", async () => {
      const build = await created("Table B2");
      const refused = {
        kind: "refused",
        reason: "copy-limit",
        subject: "Rhystic Study",
      } as const;

      expect(
        await harness.store.editCards(build, {
          mainFingerprint: mainFingerprint(MAIN),
          edit: () => refused,
        })
      ).toEqual(refused);
      expect((await harness.store.find(build))?.changes).toEqual(CHANGES);
    });

    it("refuses an edit made against another main build, without asking the rule", async () => {
      const build = await created("Table B2");
      await harness.setCards([...MAIN, REMORA]);
      let asked = 0;

      const result = await harness.store.editCards(build, {
        mainFingerprint: mainFingerprint(MAIN),
        edit: () => {
          asked++;
          return { kind: "edited", changes: [] };
        },
      });

      expect(result).toEqual({ kind: "stale" });
      expect(asked).toBe(0);
      expect((await harness.store.find(build))?.changes).toEqual(CHANGES);
    });

    it("gives a build another commander, and then an empty slot, in place of the last change", async () => {
      const build = await created("Table B2");
      const seat = (card: BuildCard | null): BuildCardsEdit => ({
        mainFingerprint: mainFingerprint(MAIN),
        edit: (stored) =>
          editBuild(stored, [{ kind: "setSlot", slot: "commander", card }]),
      });
      const [krenko] = cardsOf([
        {
          ...REMORA,
          name: "Krenko, Mob Boss",
          category: "commander",
          isCommander: true,
        },
      ]);
      const slots = async () =>
        (await harness.store.find(build))?.changes.flatMap((stored) =>
          stored.change.target === "commandSlot" ? stored : []
        );

      await harness.store.editCards(build, seat(krenko));
      expect(await slots()).toMatchObject([
        { change: { slot: "commander", value: krenko.name }, card: krenko },
      ]);
      await harness.store.editCards(build, seat(null));
      expect(await slots()).toMatchObject([
        { change: { slot: "commander", value: null }, card: null },
      ]);
    });

    it("loses no edit when two arrive at once", async () => {
      const build = await created("Table B2");

      await Promise.all([
        harness.store.editCards(build, dropFirstChange()),
        harness.store.editCards(build, dropFirstChange()),
      ]);

      expect((await harness.store.find(build))?.changes).toHaveLength(
        CHANGES.length - 2
      );
    });
  });

  describe("markReviewed", () => {
    const pointer = async (build: PlayerBuild) =>
      (await harness.store.find(build))?.reviewedSnapshotId;
    const kept = async (build: PlayerBuild, reviewed = asReviewed()) => {
      const result = await harness.store.markReviewed(build, reviewed);
      if (result.kind !== "reviewed") throw new Error(result.kind);
      return result.snapshotId;
    };

    it("points the build at a saved version of the main build, and changes no card", async () => {
      const build = await created("Table B2");
      const other = await created("Budget");
      expect(await pointer(build)).toBeNull();

      const snapshotId = await kept(build);

      expect(await pointer(build)).toBe(snapshotId);
      expect(await pointer(other)).toBeNull();
      const version = await harness.store.readSnapshot(
        harness.deck,
        snapshotId
      );
      expect(mainFingerprint(restoredDeckCards("", version?.cardList))).toBe(
        mainFingerprint(MAIN)
      );
      expect((await harness.store.find(build))?.changes).toEqual(CHANGES);
    });

    it("uses a version again when it holds the very same cards, printings included", async () => {
      const build = await created("Table B2");
      const same = await harness.addSnapshot(MAIN);
      expect(await kept(build)).toBe(same);

      const reprinted = [
        ...MAIN.slice(0, 2),
        { ...MAIN[2], scryfallId: "another-printing" },
      ];
      await harness.setCards(reprinted);

      expect(await kept(build, asReviewed(reprinted))).not.toBe(same);
    });

    it("saves nothing when the rule refuses, or for another main build", async () => {
      const build = await created("Table B2");
      const refusal = { reason: "held", subject: "Forest" } as const;

      expect(
        await harness.store.markReviewed(
          build,
          asReviewed(MAIN, ({ changes }) =>
            changes.length === CHANGES.length ? refusal : null
          )
        )
      ).toEqual({ kind: "refused", ...refusal });
      expect(
        await harness.store.markReviewed(build, asReviewed([REMORA]))
      ).toEqual({ kind: "stale" });
      expect(await pointer(build)).toBeNull();
    });
  });

  describe("rewriteMain", () => {
    const KRENKO = newDeckCard("Krenko, Mob Boss", {
      isCommander: true,
      category: "commander",
    });
    /** Krenko leads, four Forests in place of six, and Mystic Remora is in. */
    const AFTER = [
      KRENKO,
      { ...MAIN[1], quantity: 4 },
      { ...MAIN[2], notes: "Keep" },
      REMORA,
    ];
    const moved = changesBetween(cardsOf(MAIN), cardsOf(AFTER));
    const asked = async (
      over: Partial<MainRewrite> = {}
    ): Promise<MainRewriteRequest<string>> => ({
      listsFingerprint: await fingerprint(),
      snapshotName: "Before",
      rewrite: ({ rows }) => ({
        write: mainWrite(rows, moved),
        builds: [],
        ...over,
      }),
    });
    /** Everything a rewrite may touch. */
    const everything = async () => {
      const { main, builds } = await readWhole();
      return {
        deck: await harness.readDeck(),
        rows: main.cards.toSorted((left, right) =>
          left.id < right.id ? -1 : 1
        ),
        brackets: [main.targetBracket, main.manualBracket],
        builds: builds.map(({ summary: { id, name }, changes }) => ({
          id,
          name,
          changes,
        })),
      };
    };

    it("gives the rule every list as stored", async () => {
      const { buildId } = await created("Table B2");
      let given: unknown;
      const request = await asked();

      await harness.store.rewriteMain(
        { ...harness.deck, buildId },
        {
          ...request,
          rewrite: (stored) => {
            given = {
              ...stored,
              main: stored.main.map(({ name }) => name).toSorted(),
              rows: stored.rows.map(({ name }) => name).toSorted(),
            };
            return { refusal: "seen" };
          },
        }
      );

      const cardNames = MAIN.map(({ name }) => name).toSorted();
      expect(given).toMatchObject({
        format: "commander",
        main: cardNames,
        rows: cardNames,
        brackets: { targetBracket: 3, manualBracket: null },
        builds: [
          {
            id: buildId,
            name: "Table B2",
            targetBracket: null,
            manualBracket: null,
            changes: CHANGES,
          },
        ],
      });
    });

    it("stores the rows, the command zone, the brackets and the builds, and keeps the old main build", async () => {
      const build = await created("Table B2");
      const other = await created("Budget");
      const before = await everything();

      const result = await harness.store.rewriteMain(
        build,
        await asked({
          builds: [{ id: build.buildId, changes: [ADDED] }],
          brackets: { targetBracket: 2, manualBracket: 1 },
          newBuild: { details: details("Previous main"), changes: CHANGES },
        })
      );

      if (result.kind !== "rewritten") throw new Error(result.kind);
      expect(result.listsFingerprint).toBe(await fingerprint());
      const after = await everything();
      expect(mainFingerprint(after.rows)).toBe(mainFingerprint(AFTER));
      expect(after.deck).toMatchObject({
        commanderId: KRENKO.scryfallId,
        commanderName: KRENKO.name,
        partnerId: null,
        companionId: null,
      });
      expect(after.deck.version).toBeGreaterThan(before.deck.version);
      expect(after.brackets).toEqual([2, 1]);
      expect(after.builds).toEqual([
        { id: build.buildId, name: "Table B2", changes: [ADDED] },
        { id: other.buildId, name: "Budget", changes: CHANGES },
        { id: expect.any(String), name: "Previous main", changes: CHANGES },
      ]);
      // A row the rewrite does not name is the same row.
      const study = before.rows.find(({ name }) => name === "Rhystic Study");
      expect(after.rows).toContainEqual(study);

      const kept = await harness.store.readSnapshot(
        harness.deck,
        result.snapshotId ?? ""
      );
      expect(mainFingerprint(restoredDeckCards("", kept?.cardList))).toBe(
        mainFingerprint(MAIN)
      );
    });

    it("moves the mark of the build named to the new one, and marks nothing without it", async () => {
      const { store, deck } = harness;
      const paper = await created("Paper");
      const separate = async () => {
        const marked = await store.separateBuilds(deck.userId, [deck.deckId]);
        const all = await store.countedBuilds(deck.userId, [deck.deckId]);
        return all
          .filter(({ id }) => marked.includes(id))
          .map(({ name }) => name);
      };
      const taking = async (
        name: string,
        takesMarkOf: string
      ): Promise<MainRewriteRequest<string>> => ({
        ...(await asked()),
        rewrite: ({ rows }) => ({
          write: mainWrite(rows, []),
          builds: [],
          newBuild: { details: details(name), changes: CHANGES, takesMarkOf },
        }),
      });

      await store.rewriteMain(paper, await taking("First", paper.buildId));
      expect(await separate()).toEqual([]);

      await store.edit(paper, { assembledSeparately: true });
      await store.rewriteMain(paper, await taking("Second", paper.buildId));
      expect(await separate()).toEqual(["Second"]);
    });

    it("keeps no version when none is asked for", async () => {
      const build = await created("Table B2");

      expect(
        await harness.store.rewriteMain(build, {
          ...(await asked()),
          snapshotName: null,
        })
      ).toMatchObject({ kind: "rewritten", snapshotId: null });
    });

    it("stores nothing when the rule refuses", async () => {
      const build = await created("Table B2");
      const before = await everything();

      expect(
        await harness.store.rewriteMain(build, {
          ...(await asked()),
          rewrite: () => ({ refusal: "No" }),
        })
      ).toEqual({ kind: "refused", refusal: "No" });
      expect(await everything()).toEqual(before);
    });

    it("stores nothing for lists the player did not see: another main build, or another build", async () => {
      const build = await created("Table B2");
      const other = await created("Budget");
      const seen = await asked();

      await harness.store.editCards(other, dropFirstChange());
      expect(await harness.store.rewriteMain(build, seen)).toEqual({
        kind: "stale",
      });

      const again = await asked();
      await harness.setCards([...MAIN, REMORA]);
      const before = await everything();
      expect(await harness.store.rewriteMain(build, again)).toEqual({
        kind: "stale",
      });
      expect(await everything()).toEqual(before);
    });

    it("finds no build that was deleted meanwhile", async () => {
      const build = await created("Table B2");
      const request = await asked();
      await harness.store.remove(build);

      expect(await harness.store.rewriteMain(build, request)).toEqual({
        kind: "not-found",
      });
    });

    it("stores nothing at all when one part cannot be stored", async () => {
      const build = await created("Table B2");
      const before = await everything();
      const request = await asked({
        // The name another build has: refused last, after the rows and the version.
        newBuild: { details: details("Table B2"), changes: [] },
      });

      await expect(harness.store.rewriteMain(build, request)).rejects.toThrow();

      expect(await everything()).toEqual(before);
    });

    it("is made once when it is asked twice at once", async () => {
      const build = await created("Table B2");
      const request = await asked();

      const results = await Promise.all([
        harness.store.rewriteMain(build, request),
        harness.store.rewriteMain(build, request),
      ]);

      expect(results.map(({ kind }) => kind).toSorted()).toEqual([
        "rewritten",
        "stale",
      ]);
    });
  });

  describe("remove", () => {
    it("removes the build alone, once", async () => {
      const build = await created("Table B2");
      await created("Budget");

      expect(await harness.store.remove(build)).toBe("removed");
      expect(await harness.store.remove(build)).toBe("not-found");

      expect(await names()).toEqual(["Budget"]);
      const main = await harness.store.readMain(harness.deck);
      expect(main && mainFingerprint(main.cards)).toBe(mainFingerprint(MAIN));
    });
  });

  it("keeps a build as it is when the main build changes", async () => {
    const build = await created("Table B2");

    await harness.setCards([REMORA]);

    const found = await harness.store.find(build);
    expect(found?.changes).toEqual(CHANGES);
    expect(found?.main.cards.map(({ name }) => name)).toEqual([
      "Mystic Remora",
    ]);
  });
}
