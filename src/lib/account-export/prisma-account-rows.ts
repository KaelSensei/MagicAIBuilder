/**
 * Reads every row tied to one account, for the account archive (I-38
 * requirement 7).
 *
 * Identity context, Prisma adapter. The columns come from
 * `account-row-selects.ts`. Every `where` is scoped to the account: by its id,
 * or by the ids of rows it owns (its decks, its packages, the players in its
 * follows), so another player's rows cannot come back.
 *
 * Not a snapshot read: the queries run concurrently, so a row written while
 * the export runs may or may not appear. A read-only export needs no stronger
 * guarantee.
 *
 * @module account-export/prisma-account-rows
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable, noneWhileMissing } from "@/lib/db/prisma-errors";
import { separateBuildIds } from "@/lib/deck/builds/prisma-counted-builds";
import { PRINTING_PIN_ROW } from "@/lib/printing/printing-pin-row";
import { PRINTING_PREFERENCE_ROW } from "@/lib/printing/printing-preference-row";
import {
  ACQUISITION_INTENT,
  AI_CALL,
  API_KEY,
  BUG_REPORT,
  CARD_PACKAGE,
  COLLECTION_CARD,
  COMMENT,
  FOLDER,
  FOLLOW,
  HANDLE,
  HELP_PANEL_DISMISSAL,
  NOTIFICATION_PREFERENCES,
  PACKAGE_CARD,
  PLAYTEST,
  PROFILE,
  RATING,
  RELEASE_NOTES_SEEN,
  DECISION,
  REPORT,
  RULE_ZERO_SHEET,
  SAVED_DECK,
  USAGE_COUNTER,
  VOTE,
  type AccountRows,
} from "./account-row-selects";
import { CHANGE_SET, DECK, DECK_CARD, SNAPSHOT } from "./deck-row-selects";
import { DECK_BUILD, DECK_BUILD_CHANGE } from "./archive-builds";
import { LINKED_ACCOUNT } from "./archive-linked-accounts";
import { PASSKEY } from "./archive-passkeys";
import { SECURITY_EVENT, USER_SESSION } from "./archive-sessions";

/** The rows found by the account's own id, before the rows found through them. */
type OwnedRows = Omit<
  AccountRows,
  | "deckCards"
  | "snapshots"
  | "changeSets"
  | "deckPrintingRules"
  | "deckBuilds"
  | "deckBuildChanges"
  | "packageCards"
  | "handles"
>;

/**
 * Reads every row tied to the account.
 *
 * @param userId - The signed-in account's id, as `requireAuth` resolved it.
 * @returns The rows, or null when no account has this id (deleted meanwhile).
 */
export async function readAccountRows(
  userId: string
): Promise<AccountRows | null> {
  const owned = await readOwnedRows(userId);
  if (owned === null) return null;
  const otherPlayers = [
    ...owned.following.map((edge) => edge.followingId),
    ...owned.followers.map((edge) => edge.followerId),
  ];
  const deckIds = { in: owned.decks.map((deck) => deck.id) };
  const packageIds = { in: owned.cardPackages.map((pack) => pack.id) };
  const [
    deckCards,
    snapshots,
    changeSets,
    deckPrintingRules,
    builds,
    packageCards,
    handles,
  ] = await Promise.all([
    prisma.deckCard.findMany({
      where: { deckId: deckIds },
      select: DECK_CARD,
    }),
    prisma.deckSnapshot.findMany({
      where: { deckId: deckIds },
      select: SNAPSHOT,
    }),
    prisma.deckChangeSetApply.findMany({
      where: { deckId: deckIds },
      select: CHANGE_SET,
      orderBy: { appliedAt: "asc" },
    }),
    noneBeforeTheTable(
      prisma.deckPrintingRule.findMany({
        where: { deckId: deckIds },
        select: { deckId: true, ...PRINTING_PREFERENCE_ROW },
      })
    ),
    readBuildRows(deckIds),
    prisma.cardPackageCard.findMany({
      where: { packageId: packageIds },
      select: PACKAGE_CARD,
    }),
    prisma.user.findMany({
      where: { id: { in: otherPlayers } },
      select: HANDLE,
    }),
  ]);
  return {
    ...owned,
    deckCards,
    snapshots,
    changeSets,
    deckPrintingRules,
    ...builds,
    packageCards,
    handles,
  };
}

/** @returns the builds of these decks, and the changes of those builds */
async function readBuildRows(deckIds: {
  in: string[];
}): Promise<Pick<AccountRows, "deckBuilds" | "deckBuildChanges">> {
  const builds = await noneBeforeTheTable(
    prisma.deckBuild.findMany({
      where: { deckId: deckIds },
      select: DECK_BUILD,
      orderBy: { position: "asc" },
    })
  );
  if (builds.length === 0) return { deckBuilds: [], deckBuildChanges: [] };
  const [deckBuildChanges, marked] = await Promise.all([
    prisma.deckBuildChange.findMany({
      where: { buildId: { in: builds.map(({ id }) => id) } },
      select: DECK_BUILD_CHANGE,
      orderBy: { position: "asc" },
    }),
    separateBuildIds(prisma, { deckId: deckIds }),
  ]);
  const separate = new Set(marked);
  const deckBuilds = builds.map((build) => ({
    ...build,
    assembledSeparately: separate.has(build.id),
  }));
  return { deckBuilds, deckBuildChanges };
}

