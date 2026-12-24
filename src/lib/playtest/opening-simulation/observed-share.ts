/**
 * A share counted in a sample of simulated games, with the range that sample can vouch for
 * (I-21 requirement 2.3).
 *
 * Context: playtest, the opening simulation. The range is the Wilson score interval at 95%
 * confidence: E. B. Wilson, "Probable Inference, the Law of Succession, and Statistical
 * Inference", Journal of the American Statistical Association 22 (1927), 209–212. Unlike the
 * textbook "± margin" it stays inside 0–100% and keeps its width near both ends, where land
 * figures often lie. It uses the four operations and `Math.sqrt` only, which every engine
 * rounds the same way (IEEE 754), so a seed gives the same digits on every machine.
 * Not responsible for: comparing two samples (I-21 slice 5) or the words on screen.
 *
 * @module playtest/opening-simulation/observed-share
 */

/** Standard normal quantile of 0.975: 95% of a normal curve lies within ± this many deviations. */
const Z_95 = 1.959963984540054;

/** How often something happened in a sample, and the 95% range around it. Shares are in 0–1. */
export interface ObservedShare {
  /** Games in which it happened */
  readonly count: number;
  /** Games looked at */
  readonly total: number;
  readonly share: number;
  /** Lower end of the 95% range */
  readonly low: number;
  /** Upper end of the 95% range */
  readonly high: number;
}

/**
 * The share `count` of `total` makes, with its 95% Wilson interval.
 *
 * @example
 * observedShare(8_000, 10_000); // → { …, share: 0.8, low: ≈ 0.7920, high: ≈ 0.8077 }
 *
 * @param count - games in which it happened, from 0 to `total`
 * @param total - games looked at
 * @returns the share and its range, or null when no game was looked at: an unknown, not a zero
 */
export function observedShare(
  count: number,
  total: number
): ObservedShare | null {
  if (total === 0) return null;
  const share = count / total;
  const perGame = (Z_95 * Z_95) / total;
  const centre = share + perGame / 2;
  const reach = Math.sqrt(perGame * (share * (1 - share) + perGame / 4));
  return {
    count,
    total,
    share,
    // The ends at 0 and total are exactly 0 and 1; rounding could step just past them.
    low: Math.max(0, (centre - reach) / (1 + perGame)),
    high: Math.min(1, (centre + reach) / (1 + perGame)),
  };
}
