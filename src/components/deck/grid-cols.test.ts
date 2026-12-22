import { describe, expect, it } from "vitest";
import { gridColsClass } from "./grid-cols";

/** The column classes alone, in the order they are written. */
function columns(cols: number): readonly string[] {
  return gridColsClass(cols)
    .split(" ")
    .filter((name) => name.includes("grid-cols-"));
}

describe("gridColsClass", () => {
  it("keeps two and three cards a row on every screen", () => {
    expect(columns(2)).toEqual(["grid-cols-2"]);
    expect(columns(3)).toEqual(["grid-cols-3"]);
  });

  it("shows a dense choice whole from lg only: three a row on a phone, four on a tablet", () => {
    expect(columns(4)).toEqual(["grid-cols-3", "sm:grid-cols-4"]);
    expect(columns(6)).toEqual([
      "grid-cols-3",
      "sm:grid-cols-4",
      "lg:grid-cols-6",
    ]);
    expect(columns(8)).toEqual([
      "grid-cols-3",
      "sm:grid-cols-4",
      "lg:grid-cols-8",
    ]);
  });

  it("falls back to four a row for a count it does not offer", () => {
    expect(columns(5)).toEqual(["grid-cols-3", "sm:grid-cols-4"]);
  });
});
