/**
 * The name a player is shown under in a link preview and on a deck image.
 *
 * Players context. Pure. A name can be stored as spaces only (`PATCH /api/user/profile` checks its
 * length, not its content), so a blank one gives way to the username.
 *
 * @module social/display-name
 */

/** The account columns the name is read from. */
interface NamedAccount {
  readonly name?: string | null;
  readonly username?: string | null;
}

/**
 * A player's name, without the spaces around it, or their username when the name is missing or
 * blank.
 *
 * @param account - the account, or nothing for a deck whose owner is gone
 * @returns the name to show, or `null` when the account has neither
 */
export function displayNameOf(
  account: NamedAccount | null | undefined
): string | null {
  return account?.name?.trim() || account?.username || null;
}
