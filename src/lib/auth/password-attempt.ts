/**
 * One attempt at an account's password: may it go on, and is it right.
 *
 * Identity context, server only. Sign-in (`config.ts`) and the deletion of an
 * account (`DELETE /api/user/profile`) both use it, and share its counters: a
 * stolen session gives no extra guesses.
 *
 * Attempts are limited per client IP and per email. An attempt whose request
 * names no client IP has only the limit per email: all such attempts would
 * otherwise share one counter. Vercel always sends the IP. Without a proxy,
 * Next's own server fills `x-forwarded-for` with the socket's address, so
 * local runs and the E2E gate count under the loopback address.
 *
 * @module auth/password-attempt
 */
import "server-only";
import { compare } from "bcryptjs";
import {
  checkRateLimit,
  getClientIp,
  UNKNOWN_CLIENT_IP,
} from "@/lib/rate-limit";
import { DUMMY_PASSWORD_HASH } from "./password-hash";

const LOGIN_RATE_LIMIT = 10; // max attempts per email (successful or not)
const LOGIN_RATE_WINDOW = 15 * 60_000; // 15 minutes, for both limits

/**
 * Max attempts from one client IP per {@link LOGIN_RATE_WINDOW}, all addresses
 * together (I-61 requirement 8.2). The players of one shop or school share an
 * IP, so it stays well above what one person needs.
 */
const LOGIN_IP_RATE_LIMIT = 50;

/** Whether an attempt may go on, and if not, when the next one may. */
export type AttemptAdmission = ReturnType<typeof checkRateLimit>;

/**
 * Counts one password attempt and says whether it may go on.
 *
 * The IP is checked first: an attempt it refuses is not counted against the
 * address, so a client past its own limit cannot lock a player out.
 *
 * @param email - the account's address, trimmed and in lower case
 * @param request - the request that carries the attempt, for its client IP
 */
export function admitPasswordAttempt(
  email: string,
  request: Request
): AttemptAdmission {
  const ip = getClientIp(request);
  if (ip !== UNKNOWN_CLIENT_IP) {
    const fromIp = checkRateLimit(
      `login-ip:${ip}`,
      LOGIN_IP_RATE_LIMIT,
      LOGIN_RATE_WINDOW
    );
    if (!fromIp.allowed) return fromIp;
  }
  return checkRateLimit(`login:${email}`, LOGIN_RATE_LIMIT, LOGIN_RATE_WINDOW);
}

/**
 * Whether `password` is the one behind `storedHash`.
 *
 * It takes as long when there is no hash, and answers false: answering sooner
 * would reveal by the time taken which addresses have a password.
 *
 * @param storedHash - the account's hash, or null when it has no password or
 *   there is no account
 */
export async function passwordMatches(
  password: string,
  storedHash: string | null
): Promise<boolean> {
  const isValid = await compare(password, storedHash ?? DUMMY_PASSWORD_HASH);
  return storedHash !== null && isValid;
}
