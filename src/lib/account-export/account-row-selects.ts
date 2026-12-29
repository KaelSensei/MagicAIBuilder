/**
 * The columns the account export reads from each table, and the row types
 * those reads return (I-38 requirement 7).
 *
 * Identity context. Each select names its columns (never a bare `include`),
 * so a column added to a model later stays out of the archive until someone
 * adds it here and to `archive-schema.ts`. Credentials are never selected:
 * `User.password`, `ApiKey.tokenHash` and `displayPrefix`, `Deck.shareToken`;
 * `Account`, `Session` and `VerificationToken` are not read at all
 * (`archive-coverage.ts`).
 *
 * @module account-export/account-row-selects
 */
import type { Prisma } from "@prisma/client";
import type { PrintingPinRow } from "@/lib/printing/printing-pin-row";
import type { PrintingPreferenceRow } from "@/lib/printing/printing-preference-row";
import type { CHANGE_SET, DECK, DECK_CARD, SNAPSHOT } from "./deck-row-selects";
import type { DeckBuildChangeRow, DeckBuildRow } from "./archive-builds";
import type { LinkedAccountRow } from "./archive-linked-accounts";
import type { PasskeyRow } from "./archive-passkeys";
import type { SecurityEventRow, UserSessionRow } from "./archive-sessions";
import type { TwoStepRow } from "./archive-two-step";
import type { ArchivedDeckProjectRow } from "./archive-deck-projects";
import type { ArchivedWantedItemRow } from "./archive-wanted-items";
import type { ArchivedWishlistSettingsRow } from "./archive-wishlist-settings";

