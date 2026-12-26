// @vitest-environment node
/**
 * The embed paints with the site's own tokens, though it does not load the
 * site's style sheet: a colour changed in one place must change in the other.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { escapeHtml } from "@/lib/text/escape-html";
import { EMBED_STYLE, EMBED_TOKENS } from "./embed-style";

const GLOBALS_CSS = readFileSync(
  join(process.cwd(), "src", "styles", "globals.css"),
  "utf8"
);

/** A token's value in each theme, in the order the site's sheet sets them: dark, then light. */
function siteValuesOf(token: string): readonly (string | undefined)[] {
  return [
    ...GLOBALS_CSS.matchAll(new RegExp(`^\\s*${token}:\\s*(.+);$`, "gm")),
  ].map(([, value]) => value);
}

describe("the embed's style sheet", () => {
  it.each([
    "--background",
    "--line",
    "--text-primary",
    "--text-secondary",
    "--focus-ring",
  ] as const)("paints %s as the site does in both themes", (token) => {
    expect([EMBED_TOKENS.dark[token], EMBED_TOKENS.light[token]]).toEqual(
      siteValuesOf(token)
    );
  });

  it("names no colour outside the tokens", () => {
    const tokenValues = Object.values(EMBED_TOKENS).flatMap((theme) =>
      Object.values(theme)
    );
    const used = EMBED_STYLE.match(/#[0-9a-f]{3,8}\b/gi) ?? [];

    expect(new Set(used)).toEqual(new Set(tokenValues));
  });

  it("is dark by default, light on request, and the reader's own choice otherwise", () => {
    expect(EMBED_STYLE).toContain(":root{color-scheme:dark;");
    expect(EMBED_STYLE).toContain(
      "@media (prefers-color-scheme:light){:root:not([data-theme]){color-scheme:light;"
    );
    expect(EMBED_STYLE).toContain(
      ":root[data-theme=light]{color-scheme:light;"
    );
  });

  // The page writes it through the escaping, which a browser does not undo in `<style>`.
  it("holds no character that HTML escaping would change", () => {
    expect(escapeHtml(EMBED_STYLE)).toBe(EMBED_STYLE);
  });
});
