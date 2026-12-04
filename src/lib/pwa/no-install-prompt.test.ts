/**
 * The app never prompts a player to install it (I-40 requirement 2.5).
 *
 * Chrome and Edge fire `beforeinstallprompt` on an installable page; a
 * listener can keep the event and show its own install banner later. The
 * spec rules that out: no automatic banner, no prompt, no hint that returns
 * after it is dismissed. Next.js's PWA guide also advises against the event
 * (spec source [22]). Installing stays the player's own move, from the
 * browser's menu, as the install help page explains.
 *
 * The guard reads raw text, like the offline worker's registration guard
 * (`src/lib/offline/offline-worker.test.ts`): a comment or a string that
 * names the event also fails it, the safe direction. Shipped code that has
 * to talk about the event calls it "the browser's install prompt".
 */
import { describe, expect, it } from "vitest";
import { shippedSourcesMatching } from "@/test/shipped-sources";

/**
 * The event's name in any form a listener uses: `addEventListener` with the
 * name, an `onbeforeinstallprompt` handler, or the `BeforeInstallPromptEvent`
 * type of a typed listener. Case-insensitive, so all three match.
 */
const INSTALL_PROMPT_EVENT = /beforeinstallprompt/i;

describe("the browser's install prompt", () => {
  it("is named by no shipped code in src/, so nothing listens for it and shows a prompt", () => {
    expect(shippedSourcesMatching(INSTALL_PROMPT_EVENT)).toEqual([]);
  });
});

describe("the install prompt check, run against code held here as text", () => {
  it.each([
    [
      "a listener added by name",
      'window.addEventListener("beforeinstallprompt", (event) => event.preventDefault());',
    ],
    ["an on-handler", "window.onbeforeinstallprompt = (event) => keep(event);"],
    [
      "a typed listener",
      "function keep(event: BeforeInstallPromptEvent) { saved = event; }",
    ],
  ])("sees %s", (_form, code) => {
    expect(INSTALL_PROMPT_EVENT.test(code)).toBe(true);
  });

  it("does not take reading the installed display mode for a prompt", () => {
    expect(
      INSTALL_PROMPT_EVENT.test(
        'window.matchMedia("(display-mode: standalone)").matches;'
      )
    ).toBe(false);
  });
});
