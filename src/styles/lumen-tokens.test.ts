import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const GLOBALS_CSS = readFileSync(join(process.cwd(), "src", "styles", "globals.css"), "utf8");

/** Each theme's value of a token, in file order: dark, then light when it has its own. */
function valuesOf(token: string): readonly string[] {
  return [...GLOBALS_CSS.matchAll(new RegExp(`^\\s*${token}:\\s*(.+);$`, "gm"))].map(
    ([, value]) => value ?? ""
  );
}

describe("shape tokens", () => {
  it("publishes small radii for panels and controls, and keeps the pill for what is round by nature", () => {
    expect(GLOBALS_CSS).toContain("--lumen-radius-lg: 0.5rem");
    expect(GLOBALS_CSS).toContain("--lumen-radius-xl: 0.625rem");
    expect(GLOBALS_CSS).toContain("--radius-control: 0.5rem");
    expect(GLOBALS_CSS).toContain("--lumen-radius-pill: 999px");
  });

  // A percentage radius reads the width, then the height: 3 mm on a card of 63 by 88 mm.
  it("rounds a card in proportion to its own width and height, so the corner stays a circle's arc", () => {
    const [horizontal = NaN, vertical = NaN] = (valuesOf("--radius-card")[0] ?? "")
      .split("/")
      .map(Number.parseFloat);

    expect(horizontal * 63).toBeCloseTo(vertical * 88, 0);
  });

  it("publishes a shadow for what floats, on both the dark and the light canvas", () => {
    expect(valuesOf("--lumen-shadow-md")).toHaveLength(2);
    expect(valuesOf("--lumen-shadow-lg")).toHaveLength(2);
  });

  // Panels and buttons lie flat: a hairline separates them, not a shadow.
  it("gives a panel no shadow in either theme", () => {
    const resting = valuesOf("--lumen-shadow-sm");

    expect(resting).toHaveLength(2);
    expect(resting.every((shadow) => shadow.endsWith("transparent"))).toBe(true);
  });
});
