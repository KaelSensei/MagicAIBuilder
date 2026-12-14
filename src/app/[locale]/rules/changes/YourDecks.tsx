/**
 * The signed-in player's own decks on `/rules/changes`: which ones hold a banned card or a card
 * the newest announcement moved (I-48 slice 4).
 *
 * A Server Component that reads the session and the decks, then hands plain data to the view. It
 * renders nothing to a signed-out visitor, who can paste a list instead.
 */
import { auth } from "@/lib/auth/config";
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
} from "@/modules/rules-reference";
import { DecksToReviewView } from "@/modules/rules-reference/ui/DecksToReviewView";

export async function YourDecks() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  return (
    <DecksToReviewView
      decks={await readDecksToReview(userId)}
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
