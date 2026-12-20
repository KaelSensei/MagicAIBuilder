import { describe, expect, it } from "vitest";
import { likeMatches } from "@/test/postgres-like";
import { likeLiteral } from "./like-literal";

/** A text, and another one that the text unescaped would match as a pattern. */
const CASES = [
  { text: "dark_elf", lookalike: "dark-elf" },
  { text: "50%", lookalike: "50 cards" },
  { text: String.raw`a\b`, lookalike: "ab" },
] as const;

describe("likeLiteral", () => {
  it.each(CASES)("makes a pattern of $text that matches only it", ({ text, lookalike }) => {
    expect(likeMatches(lookalike, text, true)).toBe(true);

    expect(likeMatches(text, likeLiteral(text), true)).toBe(true);
    expect(likeMatches(lookalike, likeLiteral(text), true)).toBe(false);
  });

  it("makes a pattern the database accepts of a text that ends with a backslash", () => {
    const text = "a\\";

    expect(() => likeMatches(text, text, true)).toThrow(/escape character/);
    expect(likeMatches(text, likeLiteral(text), true)).toBe(true);
  });
});
