/**
 * The `User` table as the username lookups read it: `findFirst` by a case-insensitive username,
 * leaving one account out when asked.
 *
 * It applies PostgreSQL's `LIKE` rules (`postgres-like.ts`), as the database does, so a lookup
 * that forgets to escape `_` finds the wrong account here too.
 *
 * @module test/username-lookup-fake
 */
import { likeMatches } from "@/test/postgres-like";

/** What the lookups send; anything else is a type error. */
interface UsernameQuery {
  readonly where: {
    readonly username: {
      readonly equals: string;
      readonly mode: "insensitive";
    };
    readonly NOT?: { readonly id: string };
  };
}

/**
 * @param accounts - the stored accounts, in the order the database would read them
 * @returns a `user.findFirst` over them
 */
export function findAccountByUsername<
  Account extends { readonly id: string; readonly username: string },
>(accounts: readonly Account[]) {
  return async ({ where }: UsernameQuery): Promise<Account | null> =>
    accounts.find(
      ({ id, username }) =>
        likeMatches(username, where.username.equals, true) &&
        id !== where.NOT?.id
    ) ?? null;
}
