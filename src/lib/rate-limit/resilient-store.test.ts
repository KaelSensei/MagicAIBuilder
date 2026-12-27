import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createInstanceRateLimitStore } from "./instance-store";
import type { RateLimitStore, WindowRule } from "./rate-limit-store";
import {
  createResilientRateLimitStore,
  RateLimitStoreTimeout,
} from "./resilient-store";
import { RATE_LIMIT_STORE_CONTRACT_CASES } from "./testing/rate-limit-store-contract";

const KEY = { scope: "test", subject: "player" };
const TWO: WindowRule = { kind: "window", requests: 2, windowMs: 3_600_000 };

/** A store whose every call ends the same way, and counts its calls. */
function storeAnswering(answer: () => Promise<never>) {
  let calls = 0;
  const call = () => {
    calls += 1;
    return answer();
  };
  const store: RateLimitStore = {
    hit: call,
    giveBack: call,
    clear: call,
    remember: call,
    remembers: call,
  };
  return { store, calls: () => calls };
}

const failing = () =>
  storeAnswering(() => Promise.reject(new Error("no such table")));

function resilient(shared: RateLimitStore) {
  const failures: unknown[] = [];
  const store = createResilientRateLimitStore({
    shared,
    instance: createInstanceRateLimitStore(),
    onFailure: (cause) => failures.push(cause),
  });
  return { store, failures };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the shared store with a way out", () => {
  const advance = async (ms: number) => {
    vi.advanceTimersByTime(ms);
  };

  it.each(RATE_LIMIT_STORE_CONTRACT_CASES)(
    "keeps the contract while the shared store works: $name",
    ({ run }) =>
      run({ store: resilient(createInstanceRateLimitStore()).store, advance })
  );

  it.each(RATE_LIMIT_STORE_CONTRACT_CASES)(
    "keeps the contract in one instance while the shared store fails: $name",
    async ({ run }) => {
      // Down for good: after each pause it is asked once more, and fails again.
      const { store } = resilient(failing().store);
      await run({ store, advance });
    }
  );

  it("still limits when the shared store fails", async () => {
    const { store } = resilient(failing().store);

    const decisions = [
      await store.hit(KEY, TWO),
      await store.hit(KEY, TWO),
      await store.hit(KEY, TWO),
    ];

    expect(decisions.map(({ allowed }) => allowed)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("does not wait more than half a second for an answer", async () => {
    const { store, failures } = resilient(
      storeAnswering(() => new Promise<never>(() => undefined)).store
    );

    const decision = store.hit(KEY, TWO);
    await vi.advanceTimersByTimeAsync(500);

    expect(await decision).toEqual({ allowed: true });
    expect(failures).toEqual([expect.any(RateLimitStoreTimeout)]);
  });

  it("tells once and leaves the store alone for 30 seconds, then tries again", async () => {
    const shared = failing();
    const { store, failures } = resilient(shared.store);

    await Promise.all([store.hit(KEY, TWO), store.hit(KEY, TWO)]);
    await store.hit(KEY, TWO);
    expect(failures).toHaveLength(1);
    expect(shared.calls()).toBe(2);

    vi.advanceTimersByTime(30_000);
    await store.hit(KEY, TWO);
    expect(failures).toHaveLength(2);
    expect(shared.calls()).toBe(3);
  });
});
