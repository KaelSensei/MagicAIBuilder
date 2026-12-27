/**
 * `PUT /api/user/password`: the signed-in player changes their password by
 * giving the current one, and may end their other sessions (I-61 slice 6).
 *
 * Identity context. Session only. The answers are in `password-handler.ts`.
 *
 * @module api/user/password
 */
import { withRequestLog } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import { passwordChangeStore } from "@/lib/auth/password-change/prisma-password-change-store";
import { passwordHasher } from "@/lib/auth/password-hash";
import { credentialsStore } from "@/lib/auth/reauthentication/prisma-credentials-store";
import { signInPlaceOf } from "@/lib/auth/session-registry/sign-in-place";
import { passwordHandler } from "./password-handler";

const handle = passwordHandler({
  requireAuth,
  credentials: credentialsStore,
  changes: passwordChangeStore,
  admitAttempt: admitPasswordAttempt,
  passwordMatches: passwordHasher.matches,
  hash: passwordHasher.hash,
  placeOf: (request, userId) => {
    // No secret: the log does not name the browser, so none is needed.
    const { browser, os, country } = signInPlaceOf(request, userId, undefined);
    return { browser, os, country };
  },
  now: () => Date.now(),
});

/** PUT /api/user/password: `{ "currentPassword", "newPassword", "endOtherSessions" }`. */
export async function PUT(request: Request) {
  return withRequestLog(
    {
      message: "Password change request completed",
      context: "PUT /api/user/password",
    },
    () => handle(request)
  );
}
