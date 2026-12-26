import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contrastRatio, relativeLuminance } from "@/lib/a11y/palette";

/**
 * Colour contrast on the application tokens, for both themes.
 *
 * The chrome has no hue ("Ledger", docs/design/design-system.md): `--accent`,
 * the primary fill, is near-white on dark and near-black on light. Its label is
 * therefore `--on-accent`, which turns with it, and never white. The pair is
 * checked at rest and on `--accent-hover`, and Lighthouse cannot help there: an
 * audit measures the page as rendered, never a hover state. Emphasised copy has
 * its own `--accent-text`, so that the fill can change without it.
 *
 * Colour is left to what means something: the `--tone-*` tokens carry status,
 * so each has to read as text on every surface, and on its own `-fill`, the
 * tint behind a notice. A fill is translucent, so it is measured as painted over
 * each surface (I-49 requirement 3.1).
 *
 * Every text token is checked against every surface it can land on, and the
 * binding constraint is the surface closest to it in luminance — the dark
 * theme's lightest and the light theme's darkest. Aiming at the obvious
 * extreme instead (pure white, pure black) passes and is wrong.
 *
 * `--border` draws the boundary of inputs, buttons, cards and panels, so it is
 * held to WCAG 2.1 SC 1.4.11 (non-text contrast, 3:1) on the same four
 * surfaces. The I-13 audit measured #443a5e at 1.51:1 on the dark surface and
 * #e4dcf2 at 1.33:1 on white (docs/product/specs/i13-visual-direction.md).
 * `--line` separates panels and rows and is decoration, below 3:1 on purpose:
 * nothing may depend on seeing it, and it is held only to stay fainter than
 * `--border`.
 *
 * `--accent` is also the fill of a chosen toggle's mark (`ui/SelectedMark`), a
 * state indicator, so it is held to 3:1 on the four surfaces as well (I-49
 * requirement 3.5). Its check is `--on-accent`, measured above.
 *
 * `--focus-ring` draws the keyboard focus outline of every control, so it is
 * held to the same 3:1 on the same four surfaces (WCAG 2.2 SC 1.4.11 and
 * 2.4.7). Focus used to be drawn in `--accent`, which measured 2.76:1 on the
 * dark `--surface` and 2.32:1 on `--surface-hover` (design audit S1,
 * 2026-11-25).
 */

const GLOBALS_CSS = join(process.cwd(), "src", "styles", "globals.css");

const MIN_RATIO = 4.5;
/** WCAG 2.1 SC 1.4.11: https://www.w3.org/TR/WCAG21/#non-text-contrast (read 2026-11-20). */
const MIN_BOUNDARY_RATIO = 3;
/** The largest gap between two sRGB channels of a neutral grey; a pure grey has 0. */
const MAX_NEUTRAL_SPREAD = 12;

/** Surfaces text is painted on, in both themes. */
const SURFACE_TOKENS = [
  "--background",
  "--surface",
  "--surface-elevated",
  "--surface-hover",
] as const;

/**
 * Every text token on every surface. `--text-primary` joined `--text-secondary`
 * with I-13 (design audit S5): the shared deck page's header without
 * commander art writes its title and commanders in it on `--surface`.
 */
const TEXT_ON_SURFACES = (
  ["--text-primary", "--text-secondary"] as const
).flatMap((textToken) =>
  SURFACE_TOKENS.map((surfaceToken) => [textToken, surfaceToken] as const)
);

const css = readFileSync(GLOBALS_CSS, "utf8");

