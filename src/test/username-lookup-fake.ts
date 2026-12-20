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

/** What the lookups send. Without `mode`, the database compares the text itself. */
interface UsernameQuery {
  readonly where: {
    readonly username: {
      readonly equals: string;
      readonly mode?: "insensitive";
    };
    readonly NOT?: { readonly id: string };
  };
}

/** One column comparison, as Prisma sends it: `ILIKE` in insensitive mode, `=` otherwise. */
function usernameMatches(
  stored: string,
  { equals, mode }: UsernameQuery["where"]["username"]
): boolean {
  return mode === "insensitive"
    ? likeMatches(stored, equals, true)
    : stored === equals;
}

/**
 * @param accounts - the stored accounts, in the order the database would read them
 * @returns a `user.findFirst` over them
 */
export function findAccountByUsername<
  Account extends { readonly id: string; readonly username: string },
>(accounts: readonly Account[]): (query: UsernameQuery) => Promise<Account | null> {
  return async ({ where }) =>
    accounts.find(
      ({ id, username }) =>
        usernameMatches(username, where.username) &&
        id !== where.NOT?.id
    ) ?? null;
}
