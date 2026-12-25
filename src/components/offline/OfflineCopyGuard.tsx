"use client";
/**
 * Follows the session for the deck saved on this device (I-19 slice 4). It
 * renders nothing. Mounted once, in the providers of every localized page, so
 * that the copy goes however the sign-in ended: here, in another tab, by
 * expiry, or by another account.
 *
 * @module components/offline/OfflineCopyGuard
 */
import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { followSessionOffline } from "@/lib/offline/follow-session";

/**
 * Checks the copy when the page loads and when the account changes. Mount it
 * inside the `SessionProvider`.
 *
 * @returns nothing
 */
export function OfflineCopyGuard(): null {
  const accountId = useSession().data?.user?.id;

  useEffect(() => {
    void followSessionOffline();
  }, [accountId]);

  return null;
}
