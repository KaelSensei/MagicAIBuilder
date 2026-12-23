"use client";
/**
 * The signed-in account's id, read from Auth.js's session context, for what is kept per account
 * in this browser.
 *
 * Like `useIsSignedIn`, it works with no `SessionProvider` above it, where `useSession` throws.
 *
 * @module hooks/useAccountId
 */
import { SessionContext } from "next-auth/react";
import { useContext } from "react";

/**
 * @returns the account's id once a session is known; null for a guest, while the session loads,
 *   and when no `SessionProvider` is mounted
 */
export function useAccountId(): string | null {
  return useContext(SessionContext)?.data?.user?.id ?? null;
}
