/**
 * The saved version that says which main build the player last reviewed a build against (I-55 4.6).
 *
 * Deck building, application, on the deck's versions. A version is used again only when it holds the
 * very cards of the main build: `findSnapshotOfVersion`, which files playtests, passes over
 * printings and the companion, and a build's changes are about both.
 *
 * @module deck/builds/reviewed-main
 */
import { snapshotContent, type CapturableCard } from "@/lib/deck/deck-version";
import { VERSION_MATCH_WINDOW } from "@/lib/deck/snapshot-of-saved-deck";
import { restoredDeckCards } from "@/lib/deck/snapshot-restore";
import type { DeckVersionStore } from "@/lib/deck/snapshot-store-port";
import { mainFingerprint, type FingerprintRow } from "./main-fingerprint";

/**
 * Names a version saved for a review. Stored, not translated, as a playtest's is.
 *
 * @returns e.g. "Review · 2026-12-28 14:32 UTC"
 */
export function reviewSnapshotName(reviewedAt: Date): string {
  const iso = reviewedAt.toISOString();
  return `Review · ${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/** The main build to keep, and what to call the version when one has to be saved. */
export interface MainToKeep {
  readonly deckId: string;
  readonly cards: readonly (CapturableCard & FingerprintRow)[];
  readonly name: string;
}

/**
 * Finds one of the deck's last versions with these very cards, or saves one.
 *
 * @param versions - bound to the caller's transaction
 * @returns the version's id
 */
export async function versionOfMain(
  versions: Pick<DeckVersionStore, "listRecentSnapshots" | "createSnapshot">,
  { deckId, cards, name }: MainToKeep
): Promise<string> {
  const wanted = mainFingerprint(cards);
  const recent = await versions.listRecentSnapshots(
    deckId,
    VERSION_MATCH_WINDOW
  );
  const kept = recent.find(
    ({ cardList }) => fingerprintOf(deckId, cardList) === wanted
  );
  return (
    kept?.id ??
    versions.createSnapshot({
      deckId,
      name,
      ...snapshotContent({ commanderId: null, cards }),
    })
  );
}

/** Null for a stored list that cannot be read: it cannot be shown to hold any main build. */
function fingerprintOf(deckId: string, cardList: unknown): string | null {
  try {
    return mainFingerprint(restoredDeckCards(deckId, cardList));
  } catch {
    return null;
  }
}
