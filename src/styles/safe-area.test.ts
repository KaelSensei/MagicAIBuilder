/**
 * The safe-area utilities of `globals.css` (I-40 requirement 2.1).
 *
 * The root viewport sets `viewport-fit=cover`, so an installed app draws under
 * the notch, the status bar and the home indicator. A bar at an edge of the
 * screen keeps its content clear with a `safe-*` utility: its own spacing, as
 * the matching Tailwind utility would give it, plus the inset of that edge.
 * The inset is 0 in a browser tab and on a screen with no notch, so nothing
 * moves there.
 *
 * Sociable: Tailwind compiles the real stylesheet, as the PostCSS plugin does
 * in `next build`, and the test reads the CSS it writes for each class.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";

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
 * The declarations of the rule whose selector is exactly `selector`, as
 * `property: value` lines without their semicolons.
 */
function declarationsOf(css: string, selector: string): readonly string[] {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return [];
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return body
    .split(";")
    .map((line) => line.trim())
    .filter((line) => line !== "");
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
