/**
 * Settings → Security: a player sees the browsers signed in to their account,
 * ends one from another, and then all the others (I-61 slice 4, AC-61-105). They
 * change their password, which signs the other browser out (I-61 slice 6).
 *
 * An account of each test's own, in browsers of its own, each signed in through
 * the form: the session the other specs share is never touched. The server's
 * test bypass only answers for a browser without a session, so a refusal here
 * is the real one. The sign-ins are minutes old, so no proof is asked for; the
 * unit tests cover that question, and Google's round trip cannot run here.
 *
 * @module e2e/account-security
 */
import type { Browser, Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { newPlayer, PASSWORD, signIn } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

/** Where this spec's player signs up from. */
const ADDRESS = "203.0.113.62";
const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

/** Another browser signed in to the same account. */
async function anotherBrowser(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  await page.waitForURL(/\/decks$/);
  return page;
}

/** What the API answers this browser. */
async function statusOf(page: Page): Promise<number> {
  return (await page.request.get("/api/user/profile")).status();
}

/**
 * @returns a way to photograph the page on a desktop and on a phone, which also
 *   checks that it fits a narrow phone
 */
function captureOf(page: Page, testInfo: TestInfo) {
  return async (name: string): Promise<void> => {
    for (const viewport of [DESKTOP, PHONE]) {
      await page.setViewportSize(viewport);
      await page.screenshot({
        path: testInfo.outputPath(`${name}-${viewport.width}.png`),
        animations: "disabled",
      });
    }
    await page.setViewportSize(NARROW_PHONE);
    await expectNoHorizontalScroll(page);
    await page.setViewportSize(DESKTOP);
  };
}

test("a player ends the session of another browser, which is then refused", async ({
  browser,
}, testInfo) => {
  const email = `security-${Date.now()}@test.local`;
  const player = await newPlayer(browser, {
    name: "Ada",
    email,
    address: ADDRESS,
  });
  const lost = await anotherBrowser(browser, email);
  const capture = captureOf(player, testInfo);

  await player.goto("/settings/account");
  await player.getByRole("link", { name: "Open security settings" }).click();
  const sessions = player.getByRole("region", {
    name: "Where you are signed in",
  });
  await expect(sessions.getByRole("listitem")).toHaveCount(2);
  await expect(sessions.getByRole("listitem").first()).toContainText(
    "This device"
  );
  await capture("two-sessions");

  // One session, from its line.
  expect(await statusOf(lost)).toBe(200);
  await sessions.getByRole("button", { name: /^Sign out .+ on / }).click();
  await expect(sessions.getByRole("status")).toContainText("is signed out.");
  await expect(sessions.getByRole("listitem")).toHaveCount(1);

  expect(await statusOf(lost)).toBe(401);
  await lost.goto("/settings/security");
  await expect(lost).toHaveURL(/\/auth\/signin/);
  expect(await statusOf(player)).toBe(200);

  // All the others, after a question.
  const others = [
    await anotherBrowser(browser, email),
    await anotherBrowser(browser, email),
  ];
  await player.reload();
  await expect(sessions.getByRole("listitem")).toHaveCount(3);
  await sessions
    .getByRole("button", { name: "Sign out everywhere else" })
    .click();
  const question = player.getByRole("dialog", {
    name: "Sign out everywhere else?",
  });
  await expect(question).toBeVisible();
  await capture("question");
  await question
    .getByRole("button", { name: "Sign out everywhere else" })
    .click();
  await expect(sessions.getByRole("status")).toContainText(
    "2 sessions were signed out."
  );

  for (const other of others) expect(await statusOf(other)).toBe(401);
  expect(await statusOf(player)).toBe(200);

  // Four sign-ins, and three sessions ended from this page.
  const log = player.getByRole("region", { name: "Recent activity" });
  await expect(log.getByRole("listitem")).toHaveCount(7);
  await expect(log.getByText("Session signed out from this page")).toHaveCount(
    3
  );
  await capture("after");
});

test("a player changes their password, which signs the other browser out", async ({
  browser,
}, testInfo) => {
  const newPassword = "another-long-test-password";
  const email = `password-${Date.now()}@test.local`;
  const player = await newPlayer(browser, {
    name: "Grace",
    email,
    address: ADDRESS,
  });
  const other = await anotherBrowser(browser, email);
  const capture = captureOf(player, testInfo);

  await player.goto("/settings/security");
  const section = player.getByRole("region", { name: "Password", exact: true });
  const toggle = section.getByRole("button", { name: "Change my password" });
  // The page can be on screen before it answers a press.
  await expect(async () => {
    if ((await toggle.getAttribute("aria-expanded")) === "false") {
      await toggle.click();
    }
    await expect(section.getByLabel("Current password")).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
  await section.getByLabel("Current password").fill("not-my-password");
  await section.getByLabel("New password").fill(newPassword);
  await expect(section.getByRole("checkbox")).toBeChecked();
  await capture("password-form");

  // However recent the sign-in, a wrong current password changes nothing.
  const save = section.getByRole("button", { name: "Save the new password" });
  await save.click();
  await expect(section.getByRole("alert")).toHaveText(
    "This is not your current password."
  );
  await expect(section.getByLabel("Current password")).toBeFocused();
  await capture("password-refused");
  expect(await statusOf(other)).toBe(200);

  await section.getByLabel("Current password").fill(PASSWORD);
  await save.click();
  await expect(section.getByRole("status")).toContainText(
    "1 other session was signed out."
  );
  const log = player.getByRole("region", { name: "Recent activity" });
  await expect(log.getByText("Password changed")).toBeVisible();
  await capture("password-changed");

  expect(await statusOf(other)).toBe(401);
  expect(await statusOf(player)).toBe(200);

  // The old password opens nothing any more, and the new one does.
  await signIn(other, email);
  await expect(other.getByText("Invalid email or password")).toBeVisible();
  await signIn(other, email, newPassword);
  await other.waitForURL(/\/decks$/);
  // The account's own answer, not the test bypass's.
  const profile = await other.request.get("/api/user/profile");
  expect(await profile.json()).toMatchObject({ email });
});
