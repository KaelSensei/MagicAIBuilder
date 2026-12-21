/**
 * The phone gate's page list and its checks (I-117 slice 1).
 *
 * The gate blocks for every page in {@link PHONE_PAGES}; a page joins the
 * list, one line, once it passes (I-117 decision "The gate", 2026-12-21).
 * The phone projects of playwright.config.ts run these checks at 360 px in a
 * Pixel-class Chromium and an iPhone-class WebKit.
 *
 * @module e2e/phone/phone-gate
 */
import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "../fixtures";
import { suppressOnboarding } from "../helpers";

/** A page the gate checks. */
export interface PhonePage {
  /** Names the test. */
  readonly name: string;
  readonly path: string;
  /** Whether the page needs the signed-in project's session. */
  readonly signedIn: boolean;
}

/** Every page the gate blocks on. Add a page here once it passes. */
export const PHONE_PAGES: readonly PhonePage[] = [
  { name: "landing", path: "/", signedIn: false },
  { name: "landing in French", path: "/fr", signedIn: false },
  { name: "sign-in", path: "/auth/signin", signedIn: false },
  { name: "My Decks", path: "/decks", signedIn: true },
];

/**
 * The widths screenshots are taken at, beside the project's 360 px. The
 * no-scroll rule holds at each (I-117 requirement 1.1 and 1.3).
 */
const EXTRA_WIDTHS: readonly number[] = [768];

/** The header's 4rem bar, with room for a top safe-area inset. */
const ONE_ROW_HEADER_MAX_HEIGHT = 80;

/** My Decks, Collection and Rules: the menu's primary links (primary-nav). */
const PRIMARY_LINK_COUNT = 3;

/** Opens a page with the onboarding dialog kept out of the way. */
export async function openPhonePage(
  page: Page,
  phonePage: PhonePage
): Promise<void> {
  await suppressOnboarding(page);
  await page.goto(phonePage.path);
  await expect(page.locator("header")).toBeVisible();
}

/**
 * Asserts the page does not scroll sideways (I-117 requirement 1.3):
 * `document.documentElement.scrollWidth <= window.innerWidth`.
 */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    widths.scrollWidth,
    `the page is ${widths.scrollWidth} px wide in a ${widths.innerWidth} px window`
  ).toBeLessThanOrEqual(widths.innerWidth);
}

/** Asserts the header stays one row high (I-117 requirement 2.3). */
export async function expectOneRowHeader(page: Page): Promise<void> {
  const box = await page.locator("header").boundingBox();
  expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(
    ONE_ROW_HEADER_MAX_HEIGHT
  );
}

/**
 * Opens the header's menu and checks each primary link is visible and inside
 * the window, then that Escape closes the menu and gives focus back to its
 * toggle (I-117 requirements 2.1 and 2.2).
 */
export async function expectMenuReachesEveryLink(page: Page): Promise<void> {
  // Located by structure, not by name, so a page in any locale can join.
  const toggle = page.locator("header button[aria-controls]");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");

  const menu = page.locator(`#${await toggle.getAttribute("aria-controls")}`);
  const links = menu.getByRole("link");
  await expect(links.first()).toBeVisible();
  // The account menu may add its own links after the primary ones.
  expect(await links.count()).toBeGreaterThanOrEqual(PRIMARY_LINK_COUNT);
  const window = page.viewportSize();
  for (const link of await links.all()) {
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
      window?.width ?? 0
    );
  }

  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
}

/**
 * Saves a full-page screenshot at the project's width and at each extra
 * width, checking at each that the page does not scroll sideways.
 */
export async function captureWidths(
  page: Page,
  testInfo: TestInfo,
  phonePage: PhonePage
): Promise<void> {
  const height = page.viewportSize()?.height ?? 780;
  const project = testInfo.project.name;
  const slug = phonePage.name.replaceAll(" ", "-");
  await page.screenshot({
    path: testInfo.outputPath(`${project}-${slug}-360.png`),
    fullPage: true,
  });
  for (const width of EXTRA_WIDTHS) {
    await page.setViewportSize({ width, height });
    await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`${project}-${slug}-${width}.png`),
      fullPage: true,
    });
  }
}

/**
 * Declares the gate's test for every listed page of one session kind, tagged
 * `@phone` so only the phone projects run it.
 */
export function definePhoneGateTests({
  signedIn,
}: {
  readonly signedIn: boolean;
}): void {
  for (const phonePage of PHONE_PAGES.filter(
    (listed) => listed.signedIn === signedIn
  )) {
    test(
      `${phonePage.name} fits a phone`,
      { tag: "@phone" },
      async ({ page }, testInfo) => {
        await openPhonePage(page, phonePage);
        await expectNoHorizontalScroll(page);
        await expectOneRowHeader(page);
        await expectMenuReachesEveryLink(page);
        await captureWidths(page, testInfo, phonePage);
      }
    );
  }
}
