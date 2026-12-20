/**
 * The database filter of every read that finds an account by its username.
 *
 * Community context. Usernames are stored in lowercase and linked to in any casing, so the match
 * ignores case. Prisma sends that match as a `LIKE` pattern, where `_` stands for any character:
 * unescaped, `/u/dark_elf` opened the profile of `dark-elf`.
 *
 * @module social/username-filter
 */
import type { Prisma } from "@prisma/client";
import { likeLiteral } from "@/lib/db/like-literal";

/**
 * The filter that matches one username, in any casing.
 *
 * @param username - the username as typed or linked to
 * @returns a `where.username` value
 */
export function usernameFilter(username: string) {
  return {
    equals: likeLiteral(username),
    mode: "insensitive",
  } as const satisfies Prisma.StringNullableFilter<"User">;
}
