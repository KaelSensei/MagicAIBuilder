/**
 * Turns a page's screen into a touch one, for a test that measures a control.
 *
 * A narrow window is not a touch screen: the 44 px height of a control (`TOUCH_MIN_HEIGHT`) follows
 * the pointer, not the width. Chromium only, as it speaks to the browser's developer tools.
 *
 * @module e2e/touch-screen
 */
import type { Page } from "@playwright/test";

/** @param enabled - false gives the page its mouse back */
export async function setTouchScreen(
  page: Page,
  enabled: boolean
): Promise<void> {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Emulation.setTouchEmulationEnabled", { enabled });
}
