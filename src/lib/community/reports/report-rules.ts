/**
 * Who may report an item: the one place the rule is written.
 *
 * Community context, reports. Pure. The reader of the facts
 * (`prisma-report-targets.ts`) says what each kind of item means by "public".
 *
 * @module community/reports/report-rules
 */

/** Whether the item is this account's own; one nobody owns is nobody's. */
export function isOwnContent(
  authorId: string | null,
  accountId: string
): boolean {
  return authorId !== null && authorId === accountId;
}

/** What the rule reads about one existing item. */
export interface ReportTargetFacts {
  /** The account that wrote or owns it; null when nobody does. */
  readonly authorId: string | null;
  /** Whether anyone who has its address can see it; a hidden item is not. */
  readonly isPublic: boolean;
  /**
   * The one other account that sees it while it is not public: the owner of a
   * private deck still reads the comments and reviews on it. Null when nobody
   * but its author does.
   */
  readonly alsoSeenBy: string | null;
}

/**
 * The outcome of {@link canReport}.
 *
 * - `hidden`: the reporter cannot see the item. Callers answer as for one that
 *   does not exist, so nobody can tell a private item from a missing one.
 * - `own`: the reporter is its author.
 */
export type ReportPermission = "allowed" | "hidden" | "own";

/**
 * Decides whether a signed-in player may report an item: they must see it, and
 * it must be someone else's.
 *
 * @param facts - the item, as stored now
 * @param reporterId - the signed-in player
 */
export function canReport(
  { authorId, isPublic, alsoSeenBy }: ReportTargetFacts,
  reporterId: string
): ReportPermission {
  const isSeen = isPublic || (alsoSeenBy !== null && alsoSeenBy === reporterId);
  if (!isSeen) return "hidden";
  return isOwnContent(authorId, reporterId) ? "own" : "allowed";
}
