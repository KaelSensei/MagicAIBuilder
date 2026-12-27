/**
 * Whether a password is known from a public leak (I-61 requirements 5.3 and
 * 5.4): the port, and the rule that joins the two sources of the answer.
 *
 * Identity context, application. The adapters are `pwned-passwords.ts`, a
 * service that knows hundreds of millions of them, and `common-passwords.ts`, a
 * list the site carries. `testing/in-memory-leaked-passwords.ts` is the fake.
 * All pass the contract in `testing/leaked-passwords-contract.ts`.
 *
 * @module auth/leaked-passwords/leaked-passwords
 */

/** Passwords known from public leaks. */
export interface LeakedPasswords {
  /**
   * Whether this very password is among them: another case or one more space is
   * another password.
   *
   * @throws when the source does not answer. Its error never holds the
   *   password, nor any part of its hash.
   */
  readonly includes: (password: string) => Promise<boolean>;
}

/** The two sources, and who is told when one fails. */
export interface LeakedPasswordSources {
  /** Asked first. */
  readonly service: LeakedPasswords;
  /** Decides when the service does not answer. */
  readonly list: LeakedPasswords;
  readonly onFailure: (source: "service" | "list", error: unknown) => void;
}

/**
 * Asks the service, and the list when the service fails.
 *
 * The answer never throws. When both fail, it is false: an outage must not
 * keep a player from signing up, signing in or changing their password.
 */
export function leakedPasswordsWithFallback({
  service,
  list,
  onFailure,
}: LeakedPasswordSources): LeakedPasswords {
  return {
    includes: async (password) => {
      try {
        return await service.includes(password);
      } catch (error) {
        onFailure("service", error);
      }
      try {
        return await list.includes(password);
      } catch (error) {
        onFailure("list", error);
        return false;
      }
    },
  };
}
