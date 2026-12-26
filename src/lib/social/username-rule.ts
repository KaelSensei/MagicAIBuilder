/**
 * What a player may choose as their username: the rule the settings form
 * checks before it asks, and `PATCH /api/user/username` before it stores.
 *
 * Community context. Pure. `isUsername` (`public-profile.ts`) is looser on
 * purpose: it reads addresses, and an older username may be shorter or longer.
 *
 * @module social/username-rule
 */

/** The fewest characters a username may have. */
export const USERNAME_MIN_LENGTH = 3;

/** The most characters a username may have. */
export const USERNAME_MAX_LENGTH = 30;

/** Only what an address shows as it is typed: ASCII letters, digits, `_` and `-`. */
export const USERNAME_CHARACTERS = /^[a-zA-Z0-9_-]+$/;

/** What a refused username gets wrong. */
export type UsernameProblem = "length" | "characters";

/**
 * Checks a username a player wants.
 *
 * @param username - the username as it would be sent, without spaces around it
 * @returns the first rule it breaks, or null when it is allowed
 */
export function usernameProblem(username: string): UsernameProblem | null {
  if (
    username.length < USERNAME_MIN_LENGTH ||
    username.length > USERNAME_MAX_LENGTH
  ) {
    return "length";
  }
  return USERNAME_CHARACTERS.test(username) ? null : "characters";
}
