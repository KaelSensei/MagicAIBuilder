/**
 * A build open in the page, as a value: what is stored, and the edits still on their way.
 *
 * Deck building, client application, pure. `build-editor.ts` holds these values and sends the
 * edits.
 *
 * @module deck/builds/open-build
 */
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { DeckBuildAnswer } from "@/lib/db/deck-build-api";
import type { BuildEdit, EditableBuild, RefusedEdit } from "./build-edit";
import { editBuild } from "./build-edits";
import { MAX_EDITS_PER_WRITE } from "./build-limits";
import { reviewFirst } from "./build-review";
import type { BuildChangeWithCard } from "./build-rows";

/** A build's address: the deck, and the build's own in it. */
export interface BuildAddress {
  readonly deckId: string;
  readonly slug: string;
}

/**
 * Why the edits are not saved.
 *
 * - `noAnswer`: the site did not answer, or failed;
 * - `mainChanged`: the main build changed; the build shown is up to date with it;
 * - `refused`: an edit cannot be made on the build as stored; the build shown is what is stored;
 * - `gone`: the build, or its deck, was deleted.
 */
export type BuildSavingFailure =
  "noAnswer" | "signedOut" | "tooMany" | "mainChanged" | "refused" | "gone";

/** A build on screen, or left with edits still on their way. */
export interface OpenBuild extends Omit<DeckBuildAnswer, "changes"> {
  /** The changes as the server stored them. */
  readonly saved: readonly BuildChangeWithCard[];
  /** The edits not stored yet, oldest first; shown already. */
  readonly waiting: readonly BuildEdit[];
  readonly failure: BuildSavingFailure | null;
  /** The cards of the edits that no longer fit the build, and were dropped. */
  readonly dropped: readonly string[];
  /** The same for edits made together, dropped whole for the one named. */
  readonly droppedTogether: readonly string[];
  /** The edits that take the last ones back, oldest first. */
  readonly undo: readonly BuildEdit[];
}

/** Where a build stands in the page. */
export type BuildEntry =
  | { readonly kind: "loading" }
  | { readonly kind: "failed"; readonly isSignedOut: boolean }
  | { readonly kind: "gone" }
  | { readonly kind: "open"; readonly build: OpenBuild };

/** One key for one address. */
export const buildKey = ({ deckId, slug }: BuildAddress): string =>
  `${deckId}/${slug}`;

/** The build with its waiting edits in place, as the screen shows it. */
export function shownBuild(build: OpenBuild): EditableBuild {
  const { main, format, saved, waiting } = build;
  const edited = editBuild({ main, format, changes: saved }, waiting);
  const changes = edited.kind === "edited" ? edited.changes : saved;
  return { main, format, changes };
}

/** The change to settle before any edit, null for none; the edits that wait do not count. */
export const reviewOwed = ({ main, saved }: OpenBuild): RefusedEdit | null =>
  reviewFirst({ main, changes: saved });

/** What a failed request says of the edits it carried. */
export const failureOf = (error: unknown): BuildSavingFailure => {
  const status = error instanceof DeckApiError ? error.status : null;
  switch (status) {
    case 401:
      return "signedOut";
    case 404:
      return "gone";
    case 409:
      return "mainChanged";
    case 400:
    case 413:
    case 422:
      return "refused";
    case 429:
      return "tooMany";
    default:
      return "noAnswer";
  }
};

/** A build as the server just answered it, with nothing on its way. */
export const openBuildOf = (answer: DeckBuildAnswer): OpenBuild => {
  const { changes, ...build } = answer;
  return {
    ...build,
    saved: changes.map(({ change, card }) => ({ change, card })),
    waiting: [],
    failure: null,
    dropped: [],
    droppedTogether: [],
    undo: [],
  };
};

/** Puts edits back over a build read again; those that no longer fit are named. */
export function putBack(
  fresh: OpenBuild,
  edits: readonly BuildEdit[]
): OpenBuild {
  const waiting: BuildEdit[] = [];
  const dropped = new Set<string>();
  const droppedTogether = new Set<string>();
  for (const edit of edits) {
    const result = editBuild(shownBuild({ ...fresh, waiting }), [edit]);
    if (result.kind === "edited") waiting.push(edit);
    else if (edit.kind === "together") droppedTogether.add(result.subject);
    else dropped.add(result.subject);
  }
  return {
    ...fresh,
    waiting,
    dropped: [...dropped],
    droppedTogether: [...droppedTogether],
  };
}

/** The edits of the next request. Those made together leave alone: they may fill it (I-55 3.5). */
export function nextToSend(
  waiting: readonly BuildEdit[]
): readonly BuildEdit[] {
  const at = waiting.findIndex(({ kind }) => kind === "together");
  if (at === 0) return waiting.slice(0, 1);
  return waiting.slice(
    0,
    Math.min(MAX_EDITS_PER_WRITE, at < 0 ? Infinity : at)
  );
}
