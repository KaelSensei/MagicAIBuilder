/**
 * Whether the page runs in an installed app window (I-40 slice 3).
 *
 * The install help page tells a player who opens it from the installed app
 * that it is installed already, rather than walking them through steps they
 * have done. This module only reads the display mode: it never asks the
 * browser to install, so no prompt can come of it (requirement 2.5).
 *
 * The manifest opens the app with `display: standalone`
 * (`src/lib/pwa/web-app-manifest.ts`), and the window it opens matches the
 * `display-mode: standalone` media query: "The application will look and feel
 * like a standalone application", Baseline since January 2020. MDN,
 * "display-mode CSS media feature", modified 2026-04-20, read 2026-12-04:
 * https://developer.mozilla.org/en-US/docs/Web/CSS/@media/display-mode
 *
 * The three functions fit React's `useSyncExternalStore`.
 *
 * @module lib/pwa/installed-display
 */

/** The media query an installed app window matches. */
export const INSTALLED_DISPLAY_QUERY = "(display-mode: standalone)";

/**
 * The browser's live answer to {@link INSTALLED_DISPLAY_QUERY}, or `null`
 * where `matchMedia` does not exist (jsdom, very old browsers), which then
 * read as a browser tab.
 */
function installedDisplayQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function"
    ? window.matchMedia(INSTALLED_DISPLAY_QUERY)
    : null;
}

/**
 * Calls `onChange` whenever the page moves into or out of an installed app
 * window.
 *
 * @param onChange - called with no argument; read the new state with
 *   {@link isInstalledDisplay}
 * @returns a function that stops listening
 */
export function subscribeToInstalledDisplay(onChange: () => void): () => void {
  const query = installedDisplayQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/**
 * Whether the page runs in an installed app window now.
 *
 * @returns true in the installed app's own window, false in a browser tab or
 *   where the browser cannot answer a media query
 */
export function isInstalledDisplay(): boolean {
  return installedDisplayQuery()?.matches ?? false;
}

/**
 * The display mode the server renders for. The page is static, so its HTML
 * is the browser-tab version; the browser corrects it after hydration.
 *
 * @returns always false
 */
export function isInstalledDisplayOnServer(): boolean {
  return false;
}
