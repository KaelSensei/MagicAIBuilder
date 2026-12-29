/**
 * Passkeys: a player adds one in Settings → Security, renames it, signs out,
 * signs in with it, and takes it away, except when nothing else opens the
 * account (I-61 slice 8).
 *
 * Chromium's virtual authenticator stands in for the device: it unlocks itself
 * and answers at once (https://chromedevtools.github.io/devtools-protocol/tot/WebAuthn/).
 * The autofill of the address field is switched off, because that authenticator
 * could answer it before the button is pressed; the unit tests cover it.
 *
 * An account of the test's own, in a browser of its own. Its password is taken
 * away in the database, since no page can do that yet.
 *
 * @module e2e/passkeys
 */
import type { Page, TestInfo } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { test, expect } from "./fixtures";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

/** Where this spec's player signs up from. */
const ADDRESS = "203.0.113.65";
const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

/** Gives the page's browser a device with a fingerprint reader. */
async function addAuthenticator(page: Page): Promise<void> {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("WebAuthn.enable");
  await devtools.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await page.addInitScript(() => {
    PublicKeyCredential.isConditionalMediationAvailable = async () => false;
  });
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

test("a player signs in with a passkey, and keeps their last way in", async ({
  browser,
}, testInfo) => {
  const email = `passkey-${Date.now()}@test.local`;
  const player = await newPlayer(browser, {
    name: "Ada",
    email,
    address: ADDRESS,
  });
  await addAuthenticator(player);
  const capture = captureOf(player, testInfo);
  const passkeys = player.getByRole("region", { name: "Passkeys" });
  const row = passkeys.getByRole("listitem");

  // The sign-in is minutes old: no other proof is asked.
  await player.goto("/settings/security");
  await passkeys.getByRole("button", { name: "Add a passkey" }).click();
  await expect(passkeys.getByRole("status")).toContainText("is ready.");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("never used to sign in");
  await capture("added");

  await row.getByRole("button", { name: /^Rename / }).click();
  const field = player.getByLabel("Name of the passkey");
  await field.fill("My laptop");
  await capture("rename");
  await field.press("Enter");
  await expect(row).toContainText("My laptop");

  await player.goto("/decks");
  await player.getByRole("button", { name: "User menu" }).click();
  await player.getByRole("button", { name: "Sign out" }).click();
  await player.waitForURL(/\/auth\/signin/);

  await player.goto("/auth/signin?callbackUrl=%2Fsettings%2Fsecurity");
  const signIn = player.getByRole("button", { name: "Sign in with a passkey" });
  await expect(signIn).toBeVisible();
  await expect(player.locator("#email")).toHaveAttribute(
    "autocomplete",
    "username webauthn"
  );
  await player.setViewportSize(PHONE);
  await setTouchScreen(player, true);
  expect((await signIn.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await capture("sign-in");
  await signIn.click();
  await player.waitForURL(/\/settings\/security$/);

  await expect(row).toContainText("last used on");
  const sessions = player.getByRole("region", {
    name: "Where you are signed in",
  });
  await expect(sessions.getByText(/signed in with a passkey/)).toBeVisible();
  const log = player.getByRole("region", { name: "Recent activity" });
  await expect(log.getByText("Passkey added")).toBeVisible();
  await expect(log.getByText("Sign-in with a passkey")).toBeVisible();
  // The account's own answer, not the test bypass's.
  const profile = await player.request.get("/api/user/profile");
  expect(await profile.json()).toMatchObject({ email });

  const database = new PrismaClient();
  try {
    const { password } = await database.user.findUniqueOrThrow({
      where: { email },
      select: { password: true },
    });
    const setPassword = (value: string | null) =>
      database.user.update({ where: { email }, data: { password: value } });
    const remove = passkeys.getByRole("button", { name: "Remove My laptop" });
    const question = player.getByRole("dialog", {
      name: "Remove “My laptop”?",
    });

    // The page does not know yet that nothing else is left: the server refuses.
    await setPassword(null);
    await remove.click();
    await expect(question.getByRole("checkbox")).toBeChecked();
    await capture("remove");
    await question.getByRole("button", { name: "Remove" }).click();
    await expect(passkeys.getByRole("alert")).toContainText(
      "the only way into your account"
    );
    await expect(row).toHaveCount(1);
    await capture("last-way-in");

    await setPassword(password);
    await remove.click();
    await question.getByRole("button", { name: "Remove" }).click();
    await expect(passkeys.getByRole("status")).toContainText(
      "no longer opens your account."
    );
    await expect(row).toHaveCount(0);
    await capture("removed");
  } finally {
    await database.$disconnect();
  }
  await expect(log.getByText("Passkey removed")).toBeVisible();

  // The device still holds the key, and the site no longer knows it.
  await player.context().clearCookies();
  await player.goto("/auth/signin");
  await signIn.click();
  await expect(
    player.getByText("This passkey did not open the site.")
  ).toBeVisible();
  await capture("refused");
});
