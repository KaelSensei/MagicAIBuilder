/**
 * The safe-area utilities of `globals.css` (I-40 requirement 2.1).
 *
 * The root viewport sets `viewport-fit=cover`, so the page draws under the
 * notch, the status bar and the home indicator: in an installed app, and in a
 * Safari tab on a notched iPhone too, where the side insets are about 44 to
 * 59 px in landscape and the bottom inset is non-zero once the toolbar
 * collapses. The insets are 0 on a desktop screen and in the Desktop Chrome
 * E2E projects.
 *
 * The body pads by the side insets, so every page's content keeps clear of
 * them. A bar at the top or bottom edge keeps its content clear with a
 * `safe-*` utility: its own spacing, as the matching Tailwind utility would
 * give it, plus the inset of that edge. Only an element fixed to the viewport
 * adds the side insets itself, because the body's padding does not move it.
 *
 * Sociable: Tailwind compiles the real stylesheet, as the PostCSS plugin does
 * in `next build`, and the test reads the CSS it writes for each class. The
 * guard on the side insets reads the shipped source, as the other source
 * guards do.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";
import { shippedSourcesMatching } from "@/test/shipped-sources";

const STYLES_FOLDER = join(process.cwd(), "src", "styles");
const TAILWIND_FOLDER = join(process.cwd(), "node_modules", "tailwindcss");

/**
 * Reads a stylesheet the CSS imports: `tailwindcss` from the installed
 * package, any other path relative to the file that imports it.
 */
async function loadStylesheet(
  id: string,
  base: string
): Promise<{ path: string; base: string; content: string }> {
  const path =
    id === "tailwindcss" ? join(TAILWIND_FOLDER, "index.css") : join(base, id);
  return { path, base: dirname(path), content: readFileSync(path, "utf8") };
}

/** The CSS Tailwind writes for `globals.css` when the source uses `classes`. */
async function compiledCss(classes: readonly string[]): Promise<string> {
  const globalsCss = readFileSync(join(STYLES_FOLDER, "globals.css"), "utf8");
  const compiler = await compile(globalsCss, {
    base: STYLES_FOLDER,
    loadStylesheet,
  });
  return compiler.build([...classes]);
}

/** A class name as a CSS selector: Tailwind escapes the dot of `1.5`. */
function selectorOf(className: string): string {
  return `.${className.replaceAll(".", String.raw`\.`)}`;
}

/**
 * The declarations of every rule whose selector is exactly `selector`, nested
 * in an at-rule or not, as `property: value` lines without their semicolons.
 * Each piece of the CSS up to a closing brace ends with one rule's body; its
 * selector is the text between the brace before it and its opening brace.
 */
function declarationsOf(css: string, selector: string): readonly string[] {
  return css.split("}").flatMap((piece) => {
    const open = piece.lastIndexOf("{");
    if (open < 0) return [];
    const ruleSelector = piece
      .slice(piece.lastIndexOf("{", open - 1) + 1, open)
      .trim();
    if (ruleSelector !== selector) return [];
    return piece
      .slice(open + 1)
      .split(";")
      .map((line) => line.trim())
      .filter((line) => line !== "");
  });
}

/** A utility that adds a side inset: `safe-px-*`, `safe-left-*` or `safe-right-*`, any variant. */
const SIDE_INSET_UTILITY = /\bsafe-(?:px|left|right)-/;

/** A class string, in double quotes or backticks, as one line of source holds it. */
const CLASS_STRING = /"([^"\n]*)"|`([^`]*)`/g;

/** The `fixed` utility as a whole class, so the element is laid out against the viewport. */
const FIXED_POSITION = /(?:^|\s)fixed(?:\s|$)/;

/**
 * Each class string of the shipped source that adds a side inset to an
 * element that is not fixed, as `path: classes`. The body already pads such an
 * element by the side insets, so the utility would pad it twice.
 */
function sideInsetsOutsideFixedElements(): readonly string[] {
  return shippedSourcesMatching(SIDE_INSET_UTILITY).flatMap((path) =>
    Array.from(
      readFileSync(path, "utf8").matchAll(CLASS_STRING),
      (match) => match[1] ?? match[2] ?? ""
    )
      .filter((classes) => SIDE_INSET_UTILITY.test(classes))
      .filter((classes) => !FIXED_POSITION.test(classes))
      .map((classes) => `${path}: ${classes}`)
  );
}

describe("the safe-area utilities of globals.css", () => {
  it.each([
    {
      className: "safe-pt-0",
      declarations: [
        "padding-top: calc(calc(var(--spacing) * 0) + var(--safe-area-top))",
      ],
    },
    {
      className: "safe-pt-3",
      declarations: [
        "padding-top: calc(calc(var(--spacing) * 3) + var(--safe-area-top))",
      ],
    },
    {
      className: "safe-pb-1.5",
      declarations: [
        "padding-bottom: calc(calc(var(--spacing) * 1.5) + var(--safe-area-bottom))",
      ],
    },
    {
      className: "safe-px-4",
      declarations: [
        "padding-left: calc(calc(var(--spacing) * 4) + var(--safe-area-left))",
        "padding-right: calc(calc(var(--spacing) * 4) + var(--safe-area-right))",
      ],
    },
    {
      className: "safe-h-16",
      declarations: [
        "height: calc(calc(var(--spacing) * 16) + var(--safe-area-top))",
      ],
    },
    {
      className: "safe-bottom-4",
      declarations: [
        "bottom: calc(calc(var(--spacing) * 4) + var(--safe-area-bottom))",
      ],
    },
    {
      className: "safe-left-4",
      declarations: [
        "left: calc(calc(var(--spacing) * 4) + var(--safe-area-left))",
      ],
    },
    {
      className: "safe-right-4",
      declarations: [
        "right: calc(calc(var(--spacing) * 4) + var(--safe-area-right))",
      ],
    },
  ])(
    "$className adds the inset of its edge to the spacing it names",
    async ({ className, declarations }) => {
      const css = await compiledCss([className]);

      expect(declarationsOf(css, selectorOf(className))).toEqual(declarations);
    }
  );

  it("reads each inset from the browser, and 0 where it gives none", async () => {
    const css = await compiledCss([]);

    for (const edge of ["top", "right", "bottom", "left"]) {
      expect(css).toContain(
        `--safe-area-${edge}: env(safe-area-inset-${edge}, 0px)`
      );
    }
  });
});

describe("the side safe-area insets, padded once", () => {
  it("pads the body by the side insets, so every page's content keeps clear of a notch in landscape", async () => {
    const css = await compiledCss([]);

    expect(declarationsOf(css, "body")).toEqual(
      expect.arrayContaining([
        "padding-left: var(--safe-area-left) !important",
        "padding-right: var(--safe-area-right) !important",
      ])
    );
  });

  // While a Radix dialog or modal menu is open, react-remove-scroll-bar
  // injects `body[data-scroll-locked] { padding-left: 0px; padding-right: 0px }`,
  // a more specific selector than `body`. Only `!important` keeps the page
  // clear of the notch until the dialog closes.
  it("keeps the side insets on the body while a dialog locks the scroll", async () => {
    const css = await compiledCss([]);

    for (const declaration of declarationsOf(css, "body")) {
      if (declaration.startsWith("padding-")) {
        expect(declaration).toMatch(/ !important$/);
      }
    }
    expect(declarationsOf(css, "body").length).toBeGreaterThan(0);
  });

  it("adds the side insets only to an element fixed to the viewport, which the body's padding does not move", () => {
    expect(sideInsetsOutsideFixedElements()).toEqual([]);
  });
});
