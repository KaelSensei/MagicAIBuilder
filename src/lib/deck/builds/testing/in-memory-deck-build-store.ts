/**
 * The deck build store in memory, for the use case and route tests.
 *
 * Deck building, test kit. It passes the contract of the Prisma adapter. A test changes the deck
 * itself through `setCards`, as a card write or a snapshot restore would.
 *
 * @module deck/builds/testing/in-memory-deck-build-store
 */
import type { StoredDeckCard } from "@/lib/deck/deck-repository-port";
import { MAX_BUILDS_PER_DECK } from "@/lib/deck/builds/build-limits";
import {
  buildCardOf,
  type BuildChangeWithCard,
} from "@/lib/deck/builds/build-rows";
import { buildSlug } from "@/lib/deck/builds/build-slug";
import type {
  BuildSummary,
  DeckBuildStore,
  MainBuild,
  PlayerBuild,
  PlayerDeck,
} from "@/lib/deck/builds/deck-build-store";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import { versionOfMain } from "@/lib/deck/builds/reviewed-main";

interface StoredBuild {
  readonly summary: BuildSummary;
  readonly changes: readonly BuildChangeWithCard[];
  readonly reviewedSnapshotId: string | null;
}

interface StoredDeck extends PlayerDeck {
  main: MainBuild;
  readonly snapshots: Map<string, unknown>;
  builds: readonly StoredBuild[];
}

/** The store, and what a test does to the deck beside it. */
export interface InMemoryDeckBuilds {
  readonly store: DeckBuildStore;
  readonly setCards: (cards: readonly StoredDeckCard[]) => void;
  /** @returns the snapshot's id */
  readonly addSnapshot: (cardList: unknown) => string;
}

/** A deck to hold: its target is 3 and it has no bracket set by hand, unless told otherwise. */
type HeldDeck = PlayerDeck &
  Omit<MainBuild, "targetBracket" | "manualBracket"> &
  Partial<MainBuild>;

/** @param deck - the only deck there is */
export function inMemoryDeckBuildStore(deck: HeldDeck): InMemoryDeckBuilds {
  const { userId, deckId, name, format, cards } = deck;
  const { targetBracket = 3, manualBracket = null } = deck;
  const held: StoredDeck = {
    userId,
    deckId,
    main: { name, format, targetBracket, manualBracket, cards },
    snapshots: new Map(),
    builds: [],
  };
  let ids = 0;
  const owned = (asked: PlayerDeck) =>
    asked.userId === held.userId && asked.deckId === held.deckId ? held : null;
  const buildOf = (asked: PlayerBuild) =>
    owned(asked)?.builds.find(({ summary }) => summary.id === asked.buildId);
  const isNameTaken = (name: string | undefined, but?: string) =>
    held.builds.some(
      ({ summary }) => summary.name === name && summary.id !== but
    );

  const addSnapshot = (cardList: unknown): string => {
    const id = `snapshot-${held.snapshots.size + 1}`;
    held.snapshots.set(id, cardList);
    return id;
  };
  const versions = {
    listRecentSnapshots: async (_deckId: string, limit: number) =>
      [...held.snapshots]
        .map(([id, cardList]) => ({ id, cardList }))
        .toReversed()
        .slice(0, limit),
    createSnapshot: async ({ cardList }: { readonly cardList: unknown }) =>
      addSnapshot(cardList),
  };

  const store: DeckBuildStore = {
    readMain: async (asked) => owned(asked)?.main ?? null,
    readSnapshot: async (asked, snapshotId) =>
      owned(asked) && held.snapshots.has(snapshotId)
        ? { cardList: held.snapshots.get(snapshotId) }
        : null,
    find: async (asked) => {
      const build = buildOf(asked);
      return build ? { main: held.main, ...build } : null;
    },
    decksWithBuilds: async (userId, deckIds) =>
      held.builds.length > 0
        ? deckIds.filter((deckId) => owned({ userId, deckId }))
        : [],
    readWhole: async (userId, deckIds) =>
      deckIds.flatMap((deckId) =>
        owned({ userId, deckId })
          ? [
              {
                deckId,
                main: held.main,
                builds: held.builds.map(({ summary, changes }) => ({
                  summary,
                  changes,
                })),
              },
            ]
          : []
      ),
    create: async (asked, { details, changes, mainFingerprint: expected }) => {
      if (!owned(asked)) return { kind: "not-found" };
      if (mainFingerprint(held.main.cards) !== expected) {
        return { kind: "stale" };
      }
      if (held.builds.length >= MAX_BUILDS_PER_DECK) {
        return { kind: "too-many-builds" };
      }
      if (isNameTaken(details.name)) return { kind: "name-taken" };
      const others = held.builds.map(({ summary }) => summary);
      const now = new Date();
      const summary: BuildSummary = {
        ...details,
        id: `build-${++ids}`,
        slug: buildSlug(
          details.name,
          others.map(({ slug }) => slug)
        ),
        position: (others.at(-1)?.position ?? -1) + 1,
        changeCount: changes.length,
        createdAt: now,
        updatedAt: now,
      };
      held.builds = [
        ...held.builds,
        { summary, changes, reviewedSnapshotId: null },
      ];
      return { kind: "created", summary };
    },
    edit: async (asked, details) => {
      const edited = buildOf(asked);
      if (!edited) return "not-found";
      if (isNameTaken(details.name, asked.buildId)) return "name-taken";
      held.builds = held.builds.map((build) =>
        build === edited
          ? {
              ...build,
              summary: { ...build.summary, ...details, updatedAt: new Date() },
            }
          : build
      );
      return "edited";
    },
    editCards: async (asked, { mainFingerprint: expected, edit }) => {
      const build = buildOf(asked);
      if (!build) return { kind: "not-found" };
      const { format: heldFormat, cards: rows } = held.main;
      if (mainFingerprint(rows) !== expected) return { kind: "stale" };
      const result = edit({
        format: heldFormat,
        main: rows.map(buildCardOf),
        changes: build.changes,
      });
      if (result.kind === "refused") return result;
      const { changes } = result;
      held.builds = held.builds.map((other) =>
        other === build
          ? {
              ...build,
              changes,
              summary: {
                ...build.summary,
                changeCount: changes.length,
                updatedAt: new Date(),
              },
            }
          : other
      );
      return result;
    },
    markReviewed: async (asked, reviewed) => {
      const build = buildOf(asked);
      if (!build) return { kind: "not-found" };
      const { format: heldFormat, cards: rows } = held.main;
      if (mainFingerprint(rows) !== reviewed.mainFingerprint) {
        return { kind: "stale" };
      }
      const refused = reviewed.refusal({
        format: heldFormat,
        main: rows.map(buildCardOf),
        changes: build.changes,
      });
      if (refused) return { kind: "refused", ...refused };
      const reviewedSnapshotId = await versionOfMain(versions, {
        deckId: asked.deckId,
        cards: rows,
        name: reviewed.snapshotName,
      });
      held.builds = held.builds.map((other) =>
        other === build ? { ...build, reviewedSnapshotId } : other
      );
      return { kind: "reviewed", snapshotId: reviewedSnapshotId };
    },
    remove: async (asked) => {
      const removed = buildOf(asked);
      if (!removed) return "not-found";
      held.builds = held.builds.filter((build) => build !== removed);
      return "removed";
    },
  };
  return {
    store,
    setCards: (rows) => {
      held.main = { ...held.main, cards: rows };
    },
    addSnapshot,
  };
}
