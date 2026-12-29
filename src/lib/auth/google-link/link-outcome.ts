/**
 * What the way back from Google says in the address of Settings → Security,
 * after a player asked there to link their Google account (I-61 requirement
 * 10.1). The browser left the page, so the address is what carries the answer.
 *
 * Identity context, pure: the server writes it and the page reads it. The page
 * shows words of its own for each, and never the address's text.
 *
 * @module auth/google-link/link-outcome
 */

/** The page that starts a link and gets the browser back. */
const SECURITY_PAGE = "/settings/security";

/** The parameter that carries one of {@link LINK_OUTCOMES}. */
export const LINK_OUTCOME_PARAM = "google";

/** The ways a link can end. */
export const LINK_OUTCOMES = [
  "linked",
  /** The account had a Google account already, this one or another. */
  "already-linked",
  /** That Google account cannot be linked: another account here has it. */
  "refused",
  /** The answer came too late, twice, or in another session than the one that asked. */
  "expired",
  /** The player said no on Google's page. */
  "cancelled",
  "failed",
] as const;

/** One of {@link LINK_OUTCOMES}. */
export type LinkOutcome = (typeof LINK_OUTCOMES)[number];

/** The address the browser is sent back to. */
export function pathAfterLink(outcome: LinkOutcome): string {
  return `${SECURITY_PAGE}?${LINK_OUTCOME_PARAM}=${outcome}`;
}

/** @returns null for no outcome, or a text the site did not write */
export function linkOutcomeIn(value: string | null): LinkOutcome | null {
  return LINK_OUTCOMES.find((outcome) => outcome === value) ?? null;
}

/**
 * The code the sign-in page gets when a browser that is signed in came back
 * from Google with an identity that is not its account's.
 */
export const OTHER_GOOGLE_ACCOUNT = "OtherGoogleAccount";
