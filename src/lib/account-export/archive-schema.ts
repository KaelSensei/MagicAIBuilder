/**
 * The account archive: the one JSON document `GET /api/user/export` returns,
 * holding everything tied to a player's account (I-38 requirement 7; GDPR
 * Art. 15 access and Art. 20 portability).
 *
 * Identity context. This schema is the published contract
 * (`docs/engineering/account-export.md`): every object is strict, so a column
 * the export never meant to publish fails validation instead of leaking. Dates
 * are ISO 8601 strings in UTC, as `JSON.stringify` writes them.
 *
 * Versioning: `schemaVersion` moves by one whenever a field is removed or
 * changes meaning. Adding a section or an optional field does not move it.
 * Version 2 (I-38 slice 8): a report filed names any public item by `targetType`
 * and `targetId`, where version 1 had a `deckId`.
 *
 * @module account-export/archive-schema
 */
import { z } from "zod";
import { archivedApiKey } from "./archive-api-keys";
import { archivedBuild } from "./archive-builds";
import { archivedLinkedAccount } from "./archive-linked-accounts";
import { archivedPasskey } from "./archive-passkeys";
import { archivedPrintingRule } from "./archive-printing-rule";
import { archivedSecurityEvent, archivedSession } from "./archive-sessions";
import { archivedTwoStep } from "./archive-two-step";
import { archivedDeckProject } from "./archive-deck-projects";
import { archivedWantedItem } from "./archive-wanted-items";
import { archivedGiftReservation } from "./archive-gift-reservations";
import { archivedWishlistSettings } from "./archive-wishlist-settings";

/** The version of the archive this code writes. */
export const ACCOUNT_ARCHIVE_SCHEMA_VERSION = 2;

const instant = z.iso.datetime();

const profile = z.strictObject({
  id: z.string(),
  username: z.string().nullable(),
  name: z.string().nullable(),
  email: z.string(),
  emailVerifiedAt: instant.nullable(),
  image: z.string().nullable(),
  onboardingDone: z.boolean(),
  isModerator: z.boolean(),
  createdAt: instant,
  updatedAt: instant,
});

const deckCard = z.strictObject({
  scryfallId: z.string(),
  name: z.string(),
  quantity: z.number().int(),
  zone: z.string(),
  category: z.string(),
  isCommander: z.boolean(),
  isPartner: z.boolean(),
  notes: z.string().nullable(),
  /** Why the deck holds this printing; `legacy` when no reason was recorded (I-57 2.4). */
  printingSource: z.string(),
});

const deckSnapshot = z.strictObject({
  id: z.string(),
  name: z.string(),
  commander: z.string().nullable(),
  /**
   * The cards the snapshot holds, counted as the deck list counts them: every
   * main-zone copy plus the commander and partner. The stored number when the
   * card list cannot be read.
   */
  cardCount: z.number().int(),
  /** The card list exactly as the snapshot stored it (a JSON column). */
  cardList: z.unknown(),
  createdAt: instant,
});

/** Cards added to the deck in one press (I-58 slice 16), and whether they were taken back. */
const deckChangeSet = z.strictObject({
  id: z.string(),
  kind: z.string(),
  appliedAt: instant,
  revertedAt: instant.nullable(),
  /** The entry of `snapshots` that holds the deck before; null once it was deleted. */
  beforeSnapshotId: z.string().nullable(),
  /** The rule's version and the lines, exactly as stored (a JSON column). */
  changeSet: z.unknown(),
});

const deck = z.strictObject({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  tags: z.array(z.string()),
  format: z.string(),
  targetBracket: z.number().int(),
  manualBracket: z.number().int().nullable(),
  budget: z.number().nullable(),
  pairingType: z.string(),
  isPublic: z.boolean(),
  shareEnabled: z.boolean(),
  seekingFeedback: z.boolean(),
  feedbackQuestion: z.string().nullable(),
  isAIGenerated: z.boolean(),
  forkedFromDeckId: z.string().nullable(),
  forkedFromDeckName: z.string().nullable(),
  forkedFromUserName: z.string().nullable(),
  folderId: z.string().nullable(),
  /** The theme the owner named, exactly as stored (a JSON column); null for none. */
  theme: z.unknown(),
  /** The deck's own printing rule; null while it follows the player's `printingPreference`. */
  printingRule: archivedPrintingRule.nullable(),
  createdAt: instant,
  updatedAt: instant,
  cards: z.array(deckCard),
  snapshots: z.array(deckSnapshot),
  changeSets: z.array(deckChangeSet),
  builds: z.array(archivedBuild),
  /** The deck as the builder's plain-text export writes it, for another deckbuilder. */
  plainText: z.string(),
});

