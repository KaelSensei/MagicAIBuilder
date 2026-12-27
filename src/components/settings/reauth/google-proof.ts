/**
 * The Google round trip that shows an account without a password is still its
 * owner's (I-61 requirement 2.2). It leaves the page and comes back to it with
 * a new session, which counts as proven for ten minutes.
 *
 * Browser only.
 *
 * @module components/settings/reauth/google-proof
 */
import { signIn } from "next-auth/react";
import { afterOfflinePurge } from "@/lib/offline/purge";

/** Leaves for Google. It rejects when the round trip could not start. */
export async function leaveForGoogle(): Promise<void> {
  const callbackUrl = window.location.pathname;
  await afterOfflinePurge(() => signIn("google", { callbackUrl }));
}
