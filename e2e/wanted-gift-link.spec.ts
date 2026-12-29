/**
 * A player shares their wanted list for gifts, somebody without an account reads it, and the link
 * stops working when it is replaced and when it is turned off (I-56 slice 3, requirements 3.1 to 3.6).
 *
 * One account of this test's own, with the real routes and database. The Scryfall stand-in names the
 * printings: Grizzly Bears, Tenth Edition no. 268, and Lightning Bolt.
 *
 * @module e2e/wanted-gift-link
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const BEARS = "409f9b88-f03e-40b6-9883-68c14c37c0de";
const BOLT = "7673784e-db4b-43a1-8d55-1bb9fc1e284f";
const OWNER = "Greta Giftsdottir";
const TITLE = "A Commander player’s wishlist";

/** A picture at each width, where nothing may stick out of the page. */
async function pictures(
  page: Page,
  testInfo: TestInfo,
  name: string,
  part: Locator
): Promise<void> {
  for (const [width, height] of [
    [1280, 900],
    [390, 844],
    [360, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await part.scrollIntoViewIfNeeded();
    await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${width}.png`),
      animations: "disabled",
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test("a player shares their wanted list for gifts and takes the link back", async ({
  browser,
}, testInfo) => {
  test.slow();
  const page = await newPlayer(browser, {
    name: OWNER,
    email: `wanted-gift-${Date.now()}@test.local`,
    address: "203.0.113.99",
  });
  await forwardScryfallToStandIn(page.context());
  for (const card of [
    { scryfallId: BEARS, strictness: "exact", quantity: 2, language: "en" },
    { scryfallId: BOLT, forGifts: false },
  ]) {
    const added = await page.request.post("/api/wishlist/items", {
      data: card,
    });
    expect(added.ok(), await added.text()).toBe(true);
  }

  const giver = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  await forwardScryfallToStandIn(giver);
  const gift = await giver.newPage();

  const open = page.getByRole("button", { name: "Share for gifts" });
  const dialog = page.getByRole("dialog", { name: "Share for gifts" });
  const address = dialog.getByRole("textbox", { name: "Gift link" });
  const path = async () => new URL(await address.inputValue()).pathname;
  /** Opens the address without an account: a link that opens nothing is a 404. */
  const expectClosed = async (link: string) => {
    const response = await gift.goto(`/en${link}`);
    expect(response?.status()).toBe(404);
    await expect(gift.getByRole("heading", { name: TITLE })).toHaveCount(0);
  };

  const first = await test.step("they turn the link on", async () => {
    await page.goto("/en/collection/wanted");
    await open.click();
    const turnOn = dialog.getByRole("button", { name: "Turn on the link" });
    await expect(dialog.getByText(/It does not show your name/)).toBeVisible();
    await pictures(page, testInfo, "gift-link-off-en", turnOn);
    await turnOn.click();
    await expect(
      dialog.getByRole("heading", { name: "Your gift link is on" })
    ).toBeFocused();
    await pictures(page, testInfo, "gift-link-on-en", address);
    return path();
  });

  await test.step("somebody without an account reads what to buy, and not whose list it is", async () => {
    const response = await gift.goto(first);
    expect(response?.status()).toBe(200);
    await expect(
      gift.getByRole("heading", { level: 1, name: TITLE })
    ).toBeVisible();
    const cards = gift.getByRole("main").getByRole("listitem");
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText("2 copies wanted");
    await expect(cards).toContainText(
      "Only this version: set Tenth Edition, number 268."
    );
    await expect(cards).toContainText("In English.");
    await expect(gift.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/
    );
    const html = await gift.content();
    expect(html).not.toContain(OWNER);
    expect(html).not.toContain("Lightning Bolt");
    await pictures(gift, testInfo, "gift-page-en", cards);
  });

  await test.step("the page reads in French", async () => {
    await gift.goto(`/fr${first}`);
    const cards = gift.getByRole("main").getByRole("listitem");
    await expect(cards).toContainText("Seulement cette version");
    await pictures(gift, testInfo, "gift-page-fr", cards);
  });

  await test.step("they hide the prices", async () => {
    await dialog
      .getByRole("checkbox", { name: "Show price estimates" })
      .click();
    await expect(
      dialog.getByText("The page no longer shows prices.")
    ).toBeVisible();
    // The address has no language: the site keeps the French of the page before.
    await gift.goto(`/en${first}`);
    await expect(
      gift.getByRole("heading", { level: 1, name: TITLE })
    ).toBeVisible();
    await expect(gift.getByText(/USD|estimate/)).toHaveCount(0);
  });

  const second =
    await test.step("they replace the link: the old one opens nothing", async () => {
      await dialog.getByRole("button", { name: "Replace the link" }).click();
      const question = dialog.getByRole("heading", {
        name: "Replace the gift link?",
      });
      await expect(question).toBeFocused();
      await pictures(page, testInfo, "gift-link-replace-en", question);
      await dialog.getByRole("button", { name: "Replace the link" }).click();
      await expect(
        dialog.getByText(/^You have a new gift link\./)
      ).toBeVisible();
      const replaced = await path();
      expect(replaced).not.toBe(first);
      await expectClosed(first);
      expect((await gift.goto(replaced))?.status()).toBe(200);
      return replaced;
    });

  await test.step("they turn the link off: it opens nothing either", async () => {
    await dialog.getByRole("button", { name: "Turn off the link" }).click();
    await dialog.getByRole("button", { name: "Turn off the link" }).click();
    await expect(
      dialog.getByRole("heading", { name: "Your gift link is off" })
    ).toBeFocused();
    await expectClosed(second);
    await expectClosed("/wishlist/never-was");
    await pictures(gift, testInfo, "gift-page-closed-en", gift.locator("h1"));
  });

  await test.step("the dialog reads in French and gives the focus back", async () => {
    await page.goto("/fr/collection/wanted");
    const ouvrir = page.getByRole("button", {
      name: "Partager pour des cadeaux",
    });
    await ouvrir.click();
    const activer = page.getByRole("button", { name: "Activer le lien" });
    await expect(activer).toBeVisible();
    await pictures(page, testInfo, "gift-link-off-fr", activer);
    await page.keyboard.press("Escape");
    await expect(ouvrir).toBeFocused();
  });

  await giver.close();
  await page.context().close();
});
