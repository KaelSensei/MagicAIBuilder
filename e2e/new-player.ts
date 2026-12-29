/**
 * A player of a test's own: an account made through the sign-up route, signed
 * in through the form, in a browser of its own.
 *
 * The specs that change an account use one, never the account the others share.
 * The server's test bypass only answers for a browser without a session, so
 * every request of such a player is the real one.
 *
 * @module e2e/new-player
 */
import { expect, type Browser, type Page } from "@playwright/test";

/** The password of every account made here. */
export const PASSWORD = "a-long-test-password";

const DESKTOP = { width: 1280, height: 900 } as const;

interface Player {
  readonly name: string;
  readonly email: string;
  /** The address they sign up from, one per spec: sign-ups are limited per address. */
  readonly address: string;
  /** For a player who needs one of their own. */
  readonly password?: string;
}

/**
 * Signs a new player up and in, and ends the tutorial of a new account.
 *
 * @returns their page, on the deck list, in a desktop window
 */
export async function newPlayer(
  browser: Browser,
  { name, email, address, password = PASSWORD }: Player
): Promise<Page> {
  const context = await browser.newContext({ viewport: DESKTOP });
  const page = await context.newPage();
  const created = await page.request.post("/api/auth/signup", {
    data: { name, email, password },
    headers: { "x-real-ip": address },
  });
  expect(created.status(), await created.text()).toBe(201);
  await signIn(page, email, password);
  await page.waitForURL(/\/decks$/);
  // No start panel over the pages of a new account.
  expect((await page.request.post("/api/user/onboarding")).ok()).toBe(true);
  return page;
}

/**
 * Fills the sign-in form of an account made here, and sends it.
 *
 * @param password - for a player who changed theirs
 */
export async function signIn(
  page: Page,
  email: string,
  password = PASSWORD
): Promise<void> {
  await page.goto("/auth/signin");
  await page.fill("#email", email);
  await page.fill("#password", password);
  // By the keyboard: the button's words follow the language last visited.
  await page.press("#password", "Enter");
}
