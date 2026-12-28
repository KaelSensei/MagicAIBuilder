/**
 * The help beside an empty area and the "What's this" panels (I-64 slice 8), on
 * the built app and its database. The unit tests hold every empty state to its
 * link; this spec proves what only a browser and a database show: the panel
 * takes no focus and moves nothing, a dismissal outlives the browser, and the
 * words fit a phone.
 *
 * Accounts of this spec's own: a dismissal must not reach the other specs.
 * It takes pictures at 1280, 390 and 360 px, in English and French.
 *
 * @module e2e/help-panels
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";
import { newPlayer, signIn } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

/** Where this spec's players sign up from. */
const ADDRESS = "203.0.113.81";
const ROUTE = "/api/user/help-panels";
const TOUCH_TARGET = 44;
const DESKTOP = { width: 1280, height: 900 } as const;
const VIEWPORTS = [
  DESKTOP,
  { width: 390, height: 844 },
  { width: 360, height: 780 },
] as const;

const READERS = [
  {
    locale: "en",
    prefix: "",
    collection: "What is the collection for?",
    says: "List the cards you own once.",
    help: /^Help: The cards you own/,
    empty: /^Your collection is empty\./,
    apiKeys: "What is an API key for?",
    apiKeysHelp: /^Help: Your account/,
    stats: /^You have no deck to count yet\./,
    decks: "Open My Decks",
  },
  {
    locale: "fr",
    prefix: "/fr",
    collection: /^À quoi sert la collection/,
    says: "Notez une seule fois les cartes que vous possédez.",
    help: /^Aide\s: Les cartes que vous possédez/,
    empty: /^Votre collection est vide\./,
    apiKeys: /^À quoi sert une clé API/,
    apiKeysHelp: /^Aide\s: Votre compte/,
    stats: /^Vous n’avez encore aucun deck à compter\./,
    decks: "Ouvrir Mes Decks",
  },
] as const;

const panelOf = (page: Page, name: "collection" | "api-keys"): Locator =>
  page.locator(`[data-help-panel="${name}"]`);

/** A picture at each width, none of which scrolls sideways. */
async function capture(
  page: Page,
  testInfo: TestInfo,
  name: string
): Promise<void> {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${viewport.width}.png`),
      animations: "disabled",
    });
  }
  await page.setViewportSize(DESKTOP);
}

/** @returns the page of a player who has no card, no deck and no key */
const emptyPlayer = (
  browser: Parameters<typeof newPlayer>[0],
  name: string,
  email: string
) => newPlayer(browser, { name, email, address: ADDRESS });

test("an area without anything says what it is for and links to the help, in both languages", async ({
  browser,
}, testInfo) => {
  const player = await emptyPlayer(
    browser,
    "Ada",
    `help-empty-${Date.now()}@test.local`
  );

  for (const reader of READERS) {
    await player.goto(`${reader.prefix}/collection`);
    await expect(player.getByText(reader.empty)).toBeVisible();
    const panel = panelOf(player, "collection");
    await expect(panel).toBeVisible();
    // Folded, and the page's focus is where the browser left it.
    await expect(panel.getByRole("link")).toBeHidden();
    expect(
      await panel.evaluate((node) => node.contains(document.activeElement))
    ).toBe(false);
    await capture(player, testInfo, `collection-empty-${reader.locale}`);

    await panel.getByText(reader.collection).click();
    await expect(panel.getByRole("link", { name: reader.help })).toBeVisible();
    await expect(panel).toContainText(reader.says);
    await capture(player, testInfo, `collection-panel-open-${reader.locale}`);

    await player.goto(`${reader.prefix}/settings/api-keys`);
    await expect(
      panelOf(player, "api-keys").getByText(reader.apiKeys)
    ).toBeVisible();
    await expect(
      player.getByRole("link", { name: reader.apiKeysHelp })
    ).toBeVisible();
    await capture(player, testInfo, `api-keys-${reader.locale}`);

    await player.goto(`${reader.prefix}/stats`);
    await expect(player.getByText(reader.stats)).toBeVisible();
    await expect(
      player.getByRole("link", { name: reader.decks, exact: true })
    ).toHaveAttribute("href", `${reader.prefix}/decks`);
    await capture(player, testInfo, `stats-empty-${reader.locale}`);
  }
  await player.context().close();
});

test("a dismissed panel stays away on another browser, until the player asks for it again", async ({
  browser,
}, testInfo) => {
  const email = `help-dismissed-${Date.now()}@test.local`;
  const player = await emptyPlayer(browser, "Grace", email);

  await player.goto("/collection");
  const panel = panelOf(player, "collection");
  await expect(panel).toBeVisible();
  const below = player.getByText("Your collection is empty.");
  const before = await below.boundingBox();
  const kept = player.waitForResponse(
    (response) =>
      response.url().endsWith(ROUTE) && response.request().method() === "PUT"
  );
  await panel
    .getByRole("button", { name: "Do not show this help again" })
    .click();
  expect(await (await kept).json()).toEqual({ kept: true });
  const note = player
    .getByRole("status")
    .filter({ hasText: "This help is hidden." });
  await expect(note).toBeFocused();
  // The note takes the place of the panel: what follows does not move.
  expect(await below.boundingBox()).toEqual(before);
  await capture(player, testInfo, "collection-panel-dismissed");

  const elsewhere = await browser.newContext({ viewport: DESKTOP });
  const other = await elsewhere.newPage();
  await signIn(other, email);
  await other.waitForURL(/\/decks$/);
  const told = other.waitForResponse(
    (response) =>
      response.url().endsWith(ROUTE) && response.request().method() === "GET"
  );
  await other.goto("/collection");
  expect(await (await told).json()).toEqual({ dismissed: ["collection"] });
  await expect(other.getByText("Your collection is empty.")).toBeVisible();
  await expect(panelOf(other, "collection")).toBeHidden();
  // Each panel is dismissed on its own.
  await other.goto("/settings/api-keys");
  await expect(panelOf(other, "api-keys")).toBeVisible();

  await other.goto("/settings/account");
  const showAgain = other.getByRole("button", {
    name: "Show help panels again",
  });
  await showAgain.click();
  await expect(other.getByText("The help panels show again.")).toBeVisible();
  await showAgain.scrollIntoViewIfNeeded();
  await capture(other, testInfo, "settings-help-panels");
  await other.goto("/collection");
  await expect(panelOf(other, "collection")).toBeVisible();

  await elsewhere.close();
  await player.context().close();
});

test("the controls of a panel are large enough for a finger", async ({
  browser,
}) => {
  const player = await emptyPlayer(
    browser,
    "Hedy",
    `help-touch-${Date.now()}@test.local`
  );
  await player.setViewportSize({ width: 360, height: 780 });
  await setTouchScreen(player, true);
  await player.goto("/collection");
  const panel = panelOf(player, "collection");
  await expect(panel).toBeVisible();
  await panel.getByText("What is the collection for?").click();

  const controls = [
    panel.locator("summary"),
    panel.getByRole("button", { name: "Do not show this help again" }),
    panel.getByRole("link", { name: /^Help: The cards you own/ }),
  ];
  for (const control of controls) {
    const box = await control.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
  await player.context().close();
});
