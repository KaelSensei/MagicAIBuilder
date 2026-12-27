/**
 * What every `RateLimitStore` must do, as cases any adapter's test file runs.
 *
 * The in-memory adapter and the PostgreSQL one run the same cases, so a route
 * test on the first says something about production.
 *
 * @module rate-limit/testing/rate-limit-store-contract
 */
import { expect } from "vitest";
import type {
  CounterKey,
  RateLimitDecision,
  RateLimitStore,
  SlowdownRule,
  WindowRule,
} from "@/lib/rate-limit/rate-limit-store";

/** A store under test, with a way to let time pass. */
export interface RateLimitStoreHarness {
  readonly store: RateLimitStore;
  readonly advance: (ms: number) => Promise<void>;
}

/** One promise of the port. */
export interface RateLimitStoreCase {
  readonly name: string;
  readonly run: (harness: RateLimitStoreHarness) => Promise<void>;
}

const MINUTE = 60_000;
/** PostgreSQL's clock runs during a test, so a wait is checked within this. */
const CLOCK_SLACK_MS = 5_000;

const THREE_A_MINUTE: WindowRule = {
  kind: "window",
  requests: 3,
  windowMs: MINUTE,
};
const SLOWER_EACH_TIME: SlowdownRule = {
  kind: "slowdown",
  waitsMs: [0, MINUTE, 2 * MINUTE],
  forgetAfterMs: 60 * MINUTE,
};
const PLAYER: CounterKey = { scope: "test", subject: "player" };
const OTHER: CounterKey = { scope: "test", subject: "other" };

function expectWait(decision: RateLimitDecision, ms: number): void {
  if (decision.allowed) throw new Error("the request was not refused");
  expect(decision.retryAfterMs).toBeGreaterThan(ms - CLOCK_SLACK_MS);
  expect(decision.retryAfterMs).toBeLessThanOrEqual(ms);
}

async function fillWindow(store: RateLimitStore): Promise<void> {
  for (let sent = 0; sent < THREE_A_MINUTE.requests; sent += 1) {
    expect(await store.hit(PLAYER, THREE_A_MINUTE)).toEqual({ allowed: true });
  }
}

/** The cases, in the order the port documents its calls. */
export const RATE_LIMIT_STORE_CONTRACT_CASES: readonly RateLimitStoreCase[] = [
  {
    name: "a window allows its requests, then says how long is left",
    run: async ({ store, advance }) => {
      await fillWindow(store);
      await advance(MINUTE / 2);
      expectWait(await store.hit(PLAYER, THREE_A_MINUTE), MINUTE / 2);
    },
  },
  {
    name: "a window opens again when it ends, however many it refused",
    run: async ({ store, advance }) => {
      await fillWindow(store);
      await store.hit(PLAYER, THREE_A_MINUTE);
      await advance(MINUTE);
      await fillWindow(store);
      expectWait(await store.hit(PLAYER, THREE_A_MINUTE), MINUTE);
    },
  },
  {
    name: "requests sent at once cannot pass the limit together",
    run: async ({ store }) => {
      const decisions = await Promise.all(
        Array.from({ length: 12 }, () => store.hit(PLAYER, THREE_A_MINUTE))
      );
      expect(decisions.filter(({ allowed }) => allowed)).toHaveLength(3);
    },
  },
  {
    name: "counts each subject and each scope alone",
    run: async ({ store }) => {
      await fillWindow(store);
      const allowed = { allowed: true };
      expect(await store.hit(OTHER, THREE_A_MINUTE)).toEqual(allowed);
      const elsewhere = { ...PLAYER, scope: "test-2" };
      expect(await store.hit(elsewhere, THREE_A_MINUTE)).toEqual(allowed);
    },
  },
  {
    name: "a request given back leaves room for one more, refusals not counted",
    run: async ({ store }) => {
      await fillWindow(store);
      await store.hit(PLAYER, THREE_A_MINUTE);
      await store.giveBack(PLAYER);
      expect((await store.hit(PLAYER, THREE_A_MINUTE)).allowed).toBe(true);
      expect((await store.hit(PLAYER, THREE_A_MINUTE)).allowed).toBe(false);
    },
  },
  {
    name: "giving back what was never counted gains nothing",
    run: async ({ store }) => {
      await store.giveBack(PLAYER);
      await store.hit(PLAYER, THREE_A_MINUTE);
      await store.giveBack(PLAYER);
      await store.giveBack(PLAYER);
      await fillWindow(store);
      expect((await store.hit(PLAYER, THREE_A_MINUTE)).allowed).toBe(false);
    },
  },
  {
    name: "a slowdown waits longer each time, and its last wait repeats",
    run: async ({ store, advance }) => {
      const hit = () => store.hit(PLAYER, SLOWER_EACH_TIME);
      expect((await hit()).allowed).toBe(true);
      expect((await hit()).allowed).toBe(true);
      expectWait(await hit(), MINUTE);
      await advance(MINUTE);
      expect((await hit()).allowed).toBe(true);
      expectWait(await hit(), 2 * MINUTE);
      await advance(2 * MINUTE);
      expect((await hit()).allowed).toBe(true);
      expectWait(await hit(), 2 * MINUTE);
    },
  },
  {
    name: "a slowdown lets one through of many sent at once",
    run: async ({ store }) => {
      const hit = () => store.hit(PLAYER, SLOWER_EACH_TIME);
      await hit();
      const decisions = await Promise.all(Array.from({ length: 8 }, hit));
      expect(decisions.filter(({ allowed }) => allowed)).toHaveLength(1);
    },
  },
  {
    name: "a slowdown starts again after a long quiet time",
    run: async ({ store, advance }) => {
      const hit = () => store.hit(PLAYER, SLOWER_EACH_TIME);
      await hit();
      await hit();
      await advance(SLOWER_EACH_TIME.forgetAfterMs);
      expect((await hit()).allowed).toBe(true);
      expect((await hit()).allowed).toBe(true);
      expectWait(await hit(), MINUTE);
    },
  },
  {
    name: "a cleared counter starts again, and only that one",
    run: async ({ store }) => {
      const hit = (key: CounterKey) => store.hit(key, SLOWER_EACH_TIME);
      for (const key of [PLAYER, PLAYER, OTHER, OTHER]) await hit(key);
      await store.clear(PLAYER);
      expect((await hit(PLAYER)).allowed).toBe(true);
      expect((await hit(OTHER)).allowed).toBe(false);
    },
  },
  {
    name: "remembers a key until its date, which a shorter mark does not bring closer",
    run: async ({ store, advance }) => {
      expect(await store.remembers(PLAYER)).toBe(false);
      await store.remember(PLAYER, 2 * MINUTE);
      await store.remember(PLAYER, MINUTE);
      await advance(MINUTE);
      expect(await store.remembers(PLAYER)).toBe(true);
      expect(await store.remembers(OTHER)).toBe(false);
      await advance(MINUTE);
      expect(await store.remembers(PLAYER)).toBe(false);
    },
  },
  {
    name: "a new mark makes the key last longer",
    run: async ({ store, advance }) => {
      await store.remember(PLAYER, MINUTE);
      await advance(MINUTE / 2);
      await store.remember(PLAYER, MINUTE);
      await advance(MINUTE / 2);
      expect(await store.remembers(PLAYER)).toBe(true);
    },
  },
];
