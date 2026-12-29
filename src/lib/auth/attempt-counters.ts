/**
 * Counts the attempts at something that can be guessed: a password, or the six
 * digits of an authenticator app. Whether it is right is the caller's subject.
 *
 * Identity context, server only. `password-attempt.ts` and
 * `two-step/code-attempt.ts` name the counters, which they do not share.
 *
 * Two counters, both for failures only (I-61 requirements 8.2 to 8.5):
 *
 * - per client address, over all e-mails, so that one guess cannot be tried on
 *   many accounts;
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
 * @module auth/attempt-counters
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
  type RateLimit,
} from "@/lib/rate-limit/limits";
import type {
  CounterKey,
  RateLimitStore,
} from "@/lib/rate-limit/rate-limit-store";
import { deviceCookieOf } from "./session-registry/device-cookie";

/** Whether an attempt may go on, and if not, when the next one may. */
export type AttemptAdmission =
  | {
      readonly allowed: true;
      /** To call once the guess proved right: the attempt no longer counts, nor do the failures before it. */
      readonly passed: () => Promise<void>;
    }
  | { readonly allowed: false; readonly retryAfterMs: number };

/** The names one kind of attempt is counted under. */
export interface AttemptCounters {
  /** Per client address, over all accounts. */
  readonly client: { readonly scope: string; readonly limit: RateLimit };
  /** Per e-mail, from a place the account never signed in from. */
  readonly anywhere: string;
  /** Per e-mail, from one browser or one network of its own. */
  readonly device: string;
  readonly network: string;
}

/**
 * An e-mail seen from one network or one browser. Neither an address nor a
 * device cookie holds a space, so no two pairs read the same.
 */
function seenFrom(scope: string, email: string, place: string): CounterKey {
  return { scope, subject: `${place} ${email}` };
}

/** What says that a place is the account's own, whatever is attempted there. */
const KNOWN = {
  device: "sign-in-known-device",
  network: "sign-in-known-network",
} as const;

/** What the request says of where it comes from; null for what it does not say. */
function placesOf(request: Request) {
  const ip = getClientIp(request);
  return {
    device: deviceCookieOf(request),
    network: ip === UNKNOWN_CLIENT_IP ? null : ip,
  };
}

/** An attempt at one account. */
export interface Attempt {
  /** The account's address, trimmed and in lower case. */
  readonly email: string;
  /** The request that carries the attempt, for the place it comes from. */
  readonly request: Request;
}

/** The counter of an attempt's failures: its place's when the account knows it. */
async function failureCounter(
  store: RateLimitStore,
  counters: AttemptCounters,
  { email, request }: Attempt
): Promise<CounterKey> {
  const places = placesOf(request);
  const ownAt = async (kind: keyof typeof KNOWN) => {
    const place = places[kind];
    if (place === null) return null;
    return (await store.remembers(seenFrom(KNOWN[kind], email, place)))
      ? seenFrom(counters[kind], email, place)
      : null;
  };
  const [device, network] = await Promise.all([
    ownAt("device"),
    ownAt("network"),
  ]);
  return device ?? network ?? { scope: counters.anywhere, subject: email };
}

/** Counts one attempt of a client address, over all accounts. */
export async function admitFromClient(
  { client }: Pick<AttemptCounters, "client">,
  request: Request
): Promise<AttemptAdmission> {
  const ip = getClientIp(request);
  if (ip === UNKNOWN_CLIENT_IP)
    return { allowed: true, passed: async () => {} };
  const store = sharedRateLimitStore();
  const key = { scope: client.scope, subject: ip };
  const { requests, windowMs } = client.limit;
  const hit = await store.hit(key, { kind: "window", requests, windowMs });
  if (!hit.allowed) return hit;
  return { allowed: true, passed: () => store.giveBack(key) };
}

/**
 * Counts one attempt as failed and says whether it may go on.
 *
 * The client's address is checked first: an attempt it refuses is not counted
 * against the e-mail, so a client past its own limit cannot slow a player.
 */
export async function admitAttempt(
  counters: AttemptCounters,
  attempt: Attempt
): Promise<AttemptAdmission> {
  const fromClient = await admitFromClient(counters, attempt.request);
  if (!fromClient.allowed) return fromClient;

  const store = sharedRateLimitStore();
  const failures = await failureCounter(store, counters, attempt);
  const forEmail = await store.hit(failures, PASSWORD_SLOWDOWN);
  if (!forEmail.allowed) return forEmail;

  return {
    allowed: true,
    passed: async () => {
      await Promise.all([store.clear(failures), fromClient.passed()]);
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
  const remember = (kind: keyof typeof KNOWN, place: string | null) =>
    place === null
      ? undefined
      : store.remember(seenFrom(KNOWN[kind], email, place), KNOWN_NETWORK_MS);
  await Promise.all([remember("device", device), remember("network", network)]);
}
