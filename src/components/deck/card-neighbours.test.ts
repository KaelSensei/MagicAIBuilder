import { describe, expect, it } from "vitest";
import { neighboursOf } from "./card-neighbours";

describe("neighboursOf", () => {
  it("puts the cards after the one that left first, then those before it from the last", () => {
    expect(neighboursOf("c", ["a", "b", "c", "d", "e"])).toEqual([
      "d",
      "e",
      "b",
      "a",
    ]);
  });

  it("has no neighbour for the only card of a list", () => {
    expect(neighboursOf("a", ["a"])).toEqual([]);
  });
});
