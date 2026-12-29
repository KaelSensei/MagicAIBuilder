// @vitest-environment node
/** The token of a share link: hard to guess, and told from what no link can hold. */
import { expect, it } from "vitest";
import { isShareToken, newShareToken } from "./share-link";

it("draws 72 bits, another each time, as a word an address can hold", () => {
  const tokens = Array.from({ length: 50 }, newShareToken);
  expect(new Set(tokens).size).toBe(50);
  for (const token of tokens) {
    expect(token).toMatch(/^[\w-]{12}$/);
    expect(isShareToken(token)).toBe(true);
  }
});
