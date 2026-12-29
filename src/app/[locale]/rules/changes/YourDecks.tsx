/**
 * The signed-in player's own decks on `/rules/changes`: which ones hold a banned card or a card
 * the newest announcement moved (I-48 slice 4), and how it moved their estimated bracket (slice 5).
 *
 * A Server Component that reads the session and the decks, then hands plain data to the view. It
 * renders nothing to a signed-out visitor, who can paste a list instead.
 */
import { readCurrentSession } from "@/lib/auth/session-registry/current-session";
import { findBracketShifts } from "@/lib/deck/bracket-shift-read";
import { findCommanderCardsHeld } from "@/lib/deck/commander-cards-held";
import { logger } from "@/lib/logger";
import {
  COMMANDER_ANNOUNCEMENTS,
  currentCommanderRules,
} from "@/modules/format-rules";
import {
  cardNamesToReview,
  decksToReview,
  type DeckToReview,
  type ReviewBracket,
} from "@/modules/rules-reference";
import { DecksToReviewView } from "@/modules/rules-reference/ui/DecksToReviewView";

export async function YourDecks() {
  const review = await readReview();
  if (review === null) return null;

  return (
    <DecksToReviewView
      decks={review.decks}
      brackets={review.brackets}
      announcedOn={currentCommanderRules().announcedOn}
    />
  );
}

/** What the viewer's decks have to review; null for a visitor. */
async function readReview(): Promise<{
  readonly decks: readonly DeckToReview[] | null;
  readonly brackets: ReadonlyMap<string, ReviewBracket>;
} | null> {
  const viewer = await readCurrentSession();
  switch (viewer.kind) {
    case "guest":
    case "ended":
    case "password-change-due":
      return null;
    case "unknown":
      // The rest of this public page needs no database: only this part fails.
      logger.error(
        viewer.cause instanceof Error ? viewer.cause : String(viewer.cause),
        "/rules/changes"
      );
      return { decks: null, brackets: new Map() };
    case "signed-in": {
      const decks = await readDecksToReview(viewer.user.id);
      const brackets = await readBrackets(viewer.user.id, decks ?? []);
      return { decks, brackets };
    }
    default: {
      const unhandled: never = viewer;
      return unhandled;
    }
  }
}

/** The decks to review, or null when they could not be read (logged). */
async function readDecksToReview(
  userId: string
): Promise<readonly DeckToReview[] | null> {
  const history = {
    rules: currentCommanderRules(),
    announcements: COMMANDER_ANNOUNCEMENTS,
  };
  try {
    const held = await findCommanderCardsHeld(
      userId,
      cardNamesToReview(history)
    );
    return decksToReview(held, history);
  } catch (error) {
    logger.error(
      error instanceof Error ? error : String(error),
      "/rules/changes"
    );
    return null;
  }
}

/** The bracket shift of each deck the announcement touched; none when the read fails (logged). */
async function readBrackets(
  userId: string,
  decks: readonly DeckToReview[]
): Promise<ReadonlyMap<string, ReviewBracket>> {
  const touched = decks.flatMap(({ deckId, standing }) =>
    standing.changes.length > 0 ? [deckId] : []
  );
  if (touched.length === 0) return new Map();
  try {
    return await findBracketShifts(userId, touched);
  } catch (error) {
    logger.error(
      error instanceof Error ? error : String(error),
      "/rules/changes"
    );
    return new Map();
  }
}