const folder = z.strictObject({
  id: z.string(),
  name: z.string(),
  createdAt: instant,
  updatedAt: instant,
});

const collectionCard = z.strictObject({
  scryfallId: z.string(),
  name: z.string(),
  quantity: z.number().int(),
  foil: z.boolean(),
  condition: z.string().nullable(),
  acquiredAt: instant.nullable(),
  price: z.number().nullable(),
  createdAt: instant,
});

const acquisitionIntent = z.strictObject({
  deckId: z.string(),
  scryfallId: z.string(),
  mode: z.string(),
  createdAt: instant,
  updatedAt: instant,
});

/** A private Rule 0 sheet: the fields the player declared, not a computed bracket. */
const ruleZeroSheet = z.strictObject({
  deckId: z.string(),
  speed: z.string(),
  winConditions: z.array(z.string()),
  hasCombos: z.boolean(),
  combosNote: z.string(),
  hasExtraTurns: z.boolean(),
  extraTurnsNote: z.string(),
  hasResourceDenial: z.boolean(),
  resourceDenialNote: z.string(),
  proxyCount: z.number().int(),
  houseRules: z.string(),
  createdAt: instant,
  updatedAt: instant,
});

const cardPackage = z.strictObject({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  isPublic: z.boolean(),
  createdAt: instant,
  updatedAt: instant,
  cards: z.array(
    z.strictObject({
      scryfallId: z.string(),
      name: z.string(),
      quantity: z.number().int(),
    })
  ),
});

const rating = z.strictObject({
  deckId: z.string(),
  rating: z.number().int(),
  title: z.string().nullable(),
  body: z.string().nullable(),
  createdAt: instant,
  updatedAt: instant,
});

const vote = z.strictObject({
  deckId: z.string(),
  value: z.number().int(),
  createdAt: instant,
  updatedAt: instant,
});

const comment = z.strictObject({
  id: z.string(),
  deckId: z.string(),
  parentId: z.string().nullable(),
  body: z.string(),
  createdAt: instant,
  updatedAt: instant,
});

const playtest = z.strictObject({
  id: z.string(),
  deckId: z.string(),
  snapshotId: z.string().nullable(),
  result: z.string(),
  turns: z.number().int(),
  mulliganCount: z.number().int(),
  difficulty: z.string().nullable(),
  notes: z.string().nullable(),
  proposedChange: z.string().nullable(),
  cardsSeen: z.number().int().nullable(),
  additionalCardsSeen: z.number().int().nullable(),
  createdAt: instant,
});

/** The other end of a follow: their public handle only, never their email. */
const followEdge = z.strictObject({
  username: z.string().nullable(),
  since: instant,
});

const savedDeck = z.strictObject({
  deckId: z.string(),
  folderId: z.string().nullable(),
  createdAt: instant,
});

const notificationPreferences = z.strictObject({
  replies: z.boolean(),
  mentions: z.boolean(),
  follows: z.boolean(),
  watchedDecks: z.boolean(),
  updatedAt: instant,
});

/** A printing the player pinned for a card (I-57 slice 11). */
const printingPin = z.strictObject({
  cardName: z.string(),
  oracleId: z.string(),
  scryfallId: z.string(),
  setCode: z.string(),
  collectorNumber: z.string(),
  pinnedAt: instant,
});

const reportFiled = z.strictObject({
  /** The number the reporter was given. */
  reference: z.string(),
  /** `deck`, `comment`, `review`, `profile`, `package` or `shareLink`. */
  targetType: z.string(),
  targetId: z.string(),
  reason: z.string(),
  /** Empty for a report filed before an explanation was asked for. */
  explanation: z.string(),
  goodFaith: z.boolean(),
  status: z.string(),
  reviewedAt: instant.nullable(),
  createdAt: instant,
  updatedAt: instant,
});

