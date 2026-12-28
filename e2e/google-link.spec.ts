/**
 * Google in Settings → Security, and the sentences around it (I-61 slice 10).
 *
 * Google itself is not reachable from here: the request that would open its page
 * is answered by the test, and the ways back are opened by their address. The
 * round trip runs against a stand-in for Google in
 * `src/app/api/auth/[...nextauth]/google-link.test.ts`.
 *
 * An account of the test's own, in a browser of its own.
 *
 * @module e2e/google-link
 */
import type { Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

/** Where this spec's player signs up from. */
const ADDRESS = "203.0.113.79";
const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

/** Photographs the page on a desktop and a phone, and checks that it fits a narrow phone. */
async function capture(page: Page, testInfo: TestInfo, name: string) {
  for (const viewport of [DESKTOP, PHONE]) {
    await page.setViewportSize(viewport);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${viewport.width}.png`),
      animations: "disabled",
      fullPage: true,
    });
  }
  await page.setViewportSize(NARROW_PHONE);
  await expectNoHorizontalScroll(page);
  await page.setViewportSize(DESKTOP);
}

test("a player asks to link Google, and reads what came of it", async ({
  browser,
}, testInfo) => {
  const player = await newPlayer(browser, {
    name: "Ada",
    email: `google-${Date.now()}@test.local`,
    address: ADDRESS,
  });
  const google = player.getByRole("region", { name: "Google" });
  const link = google.getByRole("button", { name: "Link a Google account" });

  await player.goto("/settings/security");
  await expect(link).toBeVisible();
  await capture(player, testInfo, "not-linked");

  await player.setViewportSize(PHONE);
  await setTouchScreen(player, true);
  const box = await link.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await setTouchScreen(player, false);
  await player.setViewportSize(DESKTOP);

  await player.route("**/api/user/google/link", (route) =>
    route.fulfill({ status: 503, json: { error: "Not here" } })
  );
  await link.click();
  await expect(google.getByRole("alert")).toContainText("could not be opened");
  await expect(link).toBeFocused();

  await player.goto("/settings/security?google=refused");
  await expect(google.getByRole("alert")).toContainText("cannot be linked");
  await expect(google.getByRole("heading")).toBeFocused();
  await expect(player).toHaveURL(/\/settings\/security$/);
  await capture(player, testInfo, "refused");

  // An address cannot make the page say that Google is linked.
  await player.goto("/settings/security?google=linked");
  await expect(link).toBeVisible();
  await expect(google).not.toContainText("now sign in");

  await player.goto("/fr/settings/security?google=cancelled");
  await expect(google.getByRole("alert")).toContainText("Rien n’a changé");
  await capture(player, testInfo, "cancelled-fr");

  await player.context().close();
});

test("the sign-in page says why Google did not open the account", async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto("/auth/signin?error=OtherGoogleAccount");
  await expect(
    page.getByText(/does not open the account you are signed in to/)
  ).toBeVisible();
  await capture(page, testInfo, "other-account");

  await page.goto("/auth/signin?error=OAuthAccountNotLinked");
  await expect(page.getByText(/You can then link Google/)).toBeVisible();

  await context.close();
});
