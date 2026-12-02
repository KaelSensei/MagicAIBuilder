/**
 * I-16 slice 6: after failed loads of the commitment index, the browser waits
 * before it asks again, longer after each failure in a row.
 */
import { describe, expect, it } from "vitest";
import { commitmentRetryDelay } from "./commitment-retry";

describe("commitmentRetryDelay", () => {
  it.each([
    { failures: 1, delay: 10_000 },
    { failures: 2, delay: 20_000 },
    { failures: 3, delay: 40_000 },
    { failures: 5, delay: 160_000 },
  ])(
    "waits $delay ms after $failures failure(s) in a row",
    ({ failures, delay }) => {
      expect(commitmentRetryDelay(failures)).toBe(delay);
    }
  );

  it.each([6, 7, 40])(
    "never waits more than five minutes, even after %i failures",
    (failures) => {
      expect(commitmentRetryDelay(failures)).toBe(300_000);
    }
  );
});
