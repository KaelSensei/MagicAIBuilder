/**
 * One attempt at an account's password: may it go on. Whether the password is
 * right is `password-hasher.ts`'s subject.
 *
 * Identity context, server only. Sign-in (`config.ts`), the deletion of an
 * account (`DELETE /api/user/profile`), a change of password
 * (`PUT /api/user/password`) and a password given again
 * (`POST /api/user/reauth`) use it, and share its counters: a stolen session
 * gives no extra guesses.
 *
 * Two counters, both for wrong passwords only (I-61 requirements 8.2 to 8.5):
 *
 * - per client address, over all e-mails, so that one password cannot be tried
 *   on many accounts;
 * - per e-mail, whether or not an account has it: each failure in a row makes
 *   the next attempt wait longer. The browsers and the networks the account
 *   signed in from in the last 30 days each have a counter of their own, so a
 *   stranger's failures never make the owner wait there. The browser is known
 *   by its cookie (`session-registry/device-cookie.ts`), on any network.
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
import type {
  CounterKey,
  RateLimitStore,
} from "@/lib/rate-limit/rate-limit-store";
import { deviceCookieOf } from "./session-registry/device-cookie";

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

/**
 * An e-mail seen from one network or one browser. Neither an address nor a
 * device cookie holds a space, so no two pairs read the same.
 */
function seenFrom(scope: string, email: string, place: string): CounterKey {
  return { scope, subject: `${place} ${email}` };
}

/** The two counters of a place: that it is the account's own, and its failures. */
const PLACES = {
  device: { known: "sign-in-known-device", own: "sign-in-own-device" },
  network: { known: "sign-in-known-network", own: "sign-in-own-network" },
} as const;

/** What the request says of where it comes from; null for what it does not say. */
function placesOf(request: Request) {
  const ip = getClientIp(request);
  return {
    device: deviceCookieOf(request),
    network: ip === UNKNOWN_CLIENT_IP ? null : ip,
  };
}

/** The counter of an attempt's failures: its place's when the account knows it. */
async function failureCounter(
  store: RateLimitStore,
  email: string,
  request: Request
): Promise<CounterKey> {
  const places = placesOf(request);
  const ownAt = async (kind: keyof typeof PLACES) => {
    const place = places[kind];
    if (place === null) return null;
    const { known, own } = PLACES[kind];
    return (await store.remembers(seenFrom(known, email, place)))
      ? seenFrom(own, email, place)
      : null;
  };
  const [device, network] = await Promise.all([
    ownAt("device"),
    ownAt("network"),
  ]);
  return device ?? network ?? { scope: "sign-in-email", subject: email };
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

  const failures = await failureCounter(store, email, request);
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
 * Remembers that the account signed in from this browser and this network,
 * whose failures are counted apart from then on. Only for a sign-in that
 * succeeded.
 *
 * @param email - the account's address, trimmed and in lower case
 */
export async function rememberSignInPlace(
  email: string,
  request: Request
): Promise<void> {
  const store = sharedRateLimitStore();
  const { device, network } = placesOf(request);
  const remember = (kind: keyof typeof PLACES, place: string | null) =>
    place === null
      ? undefined
      : store.remember(
          seenFrom(PLACES[kind].known, email, place),
          KNOWN_NETWORK_MS
        );
  await Promise.all([remember("device", device), remember("network", network)]);
}
