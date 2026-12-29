import { describe, expect, it } from "vitest";
import { buildSlug } from "./build-slug";

describe("buildSlug", () => {
  it.each([
    ["Table B2", [], "table-b2"],
    ["  Élan & (budget)! ", [], "elan-budget"],
    ["Table B2", ["table-b2", "table-b2-2"], "table-b2-3"],
    // Nothing of the name fits an address.
    ["安い", [], "build"],
    ["安い", ["build"], "build-2"],
    // The switcher keeps this address for the main build.
    ["Main", [], "main-2"],
  ])("writes %j beside %j as %s", (name, taken, slug) => {
    expect(buildSlug(name, taken)).toBe(slug);
  });
});
