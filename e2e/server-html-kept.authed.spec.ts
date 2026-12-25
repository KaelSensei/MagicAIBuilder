/**
 * A page keeps the HTML the server sent, whatever arrives before it is on
 * screen (I-71 slice 7).
 *
 * A route with a loading screen shows its content up to 300 ms after receiving
 * it. When the session, the sign-in bootstrap or the animation library changed
 * the page in that moment, React threw the content away and built it again. On
 * a fast machine they rarely meet, so the test stretches the moment: it delays
 * React's reveal, a function its inline script names `$RV`, until all three
 * have answered.
 */
import { expect, test } from "./fixtures";

declare global {
  interface Window {
    /** The top bar as the server sent it, before the page showed it. */
    servedTopBar: Element | null;
  }
}

/** Longer than the session, the bootstrap and the library take together. */
const REVEAL_DELAY_MS = 2_000;

for (const path of ["/stats", "/decks"]) {
  test(`${path} shows the page the server sent, not one built again`, async ({
    page,
  }) => {
    await page.addInitScript((delay) => {
      window.servedTopBar = null;
      new MutationObserver(() => {
        window.servedTopBar ??= document.querySelector(
          'div[hidden][id^="S:"] header'
        );
      }).observe(document, { childList: true, subtree: true });

      const isReveal = (callback: unknown) =>
        typeof callback === "function" && callback.name === "bound $RV";
      const later = window.setTimeout.bind(window);
      const nextFrame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) =>
        isReveal(callback) ? later(callback, delay, 0) : nextFrame(callback);
      window.setTimeout = Object.assign(
        (callback: TimerHandler, ms?: number, ...rest: unknown[]) =>
          later(callback, isReveal(callback) ? delay : ms, ...rest),
        window.setTimeout
      );
    }, REVEAL_DELAY_MS);
    const sessionAnswer = page.waitForResponse("**/api/auth/session*");
    const bootstrapAnswer = page.waitForResponse("**/api/user/init*");

    await page.goto(path, { waitUntil: "commit" });
    await sessionAnswer;
    const topBar = page.getByRole("banner");
    // The delay works: the session is here, and the page is not on screen.
    await expect(topBar).toHaveCount(0);

    await expect(topBar).toBeVisible();
    // The bootstrap is the last change the page start makes.
    await bootstrapAnswer;
    await page.waitForLoadState("networkidle");
    expect(
      await topBar.evaluate((shown) => shown === window.servedTopBar)
    ).toBe(true);
  });
}