/** A moderator's decision about the account's own content (I-38 slice 9). */
const moderationDecision = z.strictObject({
  targetType: z.string(),
  targetId: z.string(),
  /** "hide" or "restore". */
  action: z.string(),
  /** "report" when a report led to it, "ownReview" when none did. */
  origin: z.string(),
  /** "illegal" or "rules"; null for a restore. */
  ground: z.string().nullable(),
  facts: z.string(),
  decidedAt: instant,
});

/** A problem report the account sent to the team (I-52). */
const problemReport = z.strictObject({
  reference: z.string(),
  kind: z.string(),
  description: z.string(),
  expected: z.string().nullable(),
  deckId: z.string().nullable(),
  page: z.string(),
  locale: z.string(),
  build: z.string(),
  browser: z.string(),
  browserMajor: z.number().int().nullable(),
  os: z.string(),
  viewport: z.string(),
  errorDigest: z.string().nullable(),
  errorEventId: z.string().nullable(),
  createdAt: instant,
  /** `BUG_REPORT_STATUSES`; null while nobody has looked at the report. */
  status: z.string().nullable(),
  /** What the team answered. */
  answer: z.string().nullable(),
  /** The address of the public GitHub issue that follows the report. */
  issue: z.string().nullable(),
  triagedAt: instant.nullable(),
  closedAt: instant.nullable(),
});

const aiUsage = z.strictObject({
  monthlyCounts: z.array(
    z.strictObject({
      key: z.string(),
      periodStart: instant,
      used: z.number().int(),
    })
  ),
  calls: z.array(
    z.strictObject({
      route: z.string(),
      provider: z.string(),
      model: z.string(),
      outcome: z.string(),
      createdAt: instant,
    })
  ),
});

/** The whole archive, as published. */
export const accountArchiveSchema = z.strictObject({
  schemaVersion: z.literal(ACCOUNT_ARCHIVE_SCHEMA_VERSION),
  generatedAt: instant,
  profile,
  decks: z.array(deck),
  deckFolders: z.array(folder),
  collection: z.array(collectionCard),
  acquisitionIntents: z.array(acquisitionIntent),
  ruleZeroSheets: z.array(ruleZeroSheet),
  cardPackages: z.array(cardPackage),
  ratings: z.array(rating),
  votes: z.array(vote),
  comments: z.array(comment),
  playtests: z.array(playtest),
  following: z.array(followEdge),
  followers: z.array(followEdge),
  savedDecks: z.array(savedDeck),
  publicDeckFolders: z.array(folder),
  notificationPreferences: notificationPreferences.nullable(),
  printingPreference: archivedPrintingRule.nullable(),
  printingPins: z.array(printingPin),
  wantedItems: z.array(archivedWantedItem),
  deckProjects: z.array(archivedDeckProject),
  /** Null before the player first turned on a gift link or chose about prices. */
  wishlistSettings: archivedWishlistSettings.nullable(),
  /** The cards the account is buying from other people's gift lists (I-56 slice 4). */
  giftReservations: z.array(archivedGiftReservation),
  apiKeys: z.array(archivedApiKey),
  reportsFiled: z.array(reportFiled),
  moderationDecisions: z.array(moderationDecision),
  problemReports: z.array(problemReport),
  sessions: z.array(archivedSession),
  securityEvents: z.array(archivedSecurityEvent),
  passkeys: z.array(archivedPasskey),
  /** Null while two-step sign-in is off. */
  twoStep: archivedTwoStep.nullable(),
  linkedAccounts: z.array(archivedLinkedAccount),
  /** The newest version `/whats-new` has shown the account; null before the first visit. */
  releaseNotesSeen: z.strictObject({ version: z.string() }).nullable(),
  /** The "What's this" panels the account dismissed, by name (I-64 slice 8). */
  helpPanelsDismissed: z.array(z.string()),
  aiUsage,
});

/** The account archive, as `GET /api/user/export` writes it. */
export type AccountArchive = z.infer<typeof accountArchiveSchema>;

/** A section of the archive that holds rows, as the coverage table names them. */
export type ArchiveSection = Exclude<
  keyof AccountArchive,
  "schemaVersion" | "generatedAt"
>;
