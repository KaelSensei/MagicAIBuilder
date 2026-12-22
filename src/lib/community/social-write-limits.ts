/**
 * How many community writes one account may send in a minute (I-38 requirement 5.3), so that a
 * flood of comments, reviews, votes, follows or reports stops at its author.
 *
 * Community context, read by the route handlers. The requirement gives no number, so each write
 * takes the closest limit another route already has per account: ten for what a player composes or
 * a moderator has to read, like the AI suggestions; thirty for what is one press, like the player
 * statistics. `lib/api/route-limits.ts` declares the same numbers, and each route's test spends
 * the declared ones.
 *
 * @module community/social-write-limits
 */

/** The writes counted, each on a budget of its own. */
type SocialWrite = "comment" | "rating" | "report" | "vote" | "follow";

/** The window every count below runs over. */
export const SOCIAL_WRITE_WINDOW_MS = 60_000;

/** Writes per account and window. An edit counts as a comment; undoing a rating, a vote or a follow counts as one. */
export const SOCIAL_WRITES_PER_PLAYER: Readonly<Record<SocialWrite, number>> = {
  comment: 10,
  rating: 10,
  report: 10,
  vote: 30,
  follow: 30,
};
