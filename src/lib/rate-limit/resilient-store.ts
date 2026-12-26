/**
 * Keeps the rate limits working while the shared store does not.
 *
 * Shared kernel. A call the shared store fails, or does not answer in time, is
 * answered by the instance's own counters: the limit gets looser, since each
 * instance counts alone, but the door is neither open nor shut. That is also
 * what happens between a deployment and the migration that creates the table.
 *
 * After a failure the shared store is left alone for a moment. Otherwise every
 * request would wait for the timeout, and Prisma would print its own error
 * line for each one.
 *
 * @module rate-limit/resilient-store
 */
import type { RateLimitStore } from "./rate-limit-store";

/** Longer than a healthy query, shorter than a wait a player notices much. */
const ANSWER_WITHIN_MS = 500;

/** How long the shared store is left alone after a failure. */
const PAUSE_MS = 30_000;

/** What the store is built from. */
export interface ResilientStoreOptions {
  readonly shared: RateLimitStore;
  /** Answers while `shared` cannot. */
  readonly instance: RateLimitStore;
  /** Told once for each pause, never with a key. */
  readonly onFailure: (cause: unknown) => void;
  /** The time in milliseconds since 1970. */
  readonly clock?: () => number;
}

/** The shared store did not answer in time. */
export class RateLimitStoreTimeout extends Error {
  override readonly name = "RateLimitStoreTimeout";
}

async function withinTime<T>(answer: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new RateLimitStoreTimeout("No answer in time")),
      ANSWER_WITHIN_MS
    );
  });
  try {
    return await Promise.race([answer, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** @returns a store that never rejects as long as `instance` does not */
export function createResilientRateLimitStore({
  shared,
  instance,
  onFailure,
  clock = () => Date.now(),
}: ResilientStoreOptions): RateLimitStore {
  let pausedUntil = 0;

  async function ask<T>(
    call: (store: RateLimitStore) => Promise<T>
  ): Promise<T> {
    if (clock() < pausedUntil) return call(instance);
    try {
      return await withinTime(call(shared));
    } catch (cause) {
      // Requests already on their way fail together: only the first one tells.
      if (clock() >= pausedUntil) {
        pausedUntil = clock() + PAUSE_MS;
        onFailure(cause);
      }
      return call(instance);
    }
  }

  return {
    hit: (key, rule) => ask((store) => store.hit(key, rule)),
    giveBack: (key) => ask((store) => store.giveBack(key)),
    clear: (key) => ask((store) => store.clear(key)),
    remember: (key, forMs) => ask((store) => store.remember(key, forMs)),
    remembers: (key) => ask((store) => store.remembers(key)),
  };
}
