import { describe, expect, it } from "vitest";
import { usernameProblem } from "./username-rule";

describe("usernameProblem", () => {
  it.each([
    ["ab", "length"],
    ["abc", null],
    ["a".repeat(30), null],
    ["a".repeat(31), "length"],
    ["Giada_font-2", null],
    [" giada", "characters"],
    ["giada!", "characters"],
    ["gia da", "characters"],
    ["josé", "characters"],
  ])("reads %j as %j", (username, problem) => {
    expect(usernameProblem(username)).toBe(problem);
  });
});
