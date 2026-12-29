/**
 * The element ids of a primer's headings, as a shared link relies on them: one id per heading,
 * and an id that was already unique keeps pointing at the heading it named.
 */
import { describe, expect, it } from "vitest";
import { uniquePrimerAnchors } from "./primer-anchors";

describe("uniquePrimerAnchors", () => {
  it.each<[string, readonly string[], readonly string[]]>([
    ["no heading", [], []],
    [
      "distinct ids",
      ["primer-ramp", "primer-draw"],
      ["primer-ramp", "primer-draw"],
    ],
    [
      "repeats, numbered from the second one",
      ["primer-ramp", "primer-draw", "primer-ramp", "primer-ramp"],
      ["primer-ramp", "primer-draw", "primer-ramp-2", "primer-ramp-3"],
    ],
    [
      "headings with no letter to name them, by their position among those",
      ["primer-section", "primer-section"],
      ["primer-section", "primer-section-2"],
    ],
    [
      "a repeat, past the number a later heading was written with",
      ["primer-ramp", "primer-ramp", "primer-ramp-2"],
      ["primer-ramp", "primer-ramp-3", "primer-ramp-2"],
    ],
    [
      "a repeat of a heading that ends with a number",
      ["primer-ramp-2", "primer-ramp", "primer-ramp-2", "primer-ramp"],
      ["primer-ramp-2", "primer-ramp", "primer-ramp-2-2", "primer-ramp-3"],
    ],
  ])("keeps or numbers %s", (_case, ids, anchors) => {
    expect(uniquePrimerAnchors(ids)).toEqual(anchors);
  });
});
