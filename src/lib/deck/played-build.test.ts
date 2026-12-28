/**
 * What a saved version says of the build it was played as (I-55 7.6), read back from its stored
 * card list.
 */
import { describe, expect, it } from "vitest";
import {
  cardsPlayedAs,
  isEmptiedVersion,
  playedBuildIn,
  playedBuildOf,
  versionKeptForRuns,
} from "./played-build";
import { restoredDeckCards } from "./snapshot-restore";

const TABLE = { id: "build-1", name: "Table B2" };
const FOREST = { name: "Forest", scryfallId: "forest-1", quantity: 6 };

describe("a version played as a build", () => {
  it("says which build, and still reads as the same cards without a trace of it", () => {
    const list = cardsPlayedAs(TABLE, [FOREST]);

    expect(playedBuildOf(list)).toEqual(TABLE);
    expect(isEmptiedVersion(list)).toBe(false);
    expect(restoredDeckCards("deck-1", list)).toEqual(
      restoredDeckCards("deck-1", [FOREST])
    );
  });

  it("keeps the build's name alone once the player deletes it", () => {
    const list = versionKeptForRuns(TABLE);

    expect(playedBuildOf(list)).toEqual(TABLE);
    expect(isEmptiedVersion(list)).toBe(true);
    expect(JSON.stringify(list)).not.toContain("Forest");
  });

  it.each([
    ["the main build's rows", [FOREST]],
    ["an empty list", []],
    ["a list that is no list", { build: TABLE }],
    ["nothing", null],
    ["a row that is no card", ["Forest"]],
  ])("is not found in %s", (_what, list) => {
    expect(playedBuildOf(list)).toBeNull();
    expect(isEmptiedVersion(list)).toBe(false);
  });

  it.each([
    null,
    "build-1",
    {},
    { id: "build-1" },
    { name: "Table B2" },
    { id: "", name: "Table B2" },
    { id: 1, name: "Table B2" },
    { id: "build-1", name: 2 },
  ])("is not read from a damaged mark: %j", (mark) => {
    expect(playedBuildIn(mark)).toBeNull();
  });

  it("keeps nothing but the id and the name of the mark", () => {
    expect(playedBuildIn({ ...TABLE, note: "private" })).toEqual(TABLE);
  });
});
