/**
 * The rate-limit counters in the memory of one server instance.
 *
 * Shared kernel. It costs nothing, so it holds the limits of cheap public
 * reads. It also stands in for the shared store while that one is away, and
 * serves the tests as the port's fake. Each instance counts alone, and a
 * restart clears everything.
 *
 * @module rate-limit/instance-store
 */
import type {
  CounterKey,
  RateLimitDecision,
  RateLimitRule,
  RateLimitStore,
} from "./rate-limit-store";

interface Counter {
  readonly count: number;
  /** When the next request may go on, for a slowdown. */
  readonly blockedUntil: number;
  /**
   * When the counter is worth nothing any more. Each one keeps its own date:
   * the limits share this map, and a caller with a short window must not evict
   * the counter of a long one.
   */
  readonly expiresAt: number;
}

const ALLOWED: RateLimitDecision = { allowed: true };

/** The wait the slowdown sets after its `count`-th request, `count` from 1. */
function waitAfter(count: number, waitsMs: readonly number[]): number {
  return waitsMs[Math.min(count, waitsMs.length) - 1] ?? 0;
}

function mapKey({ scope, subject }: CounterKey): string {
  return `${scope}:${subject}`;
}

/** The counter after one more request, or the milliseconds until one may come. */
function countOne(
  held: Counter | undefined,
  rule: RateLimitRule,
  now: number
): Counter | number {
  const count = (held?.count ?? 0) + 1;
  switch (rule.kind) {
    case "window":
      if (held && count > rule.requests) return held.expiresAt - now;
      return {
        count,
        blockedUntil: 0,
        expiresAt: held?.expiresAt ?? now + rule.windowMs,
      };
    case "slowdown":
      if (held && held.blockedUntil > now) return held.blockedUntil - now;
      return {
        count,
        blockedUntil: now + waitAfter(count, rule.waitsMs),
        expiresAt: now + rule.forgetAfterMs,
      };
    default: {
      const unhandled: never = rule;
      return unhandled;
    }
  }
}

/**
 * @param clock - the time in milliseconds since 1970
 * @returns an empty store
 */
export function createInstanceRateLimitStore(
  clock: () => number = () => Date.now()
): RateLimitStore {
  const counters = new Map<string, Counter>();

  function live(key: CounterKey, now: number): Counter | undefined {
    const held = counters.get(mapKey(key));
    return held && held.expiresAt > now ? held : undefined;
  }

  /** Keeps the map from growing with every address ever seen. */
  function prune(now: number): void {
    for (const [key, counter] of counters) {
      if (counter.expiresAt <= now) counters.delete(key);
    }
  }

  return {
    async hit(key, rule) {
      const now = clock();
      prune(now);
      const next = countOne(live(key, now), rule, now);
      if (typeof next === "number") {
        return { allowed: false, retryAfterMs: next };
      }
      counters.set(mapKey(key), next);
      return ALLOWED;
    },
    async giveBack(key) {
      const held = live(key, clock());
      if (!held) return;
      counters.set(mapKey(key), {
        ...held,
        count: Math.max(0, held.count - 1),
      });
    },
    async clear(key) {
      counters.delete(mapKey(key));
    },
    async remember(key, forMs) {
      const now = clock();
      counters.set(mapKey(key), {
        count: 0,
        blockedUntil: 0,
        expiresAt: Math.max(live(key, now)?.expiresAt ?? 0, now + forMs),
      });
    },
    async remembers(key) {
      return live(key, clock()) !== undefined;
    },
  };
}
