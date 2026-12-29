/**
 * The port of the rate limits: where the counters are kept.
 *
 * Shared kernel, types only. Two adapters keep the promises written here,
 * checked by one suite (`testing/rate-limit-store-contract.ts`): the memory of
 * one server instance (`instance-store.ts`) and a PostgreSQL table every
 * instance shares (`postgres-store.ts`).
 *
 * @module rate-limit/rate-limit-store
 */

/** One counter: what is limited, and who it is counted for. */
export interface CounterKey {
  /** The limit's name. It may be stored and read by an operator. */
  readonly scope: string;
  /** An account id, a client address or an e-mail. Never stored outside this process in clear, never logged. */
  readonly subject: string;
}

/** At most `requests` per window. The window opens with its first request. */
export interface WindowRule {
  readonly kind: "window";
  /** At least 1. */
  readonly requests: number;
  readonly windowMs: number;
}

/** Each request makes the next one wait, longer and longer, until `clear`. */
export interface SlowdownRule {
  readonly kind: "slowdown";
  /** The wait after the first request, the second… The last one repeats. Not empty. */
  readonly waitsMs: readonly number[];
  /** With no request for this long, the count starts again. Longer than every wait. */
  readonly forgetAfterMs: number;
}

/** How a counter decides. */
export type RateLimitRule = WindowRule | SlowdownRule;

/** Whether a request may go on, and if not, when the next one may. */
export type RateLimitDecision =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      /** Milliseconds to wait. Always positive. */
      readonly retryAfterMs: number;
    };

/** Where the counters are kept. Any call may reject when the store is away. */
export interface RateLimitStore {
  /**
   * Counts one request, or refuses it. The check and the count are one step:
   * of many requests sent at once, only as many as the rule allows get through.
   * A refused request changes nothing.
   */
  hit(key: CounterKey, rule: RateLimitRule): Promise<RateLimitDecision>;
  /** Takes one counted request back. Never goes below zero. */
  giveBack(key: CounterKey): Promise<void>;
  /** Forgets the counter, so the next request is the first one. */
  clear(key: CounterKey): Promise<void>;
  /** Marks the key for `forMs` from now. A longer mark already there stays. */
  remember(key: CounterKey, forMs: number): Promise<void>;
  /** Whether the key is marked. Changes nothing. */
  remembers(key: CounterKey): Promise<boolean>;
}
