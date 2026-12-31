/**
 * The time limit on work that cannot be aborted.
 *
 * @module async/answer-within.test
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerWithin } from "./answer-within";

const tooLate = () => new Error("too late");

/** Work that ends as told, once `ms` have passed. */
function after(ms: number, end: () => string): Promise<string> {
  return new Promise((resolve) => setTimeout(resolve, ms)).then(end);
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("answerWithin", () => {
  it("gives the answer that comes in time, and leaves no timer behind", async () => {
    const answer = answerWithin(
      after(99, () => "here"),
      100,
      tooLate
    );

    await vi.advanceTimersByTimeAsync(99);

    expect(await answer).toBe("here");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes on the failure that comes in time", async () => {
    const answer = answerWithin(
      Promise.reject(new Error("refused")),
      100,
      tooLate
    );

    await expect(answer).rejects.toThrow("refused");
  });

  it("gives up at the limit, and ignores a failure that comes later", async () => {
    const answer = answerWithin(
      after(150, () => {
        throw new Error("refused");
      }),
      100,
      tooLate
    );
    const outcome = expect(answer).rejects.toThrow("too late");

    await vi.advanceTimersByTimeAsync(150);

    await outcome;
  });
});
