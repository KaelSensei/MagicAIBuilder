/**
 * The second step in Auth.js's own words: what its `signIn` callback answers
 * after a first step, and what the `second-step` provider runs.
 *
 * Identity context, HTTP edge, server only. The decisions are `second-step.ts`'s.
 *
 * @module auth/two-step/second-step-callbacks
 */
import "server-only";
import type { NextRequest } from "next/server";
import { CredentialsSignin, type Account, type User } from "next-auth";
import { sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import { SECURE_PREFIX } from "@/lib/auth/session-cookies";
import { rememberSignInPlace } from "@/lib/auth/password-attempt";
import { admitCodeAttempt } from "./code-attempt";
import { pendingTokenOf } from "./pending-cookie";
import type { FirstStep } from "./pending-sign-in";
import {
  SECOND_STEP_PROVIDER,
  TWO_STEP_PATH,
  type SecondStepRefusal,
} from "./second-step-page";
import { askSecondStep, passSecondStep } from "./second-step";
import { placeOf, twoStepPorts } from "./two-step-ports";

/** Longer than any code, spaces included. */
const MAX_CODE_CHARACTERS = 100;
const CALLBACK_COOKIE = "authjs.callback-url";

/**
 * Which first step a provider is, or null for one that needs no second: a
 * passkey checks its owner by itself (requirement 3.4), and `second-step` just
 * did.
 *
 * @throws for a provider nobody thought of here: it must not go round the step
 */
function firstStepOf(provider: string | undefined): FirstStep | null {
  switch (provider) {
    case "credentials":
      return "password";
    case "google":
      return "google";
    case "passkey":
    case SECOND_STEP_PROVIDER:
      return null;
    default:
      throw new Error("A sign-in that no second step was decided for");
  }
}

/** Where the player was going, as Auth.js keeps it over a round trip to Google. */
function destinationOf(request: NextRequest): string {
  const kept =
    request.cookies.get(`${SECURE_PREFIX}${CALLBACK_COOKIE}`) ??
    request.cookies.get(CALLBACK_COOKIE);
  try {
    const { origin, pathname, search } = new URL(kept?.value ?? "");
    return sanitizeCallbackUrl(
      origin === request.nextUrl.origin ? `${pathname}${search}` : null
    );
  } catch {
    return sanitizeCallbackUrl(null);
  }
}

/**
 * Stops a sign-in whose account asks for a second step.
 *
 * @returns the page to send the browser to, or null when the sign-in may go on
 * @throws when this cannot be known: Auth.js then refuses the sign-in
 */
export async function secondStepFor(
  { user, account }: { readonly user: User; readonly account?: Account | null },
  request: NextRequest | undefined
): Promise<string | null> {
  const method = firstStepOf(account?.provider);
  if (method === null) return null;
  if (!user.id) throw new Error("A sign-in without an account");

  const leakedHashMark = user.leakedHashMark ?? null;
  const isAsked = await askSecondStep(
    twoStepPorts,
    { userId: user.id, method, leakedHashMark },
    () => {
      const token = pendingTokenOf(request);
      if (token === null) throw new Error("A sign-in without its cookie");
      return token;
    }
  );
  if (!isAsked || !request) return null;
  const callbackUrl = destinationOf(request);
  return `${TWO_STEP_PATH}?${new URLSearchParams({ callbackUrl })}`;
}

/** Tells the page why, by the `code` Auth.js passes on. */
class SecondStepRefused extends CredentialsSignin {
  constructor(refusal: SecondStepRefusal) {
    super();
    this.code = refusal;
  }
}

/**
 * What the `second-step` provider runs: the code in, the account out.
 *
 * @throws {@link CredentialsSignin} with why, for any refusal
 */
export async function authorizeSecondStep(
  code: unknown,
  request: Request
): Promise<User> {
  if (typeof code !== "string" || code.length > MAX_CODE_CHARACTERS) {
    throw new SecondStepRefused("wrong-code");
  }
  const outcome = await passSecondStep(twoStepPorts, {
    token: pendingTokenOf(request),
    typed: code,
    placeOf: (userId) => placeOf(request, userId),
    admit: (kind, email) => admitCodeAttempt(kind, { email, request }),
  });
  if (outcome.status !== "passed") throw new SecondStepRefused(outcome.status);

  const { holder, first } = outcome;
  // Only now: whoever knows the password alone must not make their place known.
  await rememberSignInPlace(holder.email.toLowerCase(), request);
  return {
    ...holder,
    firstStep: first.method,
    leakedHashMark: first.leakedHashMark ?? undefined,
  };
}
