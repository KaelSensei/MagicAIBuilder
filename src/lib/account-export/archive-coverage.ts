/**
 * Which archive section holds the rows of each relation from a model to
 * `User`, and why the others are left out (I-38 requirement 7.1: "everything
 * tied to the account").
 *
 * Identity context, pure. A relation is keyed `Model.field`, the field whose
 * type is `User` in `prisma/schema.prisma`. The guard test
 * (`archive-coverage.test.ts`) reads the schema and fails, naming the model,
 * when a relation to `User` is in neither table: a new user-owned model
 * cannot ship without a decision about the export.
 *
 * @module account-export/archive-coverage
 */
import type { ArchiveSection } from "./archive-schema";

/** The archive section each exported relation to `User` lands in. */
export const EXPORTED_USER_RELATIONS: Readonly<Record<string, ArchiveSection>> =
  {
    "Account.user": "linkedAccounts",
    "AcquisitionIntent.user": "acquisitionIntents",
    "AiUsage.user": "aiUsage",
    "ApiKey.user": "apiKeys",
    "BugReport.user": "problemReports",
    "CardPackage.author": "cardPackages",
    "CollectionCard.user": "collection",
    "Decision.author": "moderationDecisions",
    "Deck.user": "decks",
    "DeckComment.user": "comments",
    "DeckFolder.user": "deckFolders",
    "DeckProject.user": "deckProjects",
    "DeckRating.user": "ratings",
    "DeckVote.user": "votes",
    "GiftReservation.reserver": "giftReservations",
    "HelpPanelDismissal.user": "helpPanelsDismissed",
    "NotificationPreference.user": "notificationPreferences",
    "Passkey.user": "passkeys",
    "PlaytestSession.user": "playtests",
    "PrintingPin.user": "printingPins",
    "PrintingPreference.user": "printingPreference",
    "PublicDeckFolder.user": "publicDeckFolders",
    "RecoveryCode.user": "twoStep",
    "ReleaseNotesSeen.user": "releaseNotesSeen",
    "Report.reporter": "reportsFiled",
    "RuleZeroSheet.owner": "ruleZeroSheets",
    "SavedPublicDeck.user": "savedDecks",
    "SecurityEvent.user": "securityEvents",
    "TotpFactor.user": "twoStep",
    "UsageCounter.user": "aiUsage",
    "UserFollow.follower": "following",
    "UserFollow.following": "followers",
    "UserSession.user": "sessions",
    "WantedItem.user": "wantedItems",
    "WishlistSettings.user": "wishlistSettings",
  };

/** The relations to `User` kept out of the archive on purpose, with the reason. */
export const EXCLUDED_USER_RELATIONS: Readonly<Record<string, string>> = {
  "Session.user":
    "Session rows of Auth.js hold session tokens, which are credentials. Nothing writes the table: sessions are kept in UserSession, which is exported.",
  "AuthChallenge.user":
    "The random question behind a passkey being added or shown, or behind Google being linked: it lasts five minutes, serves once and says nothing of the player. While it waits, it is half of a credential.",
  "PendingSignIn.user":
    "A sign-in that waits for its second step: it lasts five minutes, serves once and holds the digest of the cookie that finishes it. What came of it is in the security log, which is exported.",
  "DeckReport.user":
    "Retired table: its rows were copied into Report, which is exported (I-38 slice 8). A later release drops it.",
  "DeckReport.reviewedBy": "Retired table, as DeckReport.user.",
  "Report.reviewedBy":
    "A moderator's review of another player's report: the row is that player's report, not the moderator's own content.",
  "Decision.moderator":
    "A decision the account took as a moderator is about another player's content, whose archive holds it.",
};

/**
 * Models tied to an account without a relation to `User`, kept out of the
 * archive on purpose, with the reason. The guard cannot find these from the
 * schema, so they are listed by hand.
 */
export const EXCLUDED_UNLINKED_MODELS: Readonly<Record<string, string>> = {
  VerificationToken:
    "One-time sign-in tokens keyed by email, deleted once used or expired. They are credentials and hold nothing else.",
  RateLimitCounter:
    "Counters of the rate limits, keyed by an HMAC: the site itself cannot tell whose row one is without being given the address or the account. They hold a number and two dates, and expire within 30 days.",
  PublicDeckSearch:
    "The search copy of a public deck: every value is computed from the deck and its cards, which are exported, and the row is deleted with the deck.",
};
