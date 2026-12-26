/**
 * What `globals.css` does for a field on a touch screen: its text is 16 px or
 * more, whatever utility the field carries, so Safari on an iPhone does not
 * enlarge the page when the field takes the focus (I-117 requirement 6.4).
 *
 * It is one rule on every field, so a component cannot forget it. The phone
 * gate reads the computed sizes in a browser (`e2e/phone/phone-controls.ts`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { shippedSourcesMatching } from "@/test/shipped-sources";

const GLOBALS_CSS = readFileSync(
  join(process.cwd(), "src", "styles", "globals.css"),
  "utf8"
);

/**
 * The first rule of a touch-screen block that starts a line: outside every
 * cascade layer, where it outranks a field's own `text-sm`.
 */
const TOUCH_FIELD_RULE =
  /^@media \(pointer: coarse\) \{\s*([^{}]*?)\s*\{\s*([^{}]*?)\s*\}/m;

describe("globals.css on a touch screen", () => {
  it("writes the text of every kind of field at 16 px or more", () => {
    const [, selector = "", declarations = ""] =
      TOUCH_FIELD_RULE.exec(GLOBALS_CSS) ?? [];

    expect(selector.split(/,\s*/)).toEqual(["input", "select", "textarea"]);
    // `1rem` alone would follow a smaller browser font below 16 px.
    expect(declarations).toBe("font-size: max(16px, 1rem);");
  });

  // The other way to stop the zoom takes it from the people who need it
  // (WCAG 2.2 SC 1.4.4, https://www.w3.org/TR/WCAG22/#resize-text, read 2026-12-26).
  it("never forbids a visitor to zoom", () => {
    expect(shippedSourcesMatching(/maximum-?scale|user-?scalable/i)).toEqual(
      []
    );
  });
});
