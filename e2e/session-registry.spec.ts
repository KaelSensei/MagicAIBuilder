/**
 * A player signs in, then out, and a copy of the cookie taken in between opens
 * nothing any more (I-61 slice 2, AC-61-103 and AC-61-105).
 *
 * An account of this test's own, signed in through the sign-in form: signing
 * out ends the session for good, so it must never be the one the other specs
 * share. The server's test bypass only answers for a browser without a session,
 * so a refusal here is the real one.
 *
 * @module e2e/session-registry
 */
import { test, expect } from "./fixtures";
import { createDeckThroughApi } from "./helpers";
import { newPlayer, signIn } from "./new-player";

const ADDRESS = "203.0.113.61";

test("signing out ends the session, not only its cookie", async ({
  browser,
}, testInfo) => {
  const email = `session-${Date.now()}@test.local`;
  const player = await newPlayer(browser, {
    name: "Ada",
    email,
    address: ADDRESS,
  });
  const deckId = await createDeckThroughApi(player.request, "Private deck");
  await player.reload();

  const copied = await player.context().storageState();
  const copy = await browser.newContext({ storageState: copied });
  const replay = await browser.newContext({ storageState: copied });
  const phone = await browser.newContext();
  const onPhone = await phone.newPage();
  await signIn(onPhone, email);
  await onPhone.waitForURL(/\/decks$/);

  // The copy is the player for the site, until the sign-out.
  expect((await copy.request.get("/api/user/profile")).status()).toBe(200);
  expect((await copy.request.get(`/api/deck/${deckId}`)).status()).toBe(200);

  await player.getByRole("button", { name: "User menu" }).click();
  await player.getByRole("button", { name: "Sign out" }).click();
  await player.waitForURL(/\/auth\/signin/);
  await player.screenshot({ path: testInfo.outputPath("signed-out.png") });

  expect((await copy.request.get("/api/user/profile")).status()).toBe(401);
  expect((await copy.request.get("/api/decks")).status()).toBe(401);
  // A public address reads the session too: the private deck is not found.
  expect((await copy.request.get(`/api/deck/${deckId}`)).status()).toBe(404);

  // Opening the site with the old cookie asks to sign in, and clears it.
  const page = await replay.newPage();
  await page.goto("/stats");
  await expect(page).toHaveURL(/\/auth\/signin/);
  const session = await replay.request.get("/api/auth/session");
  expect(await session.json()).toBeNull();
  const names = (await replay.cookies()).map(({ name }) => name);
  expect(names.filter((name) => name.includes("session-token"))).toEqual([]);

  // Another device of the same player was not signed out.
  expect((await phone.request.get("/api/user/profile")).status()).toBe(200);
});
