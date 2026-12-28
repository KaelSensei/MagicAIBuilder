/**
 * Browser client of a deck's builds, `/api/decks/[id]/builds` (I-55 slice 3).
 *
 * Deck building. The refusals a player can act on while creating or renaming a build are values;
 * any other failure rejects with a {@link DeckApiError}, as the deck client does.
 *
 * @module db/deck-build-api
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { BuildEdit } from "@/lib/deck/builds/build-edit";
import type {
  BuildCard,
  BuildChangeWithCard,
} from "@/lib/deck/builds/build-rows";
import type { ReviewDecision } from "@/lib/deck/builds/build-review";
import type { BuildVisibility } from "@/lib/deck/builds/build-visibility";
import type { ListedDeckBuild } from "@/lib/deck/builds/deck-build-list";
import type { BuildSummary } from "@/lib/deck/builds/deck-build-store";
import type { NearDuplicates } from "@/lib/deck/builds/find-near-duplicates";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import type { BuildSource } from "@/lib/deck/builds/deck-build-use-cases";

/** A pasted list waits for Scryfall, and the route may take a minute (`maxDuration`). */
const CREATE_DEADLINE_MS = 65_000;

/** A build without its cards. */
export type DeckBuildSummary = Pick<
  BuildSummary,
  "id" | "slug" | "name" | "changeCount" | "targetBracket" | "manualBracket"
>;

/**
 * A build in the list: how many of its changes wait for a choice, or say nothing any more,
 * whether the player keeps it assembled beside the others, and who sees it.
 */
export type ListedBuildSummary = DeckBuildSummary &
  Pick<
    ListedDeckBuild,
    "heldCount" | "absorbedCount" | "assembledSeparately" | "visibility"
  >;

/** The brackets the player gives a build; null is none. */
export type BuildBrackets = Pick<
  DeckBuildSummary,
  "targetBracket" | "manualBracket"
>;

/** The builds of a deck, and the main build a creation has to name. */
export interface DeckBuildsAnswer {
  readonly mainFingerprint: string;
  readonly format: string;
  /** The main build's own brackets. */
  readonly main: BuildBrackets;
  readonly builds: readonly ListedBuildSummary[];
}

/** One build with the main build it differs from. */
export interface DeckBuildAnswer {
  readonly build: DeckBuildSummary;
  readonly deckName: string;
  readonly format: string;
  readonly mainTargetBracket: number;
  readonly mainFingerprint: string;
  readonly main: readonly BuildCard[];
  readonly changes: readonly BuildChangeWithCard[];
  /** The saved version with the main build last reviewed; null for none (I-55 4.6). */
  readonly reviewedSnapshotId: string | null;
}

/** A build to create. */
export interface NewDeckBuild {
  readonly name: string;
  readonly source: BuildSource;
  readonly mainFingerprint: string;
}

/** Why no build was created: the `reason` the route gives. */
export type CreateRefusal =
  | {
      readonly reason:
        | "main-changed"
        | "name-taken"
        | "empty-list"
        | "no-card-data"
        | "source-deck-not-found"
        | "same-deck"
        | "other-format";
    }
  | { readonly reason: "too-many-builds"; readonly limit: number }
  | {
      readonly reason: "too-many-changes";
      readonly changes: number;
      readonly limit: number;
    }
  | {
      readonly reason: "unread-lines";
      readonly unknownCards: readonly string[];
      readonly unreadLines: readonly string[];
    }
  /** The lines of a swap list the main build cannot follow. */
  | {
      readonly reason: "swaps-do-not-fit";
      readonly lines: readonly string[];
    };

/** A build just created. */
export interface CreatedBuild {
  readonly build: DeckBuildSummary;
  /** Lines whose printing Scryfall does not have: the card is in, in another printing. */
  readonly printingsNotFound: readonly string[];
}

/** How a creation ended. */
export type CreateOutcome =
  | ({ readonly kind: "created" } & CreatedBuild)
  | { readonly kind: "refused"; readonly refusal: CreateRefusal };

