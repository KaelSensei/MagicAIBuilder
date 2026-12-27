/**
 * The check as the server uses it: the service, the list behind it and the log.
 *
 * Identity context, server only. Sign-up, the change of password and sign-in
 * call it.
 *
 * @module auth/leaked-passwords/check
 */
import "server-only";
import { logger } from "@/lib/logger";
import { commonPasswords } from "./common-passwords";
import {
  leakedPasswordsWithFallback,
  type LeakedPasswords,
} from "./leaked-passwords";
import {
  PWNED_PASSWORDS_API,
  PWNED_PASSWORDS_DEADLINE_MS,
  pwnedPasswords,
} from "./pwned-passwords";

/**
 * Where the service is. Only the tests and the E2E stack set
 * `PWNED_PASSWORDS_API_BASE_URL`; it is read at each call, from the environment
 * and never from a request. With an address that is not one, the list decides.
 */
function serviceAddress(): string {
  const configured = process.env.PWNED_PASSWORDS_API_BASE_URL?.trim() ?? "";
  return configured === "" ? PWNED_PASSWORDS_API : configured;
}

/** Whether a password is known from a public leak. Never throws. */
export const leakedPasswords: LeakedPasswords = leakedPasswordsWithFallback({
  service: {
    includes: (password) =>
      pwnedPasswords({
        baseUrl: serviceAddress(),
        deadlineMs: PWNED_PASSWORDS_DEADLINE_MS,
      }).includes(password),
  },
  list: commonPasswords,
  // Only the error's class: its message or cause could quote the address asked.
  onFailure: (source, error) =>
    logger.warn(
      "Leaked passwords could not be asked",
      "auth/leaked-passwords",
      {
        source,
        error: error instanceof Error ? error.name : "unknown",
      }
    ),
});
