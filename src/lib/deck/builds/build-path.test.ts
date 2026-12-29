/** The address of a page on one of a deck's builds (I-55 9.2). */
import { expect, it } from "vitest";
import { pathOnBuild } from "./build-path";

it("names the build in the query, and keeps the plain address for the main one", () => {
  expect(pathOnBuild("/deck/deck-1", "table-b2")).toBe(
    "/deck/deck-1?build=table-b2"
  );
  expect(pathOnBuild("/deck/deck-1", "a&b")).toBe("/deck/deck-1?build=a%26b");
  expect(pathOnBuild("/deck/deck-1", null)).toBe("/deck/deck-1");
  expect(pathOnBuild("/deck/deck-1", undefined)).toBe("/deck/deck-1");
});