/** A build, by the ids its routes know it by. */
export interface BuildIds {
  readonly deckId: string;
  readonly buildId: string;
}

const addressOf = (deckId: string, buildId?: string): string => {
  const builds = `/api/decks/${encodeURIComponent(deckId)}/builds`;
  return buildId ? `${builds}/${encodeURIComponent(buildId)}` : builds;
};

/** Sends a request, reads its answer and hands both to `read`, all within one deadline. */
const ask = <Answer>(
  url: string,
  init: RequestInit,
  read: (response: Response) => Promise<Answer>
): Promise<Answer> =>
  withRequestDeadline(
    async (signal) => read(await fetch(url, { ...init, signal })),
    init.method === "POST" ? CREATE_DEADLINE_MS : undefined
  );

const sending = (method: string, body: object): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const answerOf =
  <Answer>(operation: string) =>
  async (response: Response): Promise<Answer> => {
    if (!response.ok) throw new DeckApiError(operation, response.status);
    return response.json();
  };

/** @throws {DeckApiError} when the route refuses or fails */
export const fetchDeckBuilds = (deckId: string): Promise<DeckBuildsAnswer> =>
  ask(addressOf(deckId), {}, answerOf("fetchDeckBuilds"));

/**
 * @param slug - the build's address in its deck
 * @returns null when the deck has no build at that address
 * @throws {DeckApiError} when a route refuses or fails; 404 when the player has no such deck
 */
export async function fetchDeckBuild(
  deckId: string,
  slug: string
): Promise<DeckBuildAnswer | null> {
  const { builds } = await fetchDeckBuilds(deckId);
  const found = builds.find((build) => build.slug === slug);
  return found
    ? ask(addressOf(deckId, found.id), {}, answerOf("fetchDeckBuild"))
    : null;
}

/** The refusals that say why; any other status is a failure. */
const REFUSED: ReadonlySet<number> = new Set([409, 422, 424]);

/** A 404 is about the deck that gets the build, unless it names the deck the cards come from. */
async function isSourceDeckMissing(response: Response): Promise<boolean> {
  const text = await response.clone().text();
  return text.includes('"source-deck-not-found"');
}

/** @throws {DeckApiError} when the route fails, or refuses for another cause than the list or the deck */
export const createDeckBuildThroughApi = (
  deckId: string,
  build: NewDeckBuild
): Promise<CreateOutcome> =>
  ask(addressOf(deckId), sending("POST", build), async (response) => {
    if (REFUSED.has(response.status)) {
      const refusal: CreateRefusal = await response.json();
      return { kind: "refused", refusal };
    }
    if (response.status === 404 && (await isSourceDeckMissing(response))) {
      return {
        kind: "refused",
        refusal: { reason: "source-deck-not-found" },
      };
    }
    const created = await answerOf<CreatedBuild>("createDeckBuild")(response);
    return { kind: "created", ...created };
  });

/** @throws {DeckApiError} when the route refuses or fails, but for a name already taken */
export const renameDeckBuild = (
  deckId: string,
  buildId: string,
  name: string
): Promise<"renamed" | "name-taken"> =>
  ask(
    addressOf(deckId, buildId),
    sending("PATCH", { name }),
    async (response) => {
      if (response.status === 409) return "name-taken";
      await answerOf("renameDeckBuild")(response);
      return "renamed";
    }
  );

/** @throws {DeckApiError} when the route refuses or fails */
export const setDeckBuildBrackets = (
  { deckId, buildId }: BuildIds,
  brackets: Partial<BuildBrackets>
): Promise<void> =>
  ask(
    addressOf(deckId, buildId),
    sending("PATCH", brackets),
    async (response) => {
      await answerOf("setDeckBuildBrackets")(response);
    }
  );

