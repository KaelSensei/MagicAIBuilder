/**
 * `POST /api/user/reauth`: the signed-in player gives their password again, so
 * that this session may do what asks for a recent proof (I-61 slice 3).
 *
 * Identity context. Session only. The answers are in `reauth-handler.ts`.
 *
 * @module api/user/reauth
 */
import { withRequestLog } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import { passwordHasher } from "@/lib/auth/password-hash";
import { credentialsStore } from "@/lib/auth/reauthentication/prisma-credentials-store";
import { sessionStore } from "@/lib/auth/session-registry/prisma-session-store";
import { secondStepRefusal } from "@/lib/auth/two-step/two-step-ports";
import { reauthHandler } from "./reauth-handler";

const handle = reauthHandler({
  requireAuth,
  credentials: credentialsStore,
  sessions: sessionStore,
  admitAttempt: admitPasswordAttempt,
  codeRefusal: secondStepRefusal,
  passwordMatches: passwordHasher.matches,
  now: () => Date.now(),
});

/** POST /api/user/reauth: `{ "password": "…" }`. */
export async function POST(request: Request) {
  return withRequestLog(
    {
      message: "Reauthentication request completed",
      context: "POST /api/user/reauth",
    },
    () => handle(request)
  );
}
