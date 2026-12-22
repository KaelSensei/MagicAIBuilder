/**
 * What `globals.css` does for a player whose device asks for less motion
 * (I-24 bundle 6, WCAG 2.3.3): no CSS animation runs, and a transition may
 * fade a colour or an opacity but never move, resize or turn anything.
 *
 * It is one rule on every element, so a component cannot forget it.
 * `e2e/skip-link.spec.ts` reads the computed styles in a browser; the
 * animations framer-motion runs are held by `providers.test.tsx`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const GLOBALS_CSS = readFileSync(
  join(process.cwd(), "src", "styles", "globals.css"),
  "utf8"
);

/** The body of the `prefers-reduced-motion: reduce` block, up to its closing brace. */
const REDUCED_MOTION_BLOCK =
  /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\})\s*\}/;

/** The declarations of the rule on every element and its pseudo-elements. */
const EVERY_ELEMENT_RULE = /\*,\s*::before,\s*::after\s*\{([^}]*)\}/;

/** The properties a CSS transition can move, resize or turn an element with. */
const MOVING_PROPERTIES = [
  "all",
  "transform",
  "translate",
  "scale",
  "rotate",
  "width",
  "height",
  "top",
  "right",
  "bottom",
  "left",
  "margin",
  "padding",
];

/** The value of one declaration of the rule on every element; `""` when it is absent. */
function everyElement(property: string): string {
  const block = REDUCED_MOTION_BLOCK.exec(GLOBALS_CSS)?.[1] ?? "";
  const rule = EVERY_ELEMENT_RULE.exec(block)?.[1] ?? "";
  const declaration = rule
    .split(";")
    .map((line) => line.trim())
    .find((line) => line.startsWith(`${property}:`));
  return declaration?.slice(property.length + 1).trim() ?? "";
}

describe("globals.css under prefers-reduced-motion", () => {
  it("runs no CSS animation, over any class or inline style", () => {
    expect(everyElement("animation")).toBe("none !important");
  });

  it("lets a transition fade, over any class or inline style, but not move", () => {
    const value = everyElement("transition-property");
    const properties = value
      .replace("!important", "")
      .split(",")
      .map((property) => property.trim());

    expect(value).toMatch(/!important$/);
    expect(properties).toEqual(
      expect.arrayContaining(["color", "background-color", "opacity"])
    );
    expect(
      properties.filter((property) => MOVING_PROPERTIES.includes(property))
    ).toEqual([]);
  });
});