/** The `#rrggbb` tokens declared inside one selector block. */
function readBlock(selector: string): ReadonlyMap<string, string> {
  const escaped = selector.replaceAll(/[[\]"^$.*+?()\\|{}]/g, String.raw`\$&`);
  const block = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  expect(block, `${selector} block not found in globals.css`).not.toBeNull();

  const tokens = new Map<string, string>();
  for (const match of (block?.[1] ?? "").matchAll(
    /(--[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g
  )) {
    const name = match[1];
    const value = match[2];
    if (name !== undefined && value !== undefined) tokens.set(name, value.toLowerCase());
  }

  return tokens;
}

/** How far a `#rrggbb` colour is from grey: its strongest channel less its weakest. */
function channelSpread(colour: string): number {
  const channels = [1, 3, 5].map((start) =>
    Number.parseInt(colour.slice(start, start + 2), 16)
  );
  return Math.max(...channels) - Math.min(...channels);
}

/** The tokens of the chrome: everything that is neither status, mana nor focus. */
const CHROME_TOKENS = [
  ...SURFACE_TOKENS,
  "--border",
  "--line",
  "--text-primary",
  "--text-secondary",
  "--accent",
  "--accent-hover",
  "--on-accent",
  "--accent-text",
  "--accent-soft",
] as const;

/** The status colours; a bracket borrows one of them. */
const TONES = [
  "--tone-success",
  "--tone-info",
  "--tone-warning",
  "--tone-danger",
  "--tone-special",
] as const;

const STATUS_ON_SURFACES = TONES.flatMap((toneToken) =>
  SURFACE_TOKENS.map((surfaceToken) => [toneToken, surfaceToken] as const)
);

/**
 * The builder's bracket badge writes the number of the bracket it shows, and the
 * target's when they differ, on the tint of the bracket shown (I-49 requirement
 * 3.4). It lies on the `--background` of the stats panel.
 */
const BRACKET_NUMBERS_ON_BADGES = TONES.flatMap((numberToken) =>
  TONES.map((badgeToken) => [numberToken, badgeToken] as const)
);

/** The status colours that have a fill and an outline for a notice. */
const TONES_WITH_FILL = [
  "--tone-success",
  "--tone-info",
  "--tone-warning",
  "--tone-danger",
] as const;

/**
 * What a notice writes on its fill: the tone itself, the two text colours, and
 * another tone, as `BanlistAlert` lists warnings inside an error.
 */
const TEXT_ON_FILLS = TONES_WITH_FILL.flatMap((toneToken) =>
  SURFACE_TOKENS.flatMap((surfaceToken) =>
    ([...TONES_WITH_FILL, "--text-primary", "--text-secondary"] as const).map(
      (textToken) => [textToken, toneToken, surfaceToken] as const
    )
  )
);

/** The share of its tone in the bracket badge's tint: the `/10` of `BRACKET_BG`. */
const BRACKET_BADGE_SHARE = 0.1;

/** The share of its tone in a `-fill` token, from 0 to 1. */
function fillShare(toneToken: string): number {
  const declaration = new RegExp(
    String.raw`${toneToken}-fill:\s*color-mix\(\s*in srgb,\s*var\(${toneToken}\) (\d+)%,\s*transparent\s*\);`
  ).exec(css);
  expect(declaration, `${toneToken}-fill is not a tint of its tone`).not.toBeNull();
  return Number(declaration?.[1]) / 100;
}

/** The `#rrggbb` a browser paints for `colour` at `share` opacity over `surface`. */
function paintedOver(colour: string, surface: string, share: number): string {
  const channels = [1, 3, 5].map((start) => {
    const over = Number.parseInt(colour.slice(start, start + 2), 16);
    const under = Number.parseInt(surface.slice(start, start + 2), 16);
    return Math.round(over * share + under * (1 - share))
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

const THEMES = [
  { name: "dark", selector: ":root" },
  { name: "light", selector: '[data-theme="light"]' },
] as const;

describe.each(THEMES)("$name theme tokens", ({ selector }) => {
  const tokens = readBlock(selector);

  const colour = (name: string): string => {
    const value = tokens.get(name);
    expect(value, `${name} is not declared in the ${selector} block`).toBeDefined();
    return value ?? "";
  };

  it.each(["--accent", "--accent-hover"])(
    "keeps a filled button's label readable on %s",
    (token) => {
      const label = colour("--on-accent");
      const background = colour(token);
      const ratio = contrastRatio(label, background);

      expect(
        ratio,
        `--on-accent (${label}) on ${token} (${background}) is ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(MIN_RATIO);
    }
  );

  it.each(SURFACE_TOKENS)("keeps --accent-text readable on %s", (surfaceToken) => {
    const foreground = colour("--accent-text");
    const background = colour(surfaceToken);
    const ratio = contrastRatio(foreground, background);

    expect(
      ratio,
      `--accent-text (${foreground}) on ${surfaceToken} (${background}) is ${ratio.toFixed(2)}:1`
    ).toBeGreaterThanOrEqual(MIN_RATIO);
  });

  it.each(CHROME_TOKENS)("gives the chrome no hue of its own: %s", (token) => {
    expect(channelSpread(colour(token))).toBeLessThanOrEqual(
      MAX_NEUTRAL_SPREAD
    );
  });

  it.each(STATUS_ON_SURFACES)(
    "keeps the status colour %s readable on %s",
    (toneToken, surfaceToken) => {
      const foreground = colour(toneToken);
      const background = colour(surfaceToken);
      const ratio = contrastRatio(foreground, background);

      expect(
        ratio,
        `${toneToken} (${foreground}) on ${surfaceToken} (${background}) is ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(MIN_RATIO);
    }
  );

  it.each(TEXT_ON_FILLS)(
    "keeps %s readable on the fill of %s over %s",
    (textToken, toneToken, surfaceToken) => {
      const fill = paintedOver(
        colour(toneToken),
        colour(surfaceToken),
        fillShare(toneToken)
      );
      const ratio = contrastRatio(colour(textToken), fill);

      expect(
        ratio,
        `${textToken} on ${toneToken}-fill over ${surfaceToken} (${fill}) is ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(MIN_RATIO);
    }
  );

  it.each(BRACKET_NUMBERS_ON_BADGES)(
    "keeps a bracket number in %s readable on a badge tinted with %s",
    (numberToken, badgeToken) => {
      const number = colour(numberToken);
      const badge = paintedOver(
        colour(badgeToken),
        colour("--background"),
        BRACKET_BADGE_SHARE
      );
      const ratio = contrastRatio(number, badge);

      expect(
        ratio,
        `${numberToken} (${number}) on a ${badgeToken} badge (${badge}) is ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(MIN_RATIO);
    }
  );

  it.each(SURFACE_TOKENS)(
    "draws the mark of a chosen toggle at 3:1 against %s",
    (surfaceToken) => {
      const mark = colour("--accent");
      const background = colour(surfaceToken);
      const ratio = contrastRatio(mark, background);

      expect(
        ratio,
        `--accent (${mark}) on ${surfaceToken} (${background}) is ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(MIN_BOUNDARY_RATIO);
    }
  );

  it.each(SURFACE_TOKENS)(
    "keeps the separator fainter than a control's outline on %s",
    (surfaceToken) => {
      const background = colour(surfaceToken);

      expect(contrastRatio(colour("--line"), background)).toBeLessThan(
        contrastRatio(colour("--border"), background)
      );
    }
  );

  it.each(TEXT_ON_SURFACES)(
    "keeps %s readable on %s",
    (textToken, surfaceToken) => {
      const foreground = colour(textToken);
      const background = colour(surfaceToken);
      const ratio = contrastRatio(foreground, background);

      expect(
        ratio,
        `${textToken} (${foreground}) on ${surfaceToken} (${background}) is ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(MIN_RATIO);
    }
  );

  it.each(SURFACE_TOKENS)("draws component borders at 3:1 against %s", (surfaceToken) => {
    const border = colour("--border");
    const background = colour(surfaceToken);
    const ratio = contrastRatio(border, background);

    expect(
      ratio,
      `--border (${border}) on ${surfaceToken} (${background}) is ${ratio.toFixed(2)}:1`
    ).toBeGreaterThanOrEqual(MIN_BOUNDARY_RATIO);
  });

  it.each(SURFACE_TOKENS)("draws the focus ring at 3:1 against %s", (surfaceToken) => {
    const ring = colour("--focus-ring");
    const background = colour(surfaceToken);
    const ratio = contrastRatio(ring, background);

    expect(
      ratio,
      `--focus-ring (${ring}) on ${surfaceToken} (${background}) is ${ratio.toFixed(2)}:1`
    ).toBeGreaterThanOrEqual(MIN_BOUNDARY_RATIO);
  });

  it("lifts cards above the canvas", () => {
    const background = relativeLuminance(colour("--background"));
    const surface = relativeLuminance(colour("--surface"));

    expect(surface).toBeGreaterThan(background);
  });

  /*
   * The header marks the current page with a 2 px `--accent-text` underline
   * (design audit S9, `src/components/layout/primary-nav.ts`), on the plain
   * `--background` of the bar. The mark is non-text, so 3:1 (WCAG 2.2 SC
   * 1.4.11).
   */
  it("draws the header's current-page marker at 3:1 on the bar", () => {
    const marker = colour("--accent-text");
    const bar = colour("--background");
    const ratio = contrastRatio(marker, bar);

    expect(
      ratio,
      `--accent-text (${marker}) on the header bar (${bar}) is ${ratio.toFixed(2)}:1`
    ).toBeGreaterThanOrEqual(MIN_BOUNDARY_RATIO);
  });
});
