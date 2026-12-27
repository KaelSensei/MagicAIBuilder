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
import type { BuildSummary } from "@/lib/deck/builds/deck-build-store";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import type { BuildSource } from "@/lib/deck/builds/deck-build-use-cases";

/** A pasted list waits for Scryfall, and the route may take a minute (`maxDuration`). */
const CREATE_DEADLINE_MS = 65_000;

/** A build without its cards. */
export type DeckBuildSummary = Pick<
  BuildSummary,
  "id" | "slug" | "name" | "changeCount" | "targetBracket" | "manualBracket"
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
  readonly builds: readonly DeckBuildSummary[];
}

/** One build with the main build it differs from. */
export interface DeckBuildAnswer {
  readonly build: DeckBuildSummary;
  readonly deckName: string;
  readonly format: string;
  readonly mainFingerprint: string;
  readonly main: readonly BuildCard[];
  readonly changes: readonly BuildChangeWithCard[];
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
        "main-changed" | "name-taken" | "empty-list" | "no-card-data";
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
  { deckId, buildId }: { readonly deckId: string; readonly buildId: string },
  brackets: Partial<BuildBrackets>
): Promise<void> =>
  ask(
    addressOf(deckId, buildId),
    sending("PATCH", brackets),
    async (response) => {
      await answerOf("setDeckBuildBrackets")(response);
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
  { deckId, buildId }: { readonly deckId: string; readonly buildId: string },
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
