// @vitest-environment node
/** The name offered for a build made from a deck. */
import { expect, it } from "vitest";
import { buildNameOfDeck } from "./build-name";
import { MAX_BUILD_NAME_LENGTH } from "./build-limits";

it("is the deck's own name, cut to what a build's name may hold", () => {
  expect(buildNameOfDeck("Atraxa, shop")).toBe("Atraxa, shop");
  expect(buildNameOfDeck("a".repeat(200))).toBe(
    "a".repeat(MAX_BUILD_NAME_LENGTH)
  );
});

it("is never cut in the middle of a character", () => {
  const name = `${"a".repeat(MAX_BUILD_NAME_LENGTH - 1)}🔥`;

  expect(buildNameOfDeck(name)).toBe("a".repeat(MAX_BUILD_NAME_LENGTH - 1));
  expect(buildNameOfDeck(`${name.slice(1)}!`)).toBe(name.slice(1));
});