/** @returns the rows whose owning column is the account's id, or null with no account */
async function readOwnedRows(userId: string): Promise<OwnedRows | null> {
  const [deckbuilding, community, settings] = await Promise.all([
    readDeckbuildingRows(userId),
    readCommunityRows(userId),
    readSettingsRows(userId),
  ]);
  if (deckbuilding.profile === null) return null;
  return {
    ...deckbuilding,
    profile: deckbuilding.profile,
    ...community,
    ...settings,
  };
}

/** The profile, decks, folders, collection, plans and packages. */
async function readDeckbuildingRows(userId: string) {
  const byUser = { where: { userId } };
  const [
    profile,
    decks,
    deckFolders,
    collection,
    acquisitionIntents,
    ruleZeroSheets,
    cardPackages,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: PROFILE }),
    prisma.deck.findMany({ ...byUser, select: DECK }),
    prisma.deckFolder.findMany({ ...byUser, select: FOLDER }),
    prisma.collectionCard.findMany({ ...byUser, select: COLLECTION_CARD }),
    prisma.acquisitionIntent.findMany({
      ...byUser,
      select: ACQUISITION_INTENT,
    }),
    prisma.ruleZeroSheet.findMany({
      where: { ownerId: userId },
      select: RULE_ZERO_SHEET,
    }),
    prisma.cardPackage.findMany({
      where: { authorId: userId },
      select: CARD_PACKAGE,
    }),
  ]);
  return {
    profile,
    decks,
    deckFolders,
    collection,
    acquisitionIntents,
    ruleZeroSheets,
    cardPackages,
  };
}

/** Ratings, votes, comments, playtests and both directions of follows. */
async function readCommunityRows(userId: string) {
  const byUser = { where: { userId } };
  const [ratings, votes, comments, playtests, following, followers] =
    await Promise.all([
      prisma.deckRating.findMany({ ...byUser, select: RATING }),
      prisma.deckVote.findMany({ ...byUser, select: VOTE }),
      prisma.deckComment.findMany({ ...byUser, select: COMMENT }),
      prisma.playtestSession.findMany({ ...byUser, select: PLAYTEST }),
      prisma.userFollow.findMany({
        where: { followerId: userId },
        select: FOLLOW,
      }),
      prisma.userFollow.findMany({
        where: { followingId: userId },
        select: FOLLOW,
      }),
    ]);
  return { ratings, votes, comments, playtests, following, followers };
}

/** Bookmarks, settings, API keys, reports filed, decisions received, problem reports, sessions, security log, passkeys, linked accounts, release notes seen and AI usage. */
async function readSettingsRows(userId: string) {
  const byUser = { where: { userId } };
  const [
    savedDecks,
    publicDeckFolders,
    notificationPreferences,
    printingPreference,
    printingPins,
    apiKeys,
    reportsFiled,
    moderationDecisions,
    bugReports,
    userSessions,
    securityEvents,
    passkeys,
    linkedAccounts,
    siteReading,
    usageCounters,
    aiCalls,
  ] = await Promise.all([
    prisma.savedPublicDeck.findMany({ ...byUser, select: SAVED_DECK }),
    prisma.publicDeckFolder.findMany({ ...byUser, select: FOLDER }),
    prisma.notificationPreference.findUnique({
      ...byUser,
      select: NOTIFICATION_PREFERENCES,
    }),
    prisma.printingPreference.findUnique({
      ...byUser,
      select: PRINTING_PREFERENCE_ROW,
    }),
    noneBeforeTheTable(
      prisma.printingPin.findMany({ ...byUser, select: PRINTING_PIN_ROW })
    ),
    prisma.apiKey.findMany({ ...byUser, select: API_KEY }),
    prisma.report.findMany({
      where: { reporterId: userId },
      select: REPORT,
    }),
    prisma.decision.findMany({
      where: { authorId: userId },
      select: DECISION,
    }),
    prisma.bugReport.findMany({ ...byUser, select: BUG_REPORT }),
    noneBeforeTheTable(
      prisma.userSession.findMany({ ...byUser, select: USER_SESSION })
    ),
    noneBeforeTheTable(
      prisma.securityEvent.findMany({ ...byUser, select: SECURITY_EVENT })
    ),
    noneBeforeTheTable(prisma.passkey.findMany({ ...byUser, select: PASSKEY })),
    prisma.account.findMany({ ...byUser, select: LINKED_ACCOUNT }),
    readSiteReadingRows(userId),
    prisma.usageCounter.findMany({ ...byUser, select: USAGE_COUNTER }),
    prisma.aiUsage.findMany({ ...byUser, select: AI_CALL }),
  ]);
  return {
    savedDecks,
    publicDeckFolders,
    notificationPreferences,
    printingPreference,
    printingPins,
    apiKeys,
    reportsFiled,
    moderationDecisions,
    bugReports,
    userSessions,
    securityEvents,
    passkeys,
    linkedAccounts,
    ...siteReading,
    usageCounters,
    aiCalls,
  };
}

/** What the account has read of the site: the release notes seen and the help panels dismissed. */
async function readSiteReadingRows(userId: string) {
  const byUser = { where: { userId } };
  const [releaseNotesSeen, helpPanelDismissals] = await Promise.all([
    noneBeforeTheTable(
      prisma.releaseNotesSeen.findMany({
        ...byUser,
        select: RELEASE_NOTES_SEEN,
      })
    ),
    noneBeforeTheTable(
      prisma.helpPanelDismissal.findMany({
        ...byUser,
        select: HELP_PANEL_DISMISSAL,
      })
    ),
  ]);
  return { releaseNotesSeen, helpPanelDismissals };
}

/** The rows, or none while the site runs before the migration that creates their table. */
const noneBeforeTheTable = <Row>(rows: Promise<Row[]>): Promise<Row[]> =>
  noneWhileMissing(isMissingTable, rows);
