/**
 * The handlers' ports wired to the app, but for the limit: each route names its
 * own, where `route-limits.test.ts` reads it.
 *
 * @module api/user/two-step/two-step-handler-ports
 */
import "server-only";
import { requireAuth } from "@/lib/auth/helpers";
import { checkPasskey } from "@/lib/auth/passkeys/check-passkey";
import { passkeyPorts } from "@/lib/auth/passkeys/passkey-ports";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import { passwordHasher } from "@/lib/auth/password-hash";
import { proofSources } from "@/lib/auth/reauthentication/require-recent-proof";
import {
  placeOf,
  secondStepRefusal,
  twoStepPorts,
} from "@/lib/auth/two-step/two-step-ports";
import type { TwoStepHandlerPorts } from "./two-step-handlers";

/** What changes an account's two-step sign-in in PostgreSQL. */
export const twoStepHandlerPorts: Omit<TwoStepHandlerPorts, "admit"> = {
  // The keys are read once: a server's environment does not change while it runs.
  ...twoStepPorts,
  requireAuth,
  proof: proofSources,
  admitAttempt: admitPasswordAttempt,
  passwordMatches: passwordHasher.matches,
  codeRefusal: secondStepRefusal,
  passkeyProves: async (holder, answer, request) => {
    const owner = await checkPasskey(passkeyPorts, {
      answer,
      purpose: { kind: "passkey-proof", holder },
      placeOf: (userId) => placeOf(request, userId),
    });
    return owner !== null;
  },
  placeOf,
};
