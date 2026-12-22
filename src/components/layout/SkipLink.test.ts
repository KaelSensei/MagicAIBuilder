/**
 * The skip link of the locale layout points at `#main-content` on every page
 * (I-24 bundle 6, WCAG 2.4.1), so every `<main>` under that layout has to
 * carry the id. A `<main>` without it leaves the link dead on its page, and
 * nothing on screen shows it.
 *
 * `layout.test.tsx` holds the link itself, its text and its place;
 * `e2e/skip-link.spec.ts` follows it in a browser.
 */
import { describe, expect, it } from "vitest";
import { shippedSourcesMatching } from "@/test/shipped-sources";

/** A `<main>` element that does not start with the skip link's target. A comment names one in backticks. */
const MAIN_WITHOUT_TARGET = /(?<!`)<main(?=[\s>])(?!\s+id="main-content")/;

/** The 404 of an address outside every locale: it has no layout above it, hence no skip link. */
const OUTSIDE_THE_LOCALE_LAYOUT = "src/app/not-found.tsx";

describe("the target of the skip link", () => {
  it("is on every main element of the app", () => {
    const withoutTarget = shippedSourcesMatching(MAIN_WITHOUT_TARGET).filter(
      (path) => path !== OUTSIDE_THE_LOCALE_LAYOUT
    );

    expect(withoutTarget).toEqual([]);
  });

  it.each(["<main>", '<main className="p-4">', '<main\n  className="p-4"'])(
    "is reported missing from %j",
    (source) => {
      expect(MAIN_WITHOUT_TARGET.test(source)).toBe(true);
    }
  );

  it.each([
    '<main id="main-content" className="p-4">',
    '<main\n  id="main-content"',
    " * Renders inside the page's `<main>`.",
  ])("is not reported missing from %j", (source) => {
    expect(MAIN_WITHOUT_TARGET.test(source)).toBe(false);
  });
});
