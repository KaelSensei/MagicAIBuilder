/**
 * The ways into an account, and the rule that one always stays (I-61
 * requirement 7.5).
 *
 * Identity context, pure.
 *
 * @module auth/passkeys/ways-in
 */

/** What opens an account, passkeys aside. */
export interface OtherWaysIn {
  readonly hasPassword: boolean;
  readonly hasGoogle: boolean;
}

/**
 * Whether taking one passkey away would leave its owner without any way in: no
 * reset by e-mail exists that could bring them back.
 *
 * @param passkeys - how many the account has, the one to take away included
 */
export function isLastWayIn(
  passkeys: number,
  { hasPassword, hasGoogle }: OtherWaysIn
): boolean {
  return passkeys <= 1 && !hasPassword && !hasGoogle;
}
