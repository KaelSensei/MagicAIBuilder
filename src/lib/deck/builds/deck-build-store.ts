/**
 * The port a deck's builds are kept behind (I-55 slice 2).
 *
 * Deck building, application, types only. Implementations: `prismaDeckBuildStore` in
 * `prisma-deck-build-store.ts` (PostgreSQL) and `inMemoryDeckBuildStore` in
 * `testing/in-memory-deck-build-store.ts` (tests). Both pass the contract in
 * `testing/deck-build-store-contract.ts`.
 *
 * Every call names the player: a deck of somebody else answers as one that does not exist, so no
 * caller can tell them apart.
 *
 * @module deck/builds/deck-build-store
 */
import type { StoredDeckCard } from "@/lib/deck/deck-repository-port";
import type { BuildEditResult, EditableBuild, RefusedEdit } from "./build-edit";
import type { BuildChangeWithCard } from "./build-rows";

/** A deck, as one player asks for it. */
export interface PlayerDeck {
  readonly userId: string;
  readonly deckId: string;
}

/** One build of it. */
export interface PlayerBuild extends PlayerDeck {
  readonly buildId: string;
}

/** The main build: the deck's own rows. */
export interface MainBuild {
  /** The deck's name. */
  readonly name: string;
  readonly format: string;
  readonly targetBracket: number;
  /** Null when the player set none by hand. */
  readonly manualBracket: number | null;
  readonly cards: readonly StoredDeckCard[];
}

/** What the player says of a build, beside its cards (I-55 1.6). */
export interface BuildDetails {
  /** Unique in the deck. */
  readonly name: string;
  readonly description: string | null;
  /** Null when the build has none of its own. */
  readonly targetBracket: number | null;
  readonly manualBracket: number | null;
}

/** A build without its changes. */
export interface BuildSummary extends BuildDetails {
  readonly id: string;
  /** Made from the first name; a rename keeps it, so a saved address still opens the build. */
  readonly slug: string;
  readonly position: number;
  readonly changeCount: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** A build with its changes. */
export interface BuildWithChanges {
  readonly summary: BuildSummary;
  readonly changes: readonly BuildChangeWithCard[];
}

/** One build with the main build it differs from. */
export interface FoundBuild extends BuildWithChanges {
  readonly main: MainBuild;
  /** The saved version that holds the main build last reviewed; null before a review (4.6). */
  readonly reviewedSnapshotId: string | null;
}

/** A deck with every build of it, cards included. */
export interface DeckWithBuilds {
  readonly deckId: string;
  readonly main: MainBuild;
  /** By position. */
  readonly builds: readonly BuildWithChanges[];
}

/** A build to store, computed against the main build of that fingerprint. */
export interface NewBuild {
  readonly details: BuildDetails;
  readonly changes: readonly BuildChangeWithCard[];
  readonly mainFingerprint: string;
}

/** An edit of a build's cards, made against the main build of that fingerprint. */
export interface BuildCardsEdit {
  readonly mainFingerprint: string;
  /** The rule: the build as stored now, to its changes after the edit. */
  readonly edit: (stored: EditableBuild) => BuildEditResult;
}

/** The main build of that fingerprint, reviewed by the player for one build. */
export interface MainReviewed {
  readonly mainFingerprint: string;
  /** The rule: why the build cannot be called reviewed yet, or null. */
  readonly refusal: (stored: EditableBuild) => RefusedEdit | null;
  /** Names the saved version, when none holds that main build yet. */
  readonly snapshotName: string;
}

/**
 * Why a creation stored nothing: the main build is not the one named, the deck has as many builds
 * as it may, another build has the name, or the player has no such deck.
 */
export type BuildNotCreated =
  "stale" | "too-many-builds" | "name-taken" | "not-found";

/** Where builds are kept. Each call throws when the store fails, and then stored nothing. */
export interface DeckBuildStore {
  /** @returns null when the player has no such deck */
  readonly readMain: (deck: PlayerDeck) => Promise<MainBuild | null>;
  /** @returns those of these decks that are the player's and have a build besides the main one */
  readonly decksWithBuilds: (
    userId: string,
    deckIds: readonly string[]
  ) => Promise<readonly string[]>;
  /** @returns those of these decks that are the player's, whole: ask for a few at a time */
  readonly readWhole: (
    userId: string,
    deckIds: readonly string[]
  ) => Promise<readonly DeckWithBuilds[]>;
  /** @returns the snapshot's stored card list, or null when this deck of the player has none such */
  readonly readSnapshot: (
    deck: PlayerDeck,
    snapshotId: string
  ) => Promise<{ readonly cardList: unknown } | null>;
  /** @returns null when no deck of the player has this build */
  readonly find: (build: PlayerBuild) => Promise<FoundBuild | null>;
  /**
   * In one unit of work, one creation of a deck after the other: checks the fingerprint, the number
   * of builds and the name, then stores the build last in the deck, with its changes.
   */
  readonly create: (
    deck: PlayerDeck,
    build: NewBuild
  ) => Promise<
    | { readonly kind: "created"; readonly summary: BuildSummary }
    | { readonly kind: BuildNotCreated }
  >;
  /** Writes the details given; the changes and the address stay. */
  readonly edit: (
    build: PlayerBuild,
    details: Partial<BuildDetails>
  ) => Promise<"edited" | "name-taken" | "not-found">;
  /**
   * In one unit of work, one write of a deck after the other: checks the fingerprint, asks the rule
   * and stores the changes it answers in place of the build's.
   */
  readonly editCards: (
    build: PlayerBuild,
    edit: BuildCardsEdit
  ) => Promise<BuildEditResult | { readonly kind: "stale" | "not-found" }>;
  /**
   * In one unit of work, one write of a deck after the other: checks the fingerprint, asks the rule
   * and points the build at a saved version with the main build's very cards. One of the deck's
   * last versions is used again when it has them; else one is saved.
   */
  readonly markReviewed: (
    build: PlayerBuild,
    reviewed: MainReviewed
  ) => Promise<
    | { readonly kind: "reviewed"; readonly snapshotId: string }
    | ({ readonly kind: "refused" } & RefusedEdit)
    | { readonly kind: "stale" | "not-found" }
  >;
  /** Deletes the build and its changes, nothing of the main build. */
  readonly remove: (build: PlayerBuild) => Promise<"removed" | "not-found">;
}
