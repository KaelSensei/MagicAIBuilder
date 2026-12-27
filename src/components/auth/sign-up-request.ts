/**
 * Asks `POST /api/auth/signup` for an account and turns the route's answer
 * into what the sign-up form shows.
 *
 * Browser only. The answer is read from the HTTP status, never from the body:
 * the route's `error` text is English whatever the page's language, so the
 * form takes its words from the catalogs.
 *
 * @module components/auth/sign-up-request
 */
import { retryAfterSeconds } from "@/components/settings/retry-after";

/** How long the form waits for the sign-up route before it lets the player try again. */
const SIGN_UP_TIMEOUT_MS = 15_000;

/** The account a player asks for. */
export interface SignUpPayload {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

/**
 * Why there is no new account.
 *
 * - `email-taken`: an account already has this email.
 * - `invalid-input`: a field does not meet the route's rules.
 * - `leaked-password`: the password is known from a public leak.
 * - `too-many-attempts`: the address made too many sign-ups;
 *   `retryAfterSeconds` is null when the answer does not say how long to wait.
 * - `unavailable`: the site failed, the network failed or the request timed out.
 * - `refused`: any other answer.
 */
export type SignUpFailure =
  | { readonly kind: "email-taken" }
  | { readonly kind: "invalid-input" }
  | { readonly kind: "leaked-password" }
  | {
      readonly kind: "too-many-attempts";
      readonly retryAfterSeconds: number | null;
    }
  | { readonly kind: "unavailable" }
  | { readonly kind: "refused" };

/** What one sign-up came to: the account exists, or why it does not. */
export type SignUpAnswer = { readonly kind: "created" } | SignUpFailure;

/** Reads the route's answer (`src/app/api/auth/signup/route.ts`). */
function answerOf(response: Response): SignUpAnswer {
  if (response.ok) return { kind: "created" };
  if (response.status >= 500) return { kind: "unavailable" };
  switch (response.status) {
    case 400:
      return { kind: "invalid-input" };
    case 409:
      return { kind: "email-taken" };
    case 422:
      return { kind: "leaked-password" };
    case 429:
      return {
        kind: "too-many-attempts",
        retryAfterSeconds: retryAfterSeconds(response),
      };
    default:
      return { kind: "refused" };
  }
}

/**
 * Asks for the account once.
 *
 * Never throws: a network failure and a timeout both become `unavailable`, so
 * the form can tell the player to retry instead of leaving the submit handler
 * as an unhandled rejection with the button stuck (B2-14).
 *
 * @param payload - the fields as typed; the route checks them
 */
export async function requestSignUp(
  payload: SignUpPayload
): Promise<SignUpAnswer> {
  try {
    return answerOf(
      await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(SIGN_UP_TIMEOUT_MS),
      })
    );
  } catch {
    return { kind: "unavailable" };
  }
}
