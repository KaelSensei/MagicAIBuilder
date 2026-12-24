/** The seed a player reads, copies and types back (I-21 requirement 1.3). */
import { describe, expect, it } from "vitest";
import { MAX_SEED, newSeed, parseSeed } from "./seed";

describe("parseSeed", () => {
  it.each([
    ["482913", 482_913],
    [" 42 ", 42],
    ["0", 0],
    [String(MAX_SEED), MAX_SEED],
  ])("reads %j", (text, seed) => {
    expect(parseSeed(text)).toBe(seed);
  });

  it.each(["", "  ", "-1", "1.5", "1e3", "seed", "0x10", String(MAX_SEED + 1)])(
    "refuses %j, which would run as another seed or as none",
    (text) => {
      expect(parseSeed(text)).toBeNull();
    }
  );
});

describe("newSeed", () => {
  it("draws a seed of six digits at most, short enough to quote", () => {
    const upperBounds: number[] = [];
    const seed = newSeed({
      intBelow: (upperExclusive) => {
        upperBounds.push(upperExclusive);
        return upperExclusive - 1;
      },
    });
    expect(seed).toBe(999_999);
    expect(upperBounds).toEqual([1_000_000]);
  });

  it("draws one it can read back", () => {
    const seed = newSeed();
    expect(parseSeed(String(seed))).toBe(seed);
  });
});