/** Marks a build as assembled separately, or takes the mark off (8.2). @throws {DeckApiError} */
export const markDeckBuildSeparate = (
  { deckId, buildId }: BuildIds,
  assembledSeparately: boolean
): Promise<void> =>
  ask(
    addressOf(deckId, buildId),
    sending("PATCH", { assembledSeparately }),
    async (response) => {
      await answerOf("markDeckBuildSeparate")(response);
    }
  );

/** Shows a build with its deck, or hides it (9.1). @throws {DeckApiError} */
export const setDeckBuildVisibility = (
  { deckId, buildId }: BuildIds,
  visibility: BuildVisibility
): Promise<void> =>
  ask(
    addressOf(deckId, buildId),
    sending("PATCH", { visibility }),
    async (response) => {
      await answerOf("setDeckBuildVisibility")(response);
    }
  );

/** A build already gone counts as deleted. @throws {DeckApiError} when the route refuses or fails */
export const deleteDeckBuild = (
  deckId: string,
  buildId: string
): Promise<void> =>
  ask(addressOf(deckId, buildId), { method: "DELETE" }, async (response) => {
    if (response.status !== 404) await answerOf("deleteDeckBuild")(response);
  });

/** @throws {DeckApiError} when the route refuses or fails */
export const fetchDeckBuildCards = (deckId: string): Promise<DeckBuildCards> =>
  ask(
    `/api/decks/${encodeURIComponent(deckId)}/build-cards`,
    {},
    answerOf("fetchDeckBuildCards")
  );

/** Edits of a build's cards, made against that main build. */
export interface BuildCardEdits {
  readonly edits: readonly BuildEdit[];
  readonly mainFingerprint: string;
}

/**
 * @returns every change of the build after the edits
 * @throws {DeckApiError} when nothing was stored: 409 when the main build changed since; 422 when
 *   an edit cannot be made
 */
export const editDeckBuildCards = async (
  { deckId, buildId }: BuildIds,
  edits: BuildCardEdits
): Promise<readonly BuildChangeWithCard[]> => {
  const { changes } = await ask(
    `${addressOf(deckId, buildId)}/cards`,
    sending("PATCH", edits),
    answerOf<{ readonly changes: readonly BuildChangeWithCard[] }>(
      "editDeckBuildCards"
    )
  );
  return changes;
};

/** Choices on the changes a build keeps aside, made against that main build. */
export interface BuildReview {
  readonly decisions: readonly ReviewDecision[];
  readonly mainFingerprint: string;
}

const sendReview = <Answer>({ deckId, buildId }: BuildIds, body: object) =>
  ask(
    `${addressOf(deckId, buildId)}/review`,
    sending("POST", body),
    answerOf<Answer>("reviewDeckBuild")
  );

/**
 * @returns every change of the build after the choices
 * @throws {DeckApiError} when nothing was stored: 409 when the main build changed since; 422 when
 *   a choice cannot be made
 */
export const reviewDeckBuild = async (
  build: BuildIds,
  review: BuildReview
): Promise<readonly BuildChangeWithCard[]> => {
  const { changes } = await sendReview<{
    readonly changes: readonly BuildChangeWithCard[];
  }>(build, review);
  return changes;
};

/**
 * Records that the player reviewed the main build.
 *
 * @returns the saved version that holds it
 * @throws {DeckApiError} when nothing was stored: 409 when the main build changed since, or a
 *   change still waits for a choice
 */
export const markDeckBuildReviewed = async (
  build: BuildIds,
  mainFingerprint: string
): Promise<string> => {
  const { reviewedSnapshotId } = await sendReview<{
    readonly reviewedSnapshotId: string;
  }>(build, { mainFingerprint, reviewed: true });
  return reviewedSnapshotId;
};

/** @throws {DeckApiError} when the route refuses or fails */
export const fetchNearDuplicates = (): Promise<NearDuplicates> =>
  ask(
    "/api/decks/near-duplicates",
    { method: "GET", cache: "no-store" },
    answerOf<NearDuplicates>("fetchNearDuplicates")
  );
