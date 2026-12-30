/**
 * Two people reserve cards from somebody's gift page without an account, and the list's owner is told
 * nothing (I-56 slice 4, requirements 4.1 to 4.9).
 *
 * One account of this test's own, with the real routes and database. The Scryfall stand-in names the
 * printings: Grizzly Bears, wanted in one copy, and Lightning Bolt, wanted in two.
 *
 * @module e2e/gift-reservations
 */
import type { Browser, Locator, Page, TestInfo } from "@playwright/test";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const BEARS = "409f9b88-f03e-40b6-9883-68c14c37c0de";
const BOLT = "7673784e-db4b-43a1-8d55-1bb9fc1e284f";
const SHOPPING = "I’m shopping for this person";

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

/** Somebody without an account, in a browser and at an address of their own. */
async function newGiver(browser: Browser, address: string): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    extraHTTPHeaders: { "x-real-ip": address },
  });
  await forwardScryfallToStandIn(context);
  return context.newPage();
}

const card = (page: Page, name: string) => page.getByRole("listitem", { name });

test("two people reserve gifts without an account, and the owner learns nothing", async ({
  browser,
}, testInfo) => {
  test.slow();
  const owner = await newPlayer(browser, {
    name: "Olga Ownersdottir",
    email: `gift-reservations-${Date.now()}@test.local`,
    address: "203.0.113.101",
  });
  await forwardScryfallToStandIn(owner.context());
  for (const wanted of [
    { scryfallId: BEARS, quantity: 1 },
    { scryfallId: BOLT, quantity: 2 },
  ]) {
    const added = await owner.request.post("/api/wishlist/items", {
      data: wanted,
    });
    expect(added.ok(), await added.text()).toBe(true);
  }
  const opened = await owner.request.put("/api/wishlist/settings", {
    data: { action: "open" },
  });
  expect(opened.ok(), await opened.text()).toBe(true);
  const { link }: { readonly link: { readonly token: string } } =
    await opened.json();
  const path = `/wishlist/${link.token}`;

  /** What the owner's session is answered, wherever a reservation could show. */
  const ownersView = async () => {
    const answers = [];
    for (const address of [
      "/api/wishlist/items",
      "/api/wishlist/settings",
      `/api/wishlist-share/${link.token}/reservations`,
      "/api/wishlist-reservations",
    ]) {
      const answer = await owner.request.get(address);
      answers.push([address, answer.status(), await answer.text()]);
    }
    return answers;
  };
  const before = await ownersView();

  const ben = await newGiver(browser, "203.0.113.102");
  const cleo = await newGiver(browser, "203.0.113.103");

  await test.step("nothing is told before they say that they are shopping", async () => {
    await ben.goto(`/en${path}`);
    const start = ben.getByRole("button", { name: SHOPPING });
    await expect(
      ben.getByText(/^If this is your own wishlist, stop here/)
    ).toBeVisible();
    await expect(card(ben, "Lightning Bolt").getByRole("button")).toHaveCount(
      0
    );
    await pictures(ben, testInfo, "gift-shopping-ask-en", start);
    await start.click();
    await expect(
      ben.getByText("You now see what is already being bought.")
    ).toBeFocused();
  });

  await cleo.goto(`/en${path}`);
  await cleo.getByRole("button", { name: SHOPPING }).click();
  const cleosBears = card(cleo, "Grizzly Bears").getByRole("button", {
    name: "I’m buying this: Grizzly Bears",
  });
  await expect(cleosBears).toBeVisible();

  const privateLink =
    await test.step("the first one reserves the only copy and gets a private link", async () => {
      const bears = card(ben, "Grizzly Bears");
      await bears
        .getByRole("button", { name: "I’m buying this: Grizzly Bears" })
        .click();
      await expect(bears.getByText(/^You are buying 1 copy\./)).toBeFocused();
      const address = bears.getByRole("textbox", { name: "Private link" });
      await pictures(ben, testInfo, "gift-reserved-en", address);
      return address.inputValue();
    });

  await test.step("the second one, whose page is older, reads that it was just taken", async () => {
    await cleosBears.click();
    const bears = card(cleo, "Grizzly Bears");
    await expect(bears.getByText("Someone just took this.")).toBeFocused();
    await expect(bears.getByRole("button")).toHaveCount(0);
    await pictures(cleo, testInfo, "gift-just-taken-en", bears);
  });

  await test.step("two copies are shared between them", async () => {
    const bolt = card(cleo, "Lightning Bolt");
    await bolt
      .getByRole("button", { name: "I’m buying this: Lightning Bolt" })
      .click();
    await expect(bolt.getByText(/^You are buying 1 copy\./)).toBeVisible();
    await ben.reload();
    await expect(
      card(ben, "Lightning Bolt").getByText(/^1 copy is still free/)
    ).toBeVisible();
  });

  await test.step("the owner, signed in, is told nothing", async () => {
    expect(await ownersView()).toEqual(before);
    await owner.goto(`/en${path}`);
    await owner.getByRole("button", { name: SHOPPING }).click();
    const told = owner.getByText(/^This is your own wishlist\./);
    await expect(told).toBeFocused();
    await expect(
      owner.getByText(/copy is still free|already buying/)
    ).toHaveCount(0);
    await pictures(owner, testInfo, "gift-own-list-en", told);
  });

  await test.step("the private link opens in another browser, where it is marked bought", async () => {
    const phone = await newGiver(browser, "203.0.113.102");
    await phone.goto(privateLink);
    const bears = card(phone, "Grizzly Bears");
    await bears
      .getByRole("button", { name: "I have bought it: Grizzly Bears" })
      .click();
    await expect(bears.getByText("You have bought 1 copy.")).toBeFocused();
    await expect(phone.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/
    );
    await pictures(phone, testInfo, "gift-manage-en", bears);
    await phone.context().close();
  });

  await test.step("the page and the private link's page read in French", async () => {
    await cleo.goto(`/fr${path}`);
    const bolt = card(cleo, "Lightning Bolt");
    await expect(
      bolt.getByText(/^Vous en achetez 1 exemplaire\./)
    ).toBeVisible();
    await pictures(cleo, testInfo, "gift-shopping-fr", bolt);
    await cleo.goto("/fr/wishlist/manage");
    const mine = card(cleo, "Lightning Bolt");
    await expect(mine.getByText(/^Réservée le/)).toBeVisible();
    await pictures(cleo, testInfo, "gift-manage-fr", mine);
  });

  await test.step("the owner clears without being told whether there was anything", async () => {
    await owner.goto("/en/collection/wanted");
    await owner.getByRole("button", { name: "Share for gifts" }).click();
    const dialog = owner.getByRole("dialog", { name: "Share for gifts" });
    const clear = dialog.getByRole("button", {
      name: "Clear the reservations",
    });
    await clear.click();
    const question = dialog.getByRole("heading", {
      name: "Clear the reservations?",
    });
    await expect(question).toBeFocused();
    await pictures(owner, testInfo, "gift-clear-en", question);
    await clear.click();
    await expect(
      dialog.getByText("Done. If there were reservations, they are cleared.")
    ).toBeVisible();
    await pictures(owner, testInfo, "gift-link-on-en", clear);
  });

  await test.step("the givers read that the reservations were reset, and may reserve again", async () => {
    await cleo.goto(`/en${path}`);
    await expect(
      cleo.getByText(/^Reservations were reset on .+\d{4}\./)
    ).toBeVisible();
    await expect(cleosBears).toBeVisible();
    await ben.goto("/en/wishlist/manage");
    await expect(
      card(ben, "Grizzly Bears").getByText(/^Reservations were reset on/)
    ).toBeVisible();
  });

  await test.step("a link that was turned off says so on the givers' own page", async () => {
    const closed = await owner.request.put("/api/wishlist/settings", {
      data: { action: "close" },
    });
    expect(closed.ok(), await closed.text()).toBe(true);
    expect((await ben.goto(`/en${path}`))?.status()).toBe(404);
    await ben.goto("/en/wishlist/manage");
    const off = ben.getByText(/^This wishlist is closed at the moment\./);
    await expect(off).toBeVisible();
    await pictures(ben, testInfo, "gift-manage-closed-en", off);
  });

  for (const page of [ben, cleo, owner]) await page.context().close();
});
