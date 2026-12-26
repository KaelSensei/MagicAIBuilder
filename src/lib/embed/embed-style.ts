/**
 * The style sheet of a deck's embed (I-36 requirements 2.3 and 2.4), written
 * into the page: a frame that loads nothing else needs no second request.
 *
 * Community context, pure. The colours are the site's own tokens. They are
 * repeated here because the embed does not load `globals.css`, which is many
 * times its size; `embed-style.test.ts` fails when the two differ.
 *
 * @module embed/embed-style
 */

/** The site's tokens the embed uses, by theme, as `src/styles/globals.css` sets them. */
export const EMBED_TOKENS = {
  dark: {
    "--background": "#0e0f10",
    "--line": "#2a2c30",
    "--text-primary": "#eceded",
    "--text-secondary": "#a1a4aa",
    "--focus-ring": "#7aa2ff",
  },
  light: {
    "--background": "#f7f7f5",
    "--line": "#e2e2de",
    "--text-primary": "#17181a",
    "--text-secondary": "#56585e",
    "--focus-ring": "#1f4fd1",
  },
} as const;

/** The declarations that paint one theme. */
function declarations(theme: keyof typeof EMBED_TOKENS): string {
  const tokens = Object.entries(EMBED_TOKENS[theme]).map(
    ([token, value]) => `${token}:${value}`
  );
  return [`color-scheme:${theme}`, ...tokens].join(";");
}

/**
 * The whole sheet. Dark is the site's default; `data-theme` on the root element
 * fixes a theme, and without it the reader's own setting decides.
 *
 * It holds no character HTML escapes (no quote, no `>`): the page writes it
 * through the same escaping as everything else, and a browser reads no entity
 * inside `<style>`.
 */
export const EMBED_STYLE = [
  `:root{${declarations("dark")}}`,
  `@media (prefers-color-scheme:light){:root:not([data-theme]){${declarations("light")}}}`,
  `:root[data-theme=light]{${declarations("light")}}`,
  "*{box-sizing:border-box;margin:0}",
  "body{background:var(--background);color:var(--text-primary);font:.875rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere}",
  "header,main{padding:1rem 1rem 0}",
  "h1{font-size:1.25rem;line-height:1.25;font-weight:600}",
  "header p,.count,.copies,.hint{color:var(--text-secondary)}",
  "header p{margin-top:.25rem}",
  // As many columns as fit: one in a narrow article, and never a sideways scroll.
  ".groups{columns:13rem;column-gap:2rem}",
  "section{break-inside:avoid;padding-bottom:1.25rem}",
  "h2{display:flex;justify-content:space-between;gap:.5rem;border-bottom:1px solid var(--line);padding-bottom:.25rem;font-size:.8125rem;font-weight:500}",
  ".count,.copies{font-weight:400;font-variant-numeric:tabular-nums}",
  "ul{list-style:none;padding:.375rem 0 0}",
  "li{display:flex;gap:.5rem}",
  ".copies{min-width:1.25rem;text-align:right}",
  // Always in view, however long the list: the way back to the deck's page.
  "footer{position:sticky;bottom:0;background:var(--background);border-top:1px solid var(--line);padding:.5rem 1rem}",
  "main+footer{margin-top:1rem}",
  "a{display:inline-block;padding:.25rem 0;color:inherit;font-weight:500;text-underline-offset:.2em}",
  "a:focus-visible{outline:2px solid var(--focus-ring);outline-offset:2px}",
  ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
].join("");
