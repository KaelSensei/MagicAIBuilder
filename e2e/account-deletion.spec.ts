/**
 * A player deletes their account from Settings → Account, and the other
 * players keep their own words and decks (I-38 slices 3 and 5).
 *
 * Two accounts of this test's own, each in its own browser, signed in through
 * the sign-in form: the shared account of the other specs is never touched. The
 * server's test bypass only answers for a browser without a session, so every
 * request here is the real one. A Google-only account cannot be driven here;
 * `account-lifecycle.test.ts` covers it.
 *
 * Captures of each step are saved with the test's results.
 *
 * @module e2e/account-deletion
 */
import type { APIRequestContext, Browser, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { createDeckThroughApi, publishDeckThroughApi } from "./helpers";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const PASSWORD = "a-long-test-password";
const DESKTOP = { width: 1280, height: 900 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

interface Player {
  readonly name: string;
  readonly email: string;
}

/** Signs a new player up and in, in a browser of their own. */
async function newPlayer(browser: Browser, player: Player): Promise<Page> {
  const context = await browser.newContext({ viewport: DESKTOP });
  const page = await context.newPage();
  const created = await page.request.post("/api/auth/signup", {
    data: { ...player, password: PASSWORD },
    // An address of its own: sign-ups are limited per address, suite-wide.
    headers: { "x-real-ip": "203.0.113.38" },
  });
  expect(created.status(), await created.text()).toBe(201);
  await signIn(page, player.email);
  await page.waitForURL(/\/decks$/);
  // No start panel over the pages of a new account.
  expect((await page.request.post("/api/user/onboarding")).ok()).toBe(true);
  return page;
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/auth/signin");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  // By the keyboard: the button's words follow the language last visited.
  await page.press("#password", "Enter");
}

async function comment(
  request: APIRequestContext,
  deckId: string,
  body: string,
  parentId?: string
): Promise<string> {
  const posted = await request.post(`/api/community/decks/${deckId}/comments`, {
    data: { body, parentId },
  });
  expect(posted.status(), await posted.text()).toBe(201);
  const { id }: { readonly id: string } = await posted.json();
  return id;
}

/** The deck another player copied, and the id of the copy. */
async function copyDeck(
  request: APIRequestContext,
  deckId: string
): Promise<string> {
  const copied = await request.post(`/api/decks/${deckId}/fork`);
  expect(copied.ok(), await copied.text()).toBe(true);
  const { id }: { readonly id: string } = await copied.json();
  return id;
}

test("a deleted account is gone, and what others wrote and copied stays", async ({
  browser,
}, testInfo) => {
  const run = Date.now();
  const leaverEmail = `leaver-${run}@test.local`;
  const leaver = await newPlayer(browser, {
    name: "Ada Partante",
    email: leaverEmail,
  });
  const other = await newPlayer(browser, {
    name: "Grace",
    email: `other-${run}@test.local`,
  });
  const capture = async (page: Page, name: string) => {
    const shot = (size: string, fullPage = false) =>
      page.screenshot({
        path: testInfo.outputPath(`${name}-${size}.png`),
        animations: "disabled",
        fullPage,
      });
    await shot("1280");
    await page.setViewportSize(NARROW_PHONE);
    await expectNoHorizontalScroll(page);
    await shot("360");
    await page.setViewportSize(DESKTOP);
  };

  const discussed = await createDeckThroughApi(other.request, "Deck discuté");
  await publishDeckThroughApi(other.request, discussed);
  const opening = await comment(
    leaver.request,
    discussed,
    "Trop de terrains ?"
  );
  await comment(other.request, discussed, "Non, il en faut 38.", opening);
  const original = await createDeckThroughApi(leaver.request, "Deck original");
  await publishDeckThroughApi(leaver.request, original);
  const copy = await copyDeck(other.request, original);
  await publishDeckThroughApi(other.request, copy);

  // What the old call without a check did.
  const bare = await leaver.request.delete("/api/user/profile");
  expect(bare.status()).toBe(400);

  await leaver.goto("/fr/settings/account");
  const section = leaver.getByRole("region", { name: "Supprimer mon compte" });
  const opener = section.getByRole("button", { name: "Supprimer mon compte" });
  await opener.scrollIntoViewIfNeeded();
  await capture(leaver, "1-section");

  await section.getByRole("link", { name: /Téléchargez/ }).click();
  await expect(
    leaver.getByRole("button", { name: "Télécharger mes données" })
  ).toBeFocused();

  // From here the keyboard does it all.
  await opener.focus();
  await leaver.keyboard.press("Enter");
  const dialog = leaver.getByRole("dialog", {
    name: "Supprimer définitivement votre compte ?",
  });
  const field = dialog.getByLabel("Mot de passe actuel");
  await expect(field).toBeFocused();
  await leaver.keyboard.type("pas le bon");
  await leaver.keyboard.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText(
    "Ce n’est pas votre mot de passe actuel. Votre compte existe toujours."
  );
  await capture(leaver, "2-wrong-password");

  // The same account on another device, signed in before the deletion.
  const elsewhere = await browser.newContext({
    storageState: await leaver.context().storageState(),
  });
  await field.fill(PASSWORD);
  await leaver.keyboard.press("Enter");
  await leaver.waitForURL(/\/fr\/account-deleted$/);
  await expect(
    leaver.getByRole("heading", { name: "Votre compte est supprimé" })
  ).toBeVisible();
  await capture(leaver, "3-deleted");

  const otherDevice = await elsewhere.newPage();
  await otherDevice.goto("/fr/settings/account");
  await expect(otherDevice).toHaveURL(/\/fr\/auth\/signin$/);

  const session = await leaver.request.get("/api/auth/session");
  expect(await session.json()).toBeNull();
  await signIn(leaver, leaverEmail);
  await expect(leaver.locator("main").getByRole("alert")).toBeVisible();

  expect((await other.request.get(`/api/deck/${original}`)).status()).toBe(404);
  await other.goto(`/fr/deck/${discussed}`);
  const reply = other.getByText("Non, il en faut 38.");
  await reply.scrollIntoViewIfNeeded();
  await expect(reply).toBeVisible();
  await expect(other.getByText("Trop de terrains ?")).toHaveCount(0);
  await expect(other.getByText(/modifié/)).toHaveCount(0);
  await capture(other, "4-reply-stays");

  await other.goto(`/fr/deck/${copy}`);
  await expect(other.getByText("Copie de Deck original")).toBeVisible();
  await expect(other.getByText(/Ada Partante/)).toHaveCount(0);
  await capture(other, "5-copy-without-name");
});
