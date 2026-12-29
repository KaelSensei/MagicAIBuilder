/**
 * Whom the public page of a copied deck credits (I-36 requirement 6.3).
 *
 * Community context, pure. A copy stores its original's name and author as
 * they were when it was made. While the original is public, the page prefers
 * the names it carries today and links to it; once it is private or deleted,
 * or when it could not be read, the stored names stand alone, because a link
 * would open a missing page. The deck image is stricter and credits nobody
 * then (requirement 3.1, `public-fork-source.ts`).
 *
 * @module deck/fork-credit
 */
import type { ShownBuildChoice } from "./builds/shown-build-head";
import type { PublicForkSource } from "./public-fork-source";

/** What a copy stored about its original; all null for a deck that is no copy. */
interface StoredForkSource {
  readonly forkedFromDeckId: string | null;
  readonly forkedFromDeckName: string | null;
  readonly forkedFromUserName: string | null;
}

/** The credit line of a copied deck. */
export interface ForkCredit {
  readonly name: string;
  /** Null when the original has no author to name. */
  readonly author: string | null;
  /** The original's id while its page is public; null for a credit without a link. */
  readonly linkedDeckId: string | null;
  /** The build it was copied from, while its owner shows it; absent for the main build (I-55 9.5). */
  readonly build?: ShownBuildChoice;
}

/**
 * Decides the credit of a deck.
 *
 * @param deck - the deck shown, with what it stored about its original
 * @param publicSource - its original as it stands today, or null when no
 *   public original was found
 * @param build - the build it was copied from, as visitors of the original read it now, or null
 * @returns the credit, or null when there is nobody to name
 */
export function forkCreditOf(
  deck: StoredForkSource,
  publicSource: PublicForkSource | null,
  build: ShownBuildChoice | null = null
): ForkCredit | null {
  if (publicSource !== null) {
    return {
      ...publicSource,
      linkedDeckId: deck.forkedFromDeckId,
      ...(build && { build }),
    };
  }
  if (deck.forkedFromDeckName === null) return null;
  return {
    name: deck.forkedFromDeckName,
    author: deck.forkedFromUserName,
    linkedDeckId: null,
  };
}
