/**
 * The signed-in player's own decks on `/rules/changes`: which ones hold a banned card or a card
 * the newest announcement moved (I-48 slice 4), and how it moved their estimated bracket (slice 5).
 *
 * A Server Component that reads the session and the decks, then hands plain data to the view. It
 * renders nothing to a signed-out visitor, who can paste a list instead.
 */
import { auth } from "@/lib/auth/config";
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
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const decks = await readDecksToReview(userId);
  return (
    <DecksToReviewView
      decks={decks}
      brackets={await readBrackets(userId, decks ?? [])}
      announcedOn={currentCommanderRules().announcedOn}
    />
  );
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
