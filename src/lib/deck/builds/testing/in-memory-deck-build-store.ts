/**
 * The deck build store in memory, for the use case and route tests.
 *
 * Deck building, test kit. It passes the contract of the Prisma adapter. A test changes the deck
 * itself through `setCards`, as a card write or a snapshot restore would.
 *
 * @module deck/builds/testing/in-memory-deck-build-store
 */
import type {
  CommandZoneFields,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";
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
  NewBuild,
  PlayerBuild,
  PlayerDeck,
} from "@/lib/deck/builds/deck-build-store";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import { storedListsOf } from "@/lib/deck/builds/deck-build-cards";
import { versionOfMain } from "@/lib/deck/builds/reviewed-main";
import { listsFingerprint } from "@/lib/deck/builds/lists-fingerprint";
import { rowsAfterWrite } from "./rows-after-write";

interface StoredBuild {
  readonly summary: BuildSummary;
  readonly changes: readonly BuildChangeWithCard[];
  readonly reviewedSnapshotId: string | null;
}

interface StoredDeck extends PlayerDeck {
  main: MainBuild;
  /** The deck's own record of its command zone. */
  zone: Required<CommandZoneFields>;
  readonly snapshots: Map<string, unknown>;
  builds: readonly StoredBuild[];
}

/** The store, and what a test does to the deck beside it. */
export interface InMemoryDeckBuilds {
  readonly store: DeckBuildStore;
  readonly setCards: (cards: readonly StoredDeckCard[]) => void;
  /** The deck's own record of its command zone, and its version. */
  readonly readDeck: () => Required<CommandZoneFields> & {
    readonly version: number;
  };
  /** @returns the snapshot's id */
  readonly addSnapshot: (cardList: unknown) => string;
  /** Another deck, of any player: it can be read as a main build, and has no build. */
  readonly addDeck: (deck: HeldDeck) => void;
}

/** A deck to hold: its target is 3 and it has no bracket set by hand, unless told otherwise. */
type HeldDeck = PlayerDeck &
  Omit<MainBuild, "version" | "targetBracket" | "manualBracket"> &
  Partial<MainBuild>;

const withChanges = (
  build: StoredBuild,
  changes: readonly BuildChangeWithCard[]
): StoredBuild => ({
  ...build,
  changes,
  summary: {
    ...build.summary,
    changeCount: changes.length,
    updatedAt: new Date(),
  },
});

const mainBuildOf = ({
  userId: _userId,
  deckId: _deckId,
  ...main
}: HeldDeck): MainBuild => ({
  version: 0,
  targetBracket: 3,
  manualBracket: null,
  ...main,
});

/** @param deck - the deck whose builds are kept */
export function inMemoryDeckBuildStore(deck: HeldDeck): InMemoryDeckBuilds {
  const { userId, deckId } = deck;
  const others: HeldDeck[] = [];
  const held: StoredDeck = {
    userId,
    deckId,
    main: mainBuildOf(deck),
    zone: {
      commanderId: null,
      commanderName: null,
      partnerId: null,
      companionId: null,
      pairingType: "none",
    },
    snapshots: new Map(),
    builds: [],
  };
  /** The ids of the builds assembled separately. */
  const separate = new Set<string>();
  /** The ids of the builds shown with the deck. */
  const shown = new Set<string>();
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

  const newBuild = ({
    details,
    changes,
  }: Pick<NewBuild, "details" | "changes">): StoredBuild => {
    const others = held.builds.map(({ summary }) => summary);
    const now = new Date();
    return {
      summary: {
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
      },
      changes,
      reviewedSnapshotId: null,
    };
  };

  const store: DeckBuildStore = {
    readMain: async (asked) => {
      if (owned(asked)) return held.main;
      const other = others.find(
        ({ userId, deckId }) =>
          userId === asked.userId && deckId === asked.deckId
      );
      return other ? mainBuildOf(other) : null;
    },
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
    separateBuilds: async (userId, deckIds) =>
      deckIds.some((deckId) => owned({ userId, deckId })) ? [...separate] : [],
    shownBuilds: async (userId, deckIds) =>
      deckIds.some((deckId) => owned({ userId, deckId })) ? [...shown] : [],
    countedBuilds: async (userId, deckIds) =>
      deckIds.some((deckId) => owned({ userId, deckId }))
        ? held.builds.map(({ summary: { id, name }, changes }) => ({
            deckId: held.deckId,
            id,
            name,
            assembledSeparately: separate.has(id),
            changes,
          }))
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
      const build = newBuild({ details, changes });
      held.builds = [...held.builds, build];
      return { kind: "created", summary: build.summary };
    },
    edit: async (asked, { assembledSeparately, visibility, ...details }) => {
      const edited = buildOf(asked);
      if (!edited) return "not-found";
      if (isNameTaken(details.name, asked.buildId)) return "name-taken";
      if (assembledSeparately === true) separate.add(asked.buildId);
      if (assembledSeparately === false) separate.delete(asked.buildId);
      if (visibility === "withDeck") shown.add(asked.buildId);
      if (visibility === "private") shown.delete(asked.buildId);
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
        other === build ? withChanges(build, changes) : other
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
    rewriteMain: async (asked, request) => {
      if (!buildOf(asked)) return { kind: "not-found" };
      if (listsFingerprint(held) !== request.listsFingerprint) {
        return { kind: "stale" };
      }
      const { main } = held;
      const answer = request.rewrite(storedListsOf(held));
      if ("refusal" in answer) {
        return { kind: "refused", refusal: answer.refusal };
      }
      // Whatever may throw comes before the first change, as a transaction would undo it.
      const { write, builds, brackets } = answer;
      if (answer.newBuild && isNameTaken(answer.newBuild.details.name)) {
        throw new Error("Another build has the name");
      }
      const cards = rowsAfterWrite(main.cards, write);
      const added = answer.newBuild ? [newBuild(answer.newBuild)] : [];
      const rewritten = new Map(builds.map(({ id, changes }) => [id, changes]));
      const snapshotId =
        request.snapshotName === null ? null : addSnapshot(main.cards);
      held.main = {
        ...main,
        ...brackets,
        cards,
        version: main.version + 1,
      };
      const [taker] = added;
      if (taker && separate.delete(answer.newBuild?.takesMarkOf ?? "")) {
        separate.add(taker.summary.id);
      }
      held.zone = { ...held.zone, ...write.fields };
      held.builds = [
        ...held.builds.map((build) => {
          const changes = rewritten.get(build.summary.id);
          return changes ? withChanges(build, changes) : build;
        }),
        ...added,
      ];
      return {
        kind: "rewritten",
        snapshotId,
        listsFingerprint: listsFingerprint(held),
      };
    },
    remove: async (asked) => {
      const removed = buildOf(asked);
      if (!removed) return "not-found";
      separate.delete(asked.buildId);
      shown.delete(asked.buildId);
      held.builds = held.builds.filter((build) => build !== removed);
      return "removed";
    },
  };
  return {
    store,
    setCards: (rows) => {
      const { version: last } = held.main;
      held.main = { ...held.main, cards: rows, version: last + 1 };
    },
    readDeck: () => ({ ...held.zone, version: held.main.version }),
    addSnapshot,
    addDeck: (other) => {
      others.push(other);
    },
  };
}
