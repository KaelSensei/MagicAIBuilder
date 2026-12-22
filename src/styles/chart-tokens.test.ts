/**
 * The chart colours, checked for every player (I-49 requirements 1.2, 3.3 and
 * 4.2): the six mana colours of the colour chart stay apart with normal vision
 * and under each simulated colour-vision deficiency, and every mark stands out
 * from the page, by its own colour or by its outline.
 *
 * The colours are read from `globals.css`, so none is repeated here. The marks
 * are drawn on a panel (`--surface`, the builder) and on the bare page
 * (`--background`, the shared deck).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  PALETTE_THRESHOLDS,
  validatePalette,
} from "@/lib/a11y/palette";

const GLOBALS_CSS = readFileSync(
  join(process.cwd(), "src", "styles", "globals.css"),
  "utf8"
);

/** The surfaces a chart is drawn on. */
const CHART_SURFACES = ["--surface", "--background"] as const;

const MANA_MARKS = [
  "--chart-mana-w",
  "--chart-mana-u",
  "--chart-mana-b",
  "--chart-mana-r",
  "--chart-mana-g",
  "--chart-mana-c",
] as const;

/** Each theme's block, and the one mark that melts into it and leans on its outline. */
const THEMES = [
  { theme: "dark", block: /:root \{([^}]*)\}/, outlined: "--chart-mana-b" },
  {
    theme: "light",
    block: /\[data-theme="light"\] \{([^}]*)\}/,
    outlined: "--chart-mana-w",
  },
] as const;

/** Reads a token of one theme's block, through an alias such as `var(--border)`. */
function tokenReader(block: RegExp): (token: string) => string {
  const own = block.exec(GLOBALS_CSS)?.[1] ?? "";
  const base = THEMES[0].block.exec(GLOBALS_CSS)?.[1] ?? "";
  const read = (token: string): string => {
    const declaration = new RegExp(`${token}: ([^;]+);`);
    const value =
      declaration.exec(own)?.[1] ?? declaration.exec(base)?.[1] ?? "";
    const alias = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
    return alias === undefined ? value : read(alias);
  };
  return read;
}

describe.each(THEMES)("chart tokens, $theme theme", ({ block, outlined }) => {
  const read = tokenReader(block);

  it.each(CHART_SURFACES)(
    "keeps every pair of mana colours apart in every vision, each mark at 3:1 or outlined, on %s",
    (surface) => {
      const failures = validatePalette(MANA_MARKS.map(read), read(surface));

      expect(failures).toEqual([
        expect.objectContaining({
          kind: "low-contrast",
          colour: read(outlined),
        }),
      ]);
    }
  );

  it.each(CHART_SURFACES)(
    "draws the outline and the neutral marks at 3:1 on %s",
    (surface) => {
      for (const token of ["--chart-outline", "--chart-neutral"]) {
        expect(
          contrastRatio(read(token), read(surface)),
          token
        ).toBeGreaterThanOrEqual(PALETTE_THRESHOLDS.markContrast);
      }
    }
  );

  it("has a grid line that shows on the panel", () => {
    expect(
      contrastRatio(read("--chart-grid"), read("--surface"))
    ).toBeGreaterThan(1.2);
  });
});
