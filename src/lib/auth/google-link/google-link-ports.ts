/**
 * The ports of Google linking wired to the app: one place for the route that
 * starts a link and for Auth.js's callbacks.
 *
 * Identity context, composition root, server only.
 *
 * @module auth/google-link/google-link-ports
 */
import "server-only";
import { passkeyPorts } from "@/lib/auth/passkeys/passkey-ports";
import { signInPlaceOf } from "@/lib/auth/session-registry/sign-in-place";
import { logger } from "@/lib/logger";
import type { GoogleAnswerPorts, VerifiedSignInPorts } from "./link-google";
import { googleLinkStore } from "./prisma-google-link-store";

/** The challenges are the passkeys': one table, a kind for each use. */
export const { challenges: linkTickets, now } = passkeyPorts;

/** What judges Google's answer and notes what it verified, for one request. */
export function googlePorts(
  request: Request | undefined
): GoogleAnswerPorts & VerifiedSignInPorts {
  return {
    challenges: linkTickets,
    links: googleLinkStore,
    placeOf: (userId) => {
      // No secret: the log does not name the browser, so none is needed.
      const place = signInPlaceOf(request, userId, undefined);
      const { browser, os, country } = place;
      return { browser, os, country };
    },
    now,
    // Only the error's class: a database error can quote the values of its query.
    onFailure: (action, error) =>
      logger.warn("Google linking failed", "auth/google-link", {
        action,
        error: error instanceof Error ? error.name : "unknown",
      }),
  };
}
