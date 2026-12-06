/**
 * The target mismatch policy (I-77 11.3): only an estimate above the target
 * is a mismatch, and it carries both numbers for the warning.
 *
 * Solitary: a pure comparison of two brackets.
 */
import { describe, expect, it } from "vitest";
import { targetMismatch } from "./target-mismatch";

describe("targetMismatch", () => {
  it("names the estimate and the target when the estimate is above the target", () => {
    expect(targetMismatch(3, 2)).toEqual({ estimate: 3, target: 2 });
  });

  it("finds no mismatch when the estimate equals the target", () => {
    expect(targetMismatch(3, 3)).toBeNull();
  });

  it("finds no mismatch when the estimate is under the target", () => {
    expect(targetMismatch(1, 2)).toBeNull();
  });

  it("finds no mismatch for a deck with no target", () => {
    expect(targetMismatch(4, undefined)).toBeNull();
    expect(targetMismatch(4, null)).toBeNull();
  });
});
