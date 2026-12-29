/**
 * The passkeys' ports wired to the app: one place for the routes and for
 * sign-in.
 *
 * Identity context, composition root, server only.
 *
 * @module auth/passkeys/passkey-ports
 */
import "server-only";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import { securityLog } from "@/lib/auth/security-log/prisma-security-log";
import { signInPlaceOf } from "@/lib/auth/session-registry/sign-in-place";
import { challengeStore } from "./prisma-challenge-store";
import { passkeyStore } from "./prisma-passkey-store";
import { relyingParty } from "./relying-party";

/** What registers and checks passkeys in PostgreSQL, for this site. */
export const passkeyPorts = {
  // Read once: the address of a deployment does not change while it runs.
  party: relyingParty(),
  challenges: challengeStore,
  passkeys: passkeyStore,
  log: securityLog,
  now: () => new Date(),
  placeOf: (request: Request, userId: string): ChangePlace => {
    // No secret: the log does not name the browser, so none is needed.
    const { browser, os, country } = signInPlaceOf(request, userId, undefined);
    return { browser, os, country };
  },
} as const;

/** Whether an account has a passkey to prove itself with here. */
export async function hasPasskey(userId: string): Promise<boolean> {
  if (passkeyPorts.party === null) return false;
  return (await passkeyStore.credentialsOf(userId)).length > 0;
}
