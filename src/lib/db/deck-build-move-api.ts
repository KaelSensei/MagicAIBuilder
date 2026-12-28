/**
 * Browser client of the two routes that move the main build from one of its builds,
 * `/api/decks/[id]/builds/[buildId]/promote` and `…/make-main` (I-55 slice 7).
 *
 * Deck building. Each request names every list its preview was made from
 * (`DeckBuildCards.listsFingerprint`), so a deck changed since is refused with 409 and nothing is
 * written. Sending one again after an answer that was lost is refused the same way.
 *
 * @module db/deck-build-move-api
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { BuildIds } from "@/lib/db/deck-build-api";
import type { BuildPlace } from "@/lib/deck/builds/build-edit";

/** Every row of the main build may be written, and every build with it. */
const MOVE_DEADLINE_MS = 30_000;

/** The main build, moved. */
export interface MainMoved {
  /** The saved version that holds the main build of before; null when the move keeps none. */
  readonly snapshotId: string | null;
  /** Of every list after the move; the undo names it. */
  readonly listsFingerprint: string;
}

/** @throws {DeckApiError} when nothing was stored: 409 for a deck changed since, 422 for a refusal */
const move = (
  route: "promote" | "make-main",
  { deckId, buildId }: BuildIds,
  body: object
): Promise<MainMoved> =>
  withRequestDeadline(async (signal) => {
    const response = await fetch(
      `/api/decks/${encodeURIComponent(deckId)}/builds/${encodeURIComponent(buildId)}/${route}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      }
    );
    if (!response.ok) throw new DeckApiError(route, response.status);
    return response.json();
  }, MOVE_DEADLINE_MS);

/** Gives the main build the changes at these places. */
export const promoteBuildChanges = (
  build: BuildIds,
  body: {
    readonly listsFingerprint: string;
    readonly places: readonly BuildPlace[];
  }
): Promise<MainMoved> => move("promote", build, body);

/** Takes a promotion back. @param body - `undo` is the saved version the promotion answered */
export const undoBuildPromotion = (
  build: BuildIds,
  body: { readonly listsFingerprint: string; readonly undo: string }
): Promise<MainMoved> => move("promote", build, body);

/** Makes the build the main one. @param body - `previousName` names the build of the old one */
export const makeDeckBuildMain = (
  build: BuildIds,
  body: { readonly listsFingerprint: string; readonly previousName: string }
): Promise<MainMoved> => move("make-main", build, body);