/** The profile: an allow-list of `User` columns, never the password hash. */
export const PROFILE = {
  id: true,
  username: true,
  name: true,
  email: true,
  emailVerified: true,
  image: true,
  onboardingDone: true,
  isModerator: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;

/** A deck folder or a public deck folder: both have the same columns. */
export const FOLDER = {
  id: true,
  name: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.DeckFolderSelect & Prisma.PublicDeckFolderSelect;

export const COLLECTION_CARD = {
  scryfallId: true,
  name: true,
  quantity: true,
  foil: true,
  condition: true,
  acquiredAt: true,
  price: true,
  createdAt: true,
} as const satisfies Prisma.CollectionCardSelect;

export const ACQUISITION_INTENT = {
  deckId: true,
  scryfallId: true,
  mode: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.AcquisitionIntentSelect;

export const RULE_ZERO_SHEET = {
  deckId: true,
  speed: true,
  winConditions: true,
  hasCombos: true,
  combosNote: true,
  hasExtraTurns: true,
  extraTurnsNote: true,
  hasResourceDenial: true,
  resourceDenialNote: true,
  proxyCount: true,
  houseRules: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.RuleZeroSheetSelect;

export const CARD_PACKAGE = {
  id: true,
  name: true,
  description: true,
  category: true,
  isPublic: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.CardPackageSelect;

export const PACKAGE_CARD = {
  packageId: true,
  scryfallId: true,
  name: true,
  quantity: true,
} as const satisfies Prisma.CardPackageCardSelect;

export const RATING = {
  deckId: true,
  rating: true,
  title: true,
  body: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.DeckRatingSelect;

export const VOTE = {
  deckId: true,
  value: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.DeckVoteSelect;

export const COMMENT = {
  id: true,
  deckId: true,
  parentId: true,
  body: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.DeckCommentSelect;

export const PLAYTEST = {
  id: true,
  deckId: true,
  snapshotId: true,
  result: true,
  turns: true,
  mulliganCount: true,
  difficulty: true,
  notes: true,
  proposedChange: true,
  cardsSeen: true,
  additionalCardsSeen: true,
  createdAt: true,
} as const satisfies Prisma.PlaytestSessionSelect;

export const FOLLOW = {
  followerId: true,
  followingId: true,
  createdAt: true,
} as const satisfies Prisma.UserFollowSelect;

/** The other player of a follow: the public handle, never the email. */
export const HANDLE = {
  id: true,
  username: true,
} as const satisfies Prisma.UserSelect;

export const SAVED_DECK = {
  deckId: true,
  folderId: true,
  createdAt: true,
} as const satisfies Prisma.SavedPublicDeckSelect;

export const NOTIFICATION_PREFERENCES = {
  replies: true,
  mentions: true,
  follows: true,
  watchedDecks: true,
  updatedAt: true,
} as const satisfies Prisma.NotificationPreferenceSelect;

/** An API key's label, scopes and dates; never its hash or display prefix. */
export const API_KEY = {
  name: true,
  scopes: true,
  createdAt: true,
  expiresAt: true,
  revokedAt: true,
  lastUsedAt: true,
} as const satisfies Prisma.ApiKeySelect;

/** A report the account filed; the reviewing moderator's id stays out. */
export const REPORT = {
  id: true,
  targetType: true,
  targetId: true,
  reason: true,
  explanation: true,
  goodFaith: true,
  status: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.ReportSelect;

/**
 * A moderator's decision about the account's own content. Its moderator stays
 * out; who reported the item is not stored with it.
 */
export const DECISION = {
  targetType: true,
  targetId: true,
  action: true,
  origin: true,
  ground: true,
  facts: true,
  decidedAt: true,
} as const satisfies Prisma.DecisionSelect;

/** A problem report the account sent to the team (I-52), whole. */
export const BUG_REPORT = {
  id: true,
  kind: true,
  description: true,
  expected: true,
  deckId: true,
  page: true,
  locale: true,
  build: true,
  browser: true,
  browserMajor: true,
  os: true,
  viewport: true,
  errorDigest: true,
  errorEventId: true,
  createdAt: true,
  status: true,
  answer: true,
  githubIssueNumber: true,
  triagedAt: true,
  closedAt: true,
} as const satisfies Prisma.BugReportSelect;

/** The newest release notes the account was shown (I-52 slice 7). */
export const RELEASE_NOTES_SEEN = {
  version: true,
} as const satisfies Prisma.ReleaseNotesSeenSelect;

/** A "What's this" panel the account dismissed (I-64 slice 8). */
export const HELP_PANEL_DISMISSAL = {
  panel: true,
} as const satisfies Prisma.HelpPanelDismissalSelect;

export const USAGE_COUNTER = {
  key: true,
  periodStart: true,
  used: true,
} as const satisfies Prisma.UsageCounterSelect;

/** One metered AI call: what was asked of whom and how it ended, not what it cost us. */
export const AI_CALL = {
  route: true,
  provider: true,
  model: true,
  outcome: true,
  createdAt: true,
} as const satisfies Prisma.AiUsageSelect;

/** One row of a section of {@link AccountRows}, e.g. `RowOf<"decks">`. */
export type RowOf<Section extends keyof AccountRows> =
  NonNullable<AccountRows[Section]> extends readonly (infer Item)[]
    ? Item
    : NonNullable<AccountRows[Section]>;

/** One follow edge, both ends as ids; the archive keeps only the other end's handle. */
export type FollowRow = Prisma.UserFollowGetPayload<{ select: typeof FOLLOW }>;

/** Every row the account archive is built from, as the selects above read them. */
export interface AccountRows {
  readonly profile: Prisma.UserGetPayload<{ select: typeof PROFILE }>;
  readonly decks: readonly Prisma.DeckGetPayload<{ select: typeof DECK }>[];
  readonly deckCards: readonly Prisma.DeckCardGetPayload<{
    select: typeof DECK_CARD;
  }>[];
  readonly snapshots: readonly Prisma.DeckSnapshotGetPayload<{
    select: typeof SNAPSHOT;
  }>[];
  readonly changeSets: readonly Prisma.DeckChangeSetApplyGetPayload<{
    select: typeof CHANGE_SET;
  }>[];
  readonly deckPrintingRules: readonly (PrintingPreferenceRow & {
    readonly deckId: string;
  })[];
  readonly deckBuilds: readonly DeckBuildRow[];
  readonly deckBuildChanges: readonly DeckBuildChangeRow[];
  readonly deckFolders: readonly Prisma.DeckFolderGetPayload<{
    select: typeof FOLDER;
  }>[];
  readonly collection: readonly Prisma.CollectionCardGetPayload<{
    select: typeof COLLECTION_CARD;
  }>[];
  readonly acquisitionIntents: readonly Prisma.AcquisitionIntentGetPayload<{
    select: typeof ACQUISITION_INTENT;
  }>[];
  readonly ruleZeroSheets: readonly Prisma.RuleZeroSheetGetPayload<{
    select: typeof RULE_ZERO_SHEET;
  }>[];
  readonly cardPackages: readonly Prisma.CardPackageGetPayload<{
    select: typeof CARD_PACKAGE;
  }>[];
  readonly packageCards: readonly Prisma.CardPackageCardGetPayload<{
    select: typeof PACKAGE_CARD;
  }>[];
  readonly ratings: readonly Prisma.DeckRatingGetPayload<{
    select: typeof RATING;
  }>[];
  readonly votes: readonly Prisma.DeckVoteGetPayload<{ select: typeof VOTE }>[];
  readonly comments: readonly Prisma.DeckCommentGetPayload<{
    select: typeof COMMENT;
  }>[];
  readonly playtests: readonly Prisma.PlaytestSessionGetPayload<{
    select: typeof PLAYTEST;
  }>[];
  readonly following: readonly FollowRow[];
  readonly followers: readonly FollowRow[];
  readonly handles: readonly Prisma.UserGetPayload<{ select: typeof HANDLE }>[];
  readonly savedDecks: readonly Prisma.SavedPublicDeckGetPayload<{
    select: typeof SAVED_DECK;
  }>[];
  readonly publicDeckFolders: readonly Prisma.PublicDeckFolderGetPayload<{
    select: typeof FOLDER;
  }>[];
  readonly notificationPreferences: Prisma.NotificationPreferenceGetPayload<{
    select: typeof NOTIFICATION_PREFERENCES;
  }> | null;
  readonly printingPreference: PrintingPreferenceRow | null;
  readonly printingPins: readonly PrintingPinRow[];
  /** In the player's own order. */
  readonly wantedItems: readonly ArchivedWantedItemRow[];
  /** The first created first. */
  readonly deckProjects: readonly ArchivedDeckProjectRow[];
  /** One row at most. */
  readonly wishlistSettings: readonly ArchivedWishlistSettingsRow[];
  readonly apiKeys: readonly Prisma.ApiKeyGetPayload<{
    select: typeof API_KEY;
  }>[];
  readonly reportsFiled: readonly Prisma.ReportGetPayload<{
    select: typeof REPORT;
  }>[];
  readonly moderationDecisions: readonly Prisma.DecisionGetPayload<{
    select: typeof DECISION;
  }>[];
  readonly bugReports: readonly Prisma.BugReportGetPayload<{
    select: typeof BUG_REPORT;
  }>[];
  readonly userSessions: readonly UserSessionRow[];
  readonly securityEvents: readonly SecurityEventRow[];
  readonly passkeys: readonly PasskeyRow[];
  readonly twoStep: TwoStepRow | null;
  readonly linkedAccounts: readonly LinkedAccountRow[];
  /** One row at most: none before the first visit to the page. */
  readonly releaseNotesSeen: readonly Prisma.ReleaseNotesSeenGetPayload<{
    select: typeof RELEASE_NOTES_SEEN;
  }>[];
  readonly helpPanelDismissals: readonly Prisma.HelpPanelDismissalGetPayload<{
    select: typeof HELP_PANEL_DISMISSAL;
  }>[];
  readonly usageCounters: readonly Prisma.UsageCounterGetPayload<{
    select: typeof USAGE_COUNTER;
  }>[];
  readonly aiCalls: readonly Prisma.AiUsageGetPayload<{
    select: typeof AI_CALL;
  }>[];
}
