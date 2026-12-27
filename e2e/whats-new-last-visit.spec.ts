/**
 * What is new since a player's last visit to the release notes (I-52 slice 7),
 * on the built app and its database.
 *
 * Accounts of this spec's own: what an account has seen never goes back, so the
 * one the other specs share must not be used. Coming "before 0.3.0" is said the
 * way an older page says it, by reporting the version it showed.
 *
 * @module e2e/whats-new-last-visit
 */
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

/** Where this spec's players sign up from. */
const ADDRESS = "203.0.113.75";
const SEEN = "/api/user/whats-new-seen";
const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

/** Opens the page and waits until the server knows what it showed. */
async function visit(page: Page, path = "/whats-new"): Promise<void> {
  const reported = page.waitForResponse(
    (response) =>
      response.url().endsWith(SEEN) && response.request().method() === "POST"
  );
  await page.goto(path);
  expect((await reported).status()).toBe(204);
}

const release = (page: Page, version: string) =>
  page.getByRole("region", { name: `Version ${version}` });

test("a new account is not told that old releases are new", async ({
  browser,
}) => {
  const player = await newPlayer(browser, {
    name: "Ada",
    email: `whats-new-new-${Date.now()}@test.local`,
    address: ADDRESS,
  });

  const answer = await player.request.get(SEEN);
  expect(answer.headers()["cache-control"]).toBe("private, no-store");
  expect(await answer.json()).toEqual({ newVersions: [] });

  await visit(player);
  await expect(release(player, "0.3.0")).toBeVisible();
  await expect(player.getByText("New for you")).toHaveCount(0);
  await player.context().close();
});

test("a player who last came before a release sees which notes are new, once", async ({
  browser,
}, testInfo) => {
  const player = await newPlayer(browser, {
    name: "Grace",
    email: `whats-new-back-${Date.now()}@test.local`,
    address: ADDRESS,
  });
  const before = await player.request.post(SEEN, {
    data: { version: "0.2.0" },
  });
  expect(before.status()).toBe(204);
  const capture = async (name: string) => {
    for (const viewport of [DESKTOP, PHONE]) {
      await player.setViewportSize(viewport);
      await player.screenshot({
        path: testInfo.outputPath(`${name}-${viewport.width}.png`),
        animations: "disabled",
      });
    }
    await player.setViewportSize(NARROW_PHONE);
    await expectNoHorizontalScroll(player);
    await player.setViewportSize(DESKTOP);
  };

  await player.reload();
  const link = player
    .getByRole("contentinfo")
    .getByRole("link", { name: "What’s new (something new for you)" });
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  await capture("library-dot");

  await visit(player);
  await expect(release(player, "0.3.0")).toContainText("New for you");
  await expect(release(player, "0.2.0")).not.toContainText("New for you");
  await expect(release(player, "0.1.0")).not.toContainText("New for you");
  await capture("new-for-you");

  await visit(player, "/fr/whats-new");
  await expect(release(player, "0.3.0")).toBeVisible();
  await expect(player.getByText("Nouveau pour vous")).toHaveCount(0);
  await capture("next-visit-fr");

  // An older tab that reports late does not bring the mark back.
  await player.request.post(SEEN, { data: { version: "0.1.0" } });
  expect(await (await player.request.get(SEEN)).json()).toEqual({
    newVersions: [],
  });
  await player.context().close();
});
