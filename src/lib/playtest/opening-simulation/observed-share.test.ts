/**
 * The share of a sample with its 95% interval (I-21 requirement 2.3), against
 * Newcombe's published Wilson intervals.
 */
import { describe, expect, it } from "vitest";
import { observedShare } from "./observed-share";

describe("observedShare", () => {
  // R. G. Newcombe, "Two-sided confidence intervals for the single proportion",
  // Statistics in Medicine 17 (1998), Table I, method 3 (Wilson score).
  it.each([
    { count: 81, total: 263, low: 0.2553, high: 0.3662 },
    { count: 15, total: 148, low: 0.0624, high: 0.1605 },
    { count: 0, total: 20, low: 0, high: 0.1611 },
    { count: 1, total: 29, low: 0.0061, high: 0.1718 },
  ])(
    "gives the published 95% range of $count in $total",
    ({ count, total, low, high }) => {
      const share = observedShare(count, total);
      expect(share?.share).toBe(count / total);
      expect(share?.low).toBeCloseTo(low, 4);
      expect(share?.high).toBeCloseTo(high, 4);
    }
  );

  it("narrows when the same share comes from more games", () => {
    const small = observedShare(800, 1_000);
    const large = observedShare(8_000, 10_000);
    expect(widthOf(large)).toBeLessThan(widthOf(small) / 3);
  });

  it("never leaves 0% to 100%", () => {
    expect(observedShare(0, 7)?.low).toBe(0);
    expect(observedShare(7, 7)?.high).toBe(1);
  });

  it("has no share for a hand no game was dealt, rather than a zero", () => {
    expect(observedShare(0, 0)).toBeNull();
  });
});

function widthOf(share: ReturnType<typeof observedShare>): number {
  return share === null ? Number.NaN : share.high - share.low;
}
