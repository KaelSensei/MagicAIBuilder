/**
 * Two-step sign-in: a player turns it on, keeps their recovery codes, signs in
 * with a code of their app, and turns it off with a recovery code (I-61 slice 9).
 *
 * The server needs `TWO_STEP_KEY`: `docker-compose.e2e.yml` sets a value made for
 * the tests. An account of the test's own, in a browser of its own.
 *
 * @module e2e/two-step
 */
import { readFile } from "node:fs/promises";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { authenticatorApp } from "./authenticator-app";
import { test, expect } from "./fixtures";
import { newPlayer, signIn } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

/** Where this spec's player signs up from. */
const ADDRESS = "203.0.113.83";
const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

/** Photographs the page at the three widths, and checks that it fits each phone. */
async function capture(page: Page, testInfo: TestInfo, name: string) {
  for (const viewport of [DESKTOP, PHONE, NARROW_PHONE]) {
    await page.setViewportSize(viewport);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${viewport.width}.png`),
      animations: "disabled",
      fullPage: true,
    });
    if (viewport !== DESKTOP) await expectNoHorizontalScroll(page);
  }
  await page.setViewportSize(DESKTOP);
}

/** Photographs the whole panel that adds the app, which scrolls inside the page. */
async function captureSetup(page: Page, testInfo: TestInfo) {
  for (const { width } of [DESKTOP, PHONE, NARROW_PHONE]) {
    await page.setViewportSize({ width, height: 2200 });
    await page.screenshot({
      path: testInfo.outputPath(`add-the-app-whole-${width}.png`),
      animations: "disabled",
    });
    await expectNoHorizontalScroll(page);
  }
  await page.setViewportSize(DESKTOP);
}

/** How far the page itself scrolls, beside the panel that is meant to. */
async function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const { scrollHeight, clientHeight } = document.documentElement;
    return scrollHeight - clientHeight;
  });
}

/** Checks that a finger can hit each control on a phone. */
async function expectTouchTargets(page: Page, controls: readonly Locator[]) {
  await page.setViewportSize(PHONE);
  await setTouchScreen(page, true);
  for (const control of controls) {
    const box = await control.boundingBox();
    expect(box?.height, String(control)).toBeGreaterThanOrEqual(44);
  }
  await setTouchScreen(page, false);
  await page.setViewportSize(DESKTOP);
}

/** Whether the browser holds a session of the site. */
async function hasSessionCookie(page: Page): Promise<boolean> {
  const cookies = await page.context().cookies();
  return cookies.some(({ name }) => name.includes("session-token"));
}

test("a player signs in with a code of their app, and has a way back without it", async ({
  browser,
}, testInfo) => {
  const email = `two-step-${Date.now()}@test.local`;
  const player = await newPlayer(browser, {
    name: "Ada",
    email,
    address: ADDRESS,
  });
  const twoStep = player.getByRole("region", { name: "Two-step sign-in" });
  const button = (name: string) =>
    twoStep.getByRole("button", { name, exact: true });

  // The sign-in is minutes old: no other proof is asked.
  await player.goto("/settings/security");
  await expect(twoStep.getByText("Two-step sign-in is off.")).toBeVisible();
  await button("Turn on two-step sign-in").click();
  await expect(
    twoStep.getByRole("heading", { name: "Add your app" })
  ).toBeFocused();
  await expect(twoStep.getByText(/not even us/)).toBeVisible();
  const key = twoStep.getByText(/^[A-Z2-7]{4}( [A-Z2-7]{4}){7}$/);
  const codeNow = authenticatorApp(await key.innerText());
  await expectTouchTargets(player, [
    button("Copy the key"),
    button("Turn on"),
    button("Cancel"),
  ]);
  expect(await pageOverflow(player)).toBe(0);
  await captureSetup(player, testInfo);

  const firstCode = twoStep.getByLabel("6-digit code from your app");
  await firstCode.fill("000000");
  await firstCode.press("Enter");
  await expect(twoStep.getByRole("alert")).toContainText(
    "This code is not right"
  );
  await firstCode.fill(codeNow());
  await firstCode.press("Enter");

  const codes = twoStep.getByRole("list", { name: "Recovery codes" });
  await expect(codes.getByRole("listitem")).toHaveCount(10);
  await expect(twoStep.getByRole("status")).toContainText(
    "Two-step sign-in is on."
  );
  const [recoveryCode = ""] = await codes.getByRole("listitem").allInnerTexts();
  await capture(player, testInfo, "recovery-codes");
  const [download] = await Promise.all([
    player.waitForEvent("download"),
    button("Download as text").click(),
  ]);
  expect(download.suggestedFilename()).toBe(
    "magicaibuilder-recovery-codes.txt"
  );
  expect(await readFile(await download.path(), "utf8")).toContain(recoveryCode);
  await button("I have saved my codes").click();
  await expect(
    twoStep.getByText("You have 10 recovery codes left.")
  ).toBeVisible();
  await expectTouchTargets(player, [
    button("Make new recovery codes"),
    button("Turn off"),
  ]);
  await capture(player, testInfo, "on");

  // The right password opens nothing by itself.
  await player.context().clearCookies();
  await signIn(player, email);
  await player.waitForURL(/\/auth\/two-step/);
  expect(await hasSessionCookie(player)).toBe(false);
  const code = player.getByLabel("Code from your app", { exact: true });
  await expect(code).toHaveAttribute("autocomplete", "one-time-code");
  await expectTouchTargets(player, [
    code,
    player.getByRole("button", { name: "Sign in", exact: true }),
    player.getByRole("button", { name: "Use a recovery code instead" }),
    player.getByRole("link", { name: "Sign in another way" }),
  ]);
  await capture(player, testInfo, "second-step");

  await code.fill("000000");
  await code.press("Enter");
  await expect(player.getByText(/^This code is not right/)).toBeVisible();
  expect(await hasSessionCookie(player)).toBe(false);
  await capture(player, testInfo, "second-step-refused");

  // The code of the step that turned it on does not serve again: the next one does.
  await code.fill(codeNow(1));
  await code.press("Enter");
  await player.waitForURL(/\/decks$/);
  expect(await hasSessionCookie(player)).toBe(true);
  // The account's own answer, not the test bypass's.
  const profile = await player.request.get("/api/user/profile");
  expect(await profile.json()).toMatchObject({ email });

  await player.goto("/settings/security");
  const log = player.getByRole("region", { name: "Recent activity" });
  await expect(log.getByText("Two-step sign-in turned on")).toBeVisible();
  await expect(log.getByText(/^Wrong code at the second step/)).toBeVisible();

  await button("Turn off").click();
  const question = player.getByRole("dialog", {
    name: "Turn off two-step sign-in?",
  });
  await expect(question.getByRole("checkbox")).toBeChecked();
  await capture(player, testInfo, "turn-off");
  await question
    .getByLabel("Code from your app, or a recovery code")
    .fill(recoveryCode);
  await question.getByRole("button", { name: "Turn off", exact: true }).click();
  await expect(question).toBeHidden();
  await expect(twoStep.getByRole("status")).toContainText(
    "Two-step sign-in is off."
  );
  await expect(button("Turn on two-step sign-in")).toBeVisible();

  // And the password opens the account again.
  await player.context().clearCookies();
  await signIn(player, email);
  await player.waitForURL(/\/decks$/);
});
