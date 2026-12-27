/**
 * One attempt at an account's password: may it go on, and is it right.
 *
 * Identity context, server only. Sign-in (`config.ts`) and the deletion of an
 * account (`DELETE /api/user/profile`) both use it, and share its counters: a
 * stolen session gives no extra guesses.
 *
 * Two counters, both for wrong passwords only (I-61 requirements 8.2 to 8.5):
 *
 * - per client address, over all e-mails, so that one password cannot be tried
 *   on many accounts;
 * - per e-mail, whether or not an account has it: each failure in a row makes
 *   the next attempt wait longer. The networks the account signed in from in
 *   the last 30 days each have a counter of their own, so a stranger's failures
 *   never make the owner wait at home.
 *
 * An attempt counts as failed until it succeeds. Counting it only afterwards
 * would let many attempts sent at once all pass before the first one failed.
 *
 * A request that names no client address has only the counter per e-mail: all
 * such requests would otherwise share one. Vercel always sends the address.
 * Without a proxy, Next's own server fills `x-forwarded-for` with the socket's
 * address, so local runs and the E2E gate count under the loopback address.
 *
 * @module auth/password-attempt
 */
import "server-only";
import { compare } from "bcryptjs";
import {
  getClientIp,
  sharedRateLimitStore,
  UNKNOWN_CLIENT_IP,
} from "@/lib/rate-limit";
import {
  KNOWN_NETWORK_MS,
  PASSWORD_SLOWDOWN,
  RATE_LIMITS,
} from "@/lib/rate-limit/limits";
import type { CounterKey } from "@/lib/rate-limit/rate-limit-store";
import { DUMMY_PASSWORD_HASH } from "./password-hash";

const CLIENT_LIMIT = RATE_LIMITS["sign-in-client"];

/** Whether an attempt may go on, and if not, when the next one may. */
export type AttemptAdmission =
  | {
      readonly allowed: true;
      /** To call once the password proved right: the attempt no longer counts, nor do the failures before it. */
      readonly passed: () => Promise<void>;
    }
  | { readonly allowed: false; readonly retryAfterMs: number };

function clientKey(ip: string): CounterKey {
  return { scope: "sign-in-client", subject: ip };
}

/** An e-mail seen from one network. An address holds no space, so no two pairs read the same. */
function fromNetwork(scope: string, email: string, ip: string): CounterKey {
  return { scope, subject: `${ip} ${email}` };
}

function knownNetworkKey(email: string, ip: string): CounterKey {
  return fromNetwork("sign-in-known-network", email, ip);
}

/**
 * Counts one password attempt as failed and says whether it may go on.
 *
 * The client's address is checked first: an attempt it refuses is not counted
 * against the e-mail, so a client past its own limit cannot slow a player.
 *
 * @param email - the account's address, trimmed and in lower case
 * @param request - the request that carries the attempt, for its client address
 */
export async function admitPasswordAttempt(
  email: string,
  request: Request
): Promise<AttemptAdmission> {
  const store = sharedRateLimitStore();
  const ip = getClientIp(request);
  const hasIp = ip !== UNKNOWN_CLIENT_IP;

  if (hasIp) {
    const fromClient = await store.hit(clientKey(ip), {
      kind: "window",
      requests: CLIENT_LIMIT.requests,
      windowMs: CLIENT_LIMIT.windowMs,
    });
    if (!fromClient.allowed) return fromClient;
  }

  const isOwnNetwork =
    hasIp && (await store.remembers(knownNetworkKey(email, ip)));
  const failures = isOwnNetwork
    ? fromNetwork("sign-in-own-network", email, ip)
    : { scope: "sign-in-email", subject: email };
  const forEmail = await store.hit(failures, PASSWORD_SLOWDOWN);
  if (!forEmail.allowed) return forEmail;

  return {
    allowed: true,
    passed: async () => {
      await Promise.all([
        store.clear(failures),
        hasIp ? store.giveBack(clientKey(ip)) : undefined,
      ]);
    },
  };
}

/**
 * Remembers that the account signed in from this network, whose failures are
 * counted apart from then on. Only for a sign-in that succeeded.
 *
 * @param email - the account's address, trimmed and in lower case
 */
export async function rememberSignInNetwork(
  email: string,
  request: Request
): Promise<void> {
  const ip = getClientIp(request);
  if (ip === UNKNOWN_CLIENT_IP) return;
  await sharedRateLimitStore().remember(
    knownNetworkKey(email, ip),
    KNOWN_NETWORK_MS
  );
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
