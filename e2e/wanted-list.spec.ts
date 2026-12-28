/**
 * A player keeps a private list of the cards they want: two cards added by hand, one from the
 * printing selector of a deck, changed, moved by keyboard, removed and put back (I-56 slice 1).
 *
 * One account of this test's own, with the real routes and database. The Scryfall stand-in holds two
 * printings of Grizzly Bears: The Zeta Set, without a price, and Tenth Edition, with one.
 *
 * @module e2e/wanted-list
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  openDeckInListView,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const BEARS = "Grizzly Bears";
const VALAKUT = "Valakut Awakening // Valakut Stoneforge";
const TENTH_EDITION = "409f9b88-f03e-40b6-9883-68c14c37c0de";
const LIST_API = "/api/wishlist/items";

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

/** The server's answer to the next write of the list. */
async function saved(
  page: Page,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  act: () => Promise<unknown>
): Promise<void> {
  const answer = page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      new URL(response.url()).pathname.startsWith(LIST_API)
  );
  await act();
  expect((await answer).ok()).toBe(true);
}

test("a player keeps a private list of the cards they want", async ({
  browser,
}, testInfo) => {
  test.slow();
  const page = await newPlayer(browser, {
    name: "Wanda",
    email: `wanted-list-${Date.now()}@test.local`,
    address: "203.0.113.95",
  });
  await forwardScryfallToStandIn(page.context());
  const cards = page.getByRole("main").getByRole("listitem");
  const names = page
    .getByRole("main")
    .getByRole("listitem")
    .getByRole("heading", { level: 2 });

  await test.step("a visitor who is not signed in reads nothing", async () => {
    const context = await browser.newContext();
    const visitor = await context.newPage();
    await visitor.goto("/en/collection/wanted");
    // This stack leaves the pages open; elsewhere `middleware.test.ts` holds the way to sign in.
    await expect(
      visitor.getByText(
        "You are no longer signed in here. Sign in again to see your wanted list."
      )
    ).toBeVisible();
    await expect(
      visitor.getByRole("button", { name: "Add a wanted card" })
    ).toHaveCount(0);
    const refused = await visitor.request.get("/api/wishlist/items");
    expect(refused.status()).toBe(401);
    await context.close();
  });

  await test.step("the collection leads to an empty list, which says what it is for", async () => {
    await page.goto("/en/collection");
    await page.getByRole("link", { name: "Wanted list", exact: true }).click();
    await expect(page).toHaveURL(/\/collection\/wanted$/);
    await expect(
      page.getByRole("heading", { name: "Wanted list", level: 1 })
    ).toBeVisible();
    const empty = page.getByText(/^Your wanted list is empty\. It keeps/);
    await expect(empty).toBeVisible();
    await expect(
      page.getByText(/You are the only one who can see this list/)
    ).toBeVisible();
    await pictures(page, testInfo, "wanted-empty-en", empty);
  });

  const dialog = page.getByRole("dialog", { name: "Add a wanted card" });
  const find = async (name: string) => {
    await dialog
      .getByRole("textbox", { name: "Search for a card…" })
      .fill(name);
    await dialog
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .first()
      .click();
    await expect(
      dialog.getByRole("heading", { name: new RegExp(`^${name}`), level: 2 })
    ).toBeFocused();
  };

  await test.step("they add two cards by hand, one with its printing and every choice", async () => {
    await page.getByRole("button", { name: "Add a wanted card" }).click();
    await find("Valakut Awakening");
    await saved(page, "POST", () =>
      dialog.getByRole("button", { name: "Add to wanted list" }).click()
    );
    await expect(
      dialog.getByText(`${VALAKUT} is on your wanted list.`)
    ).toBeVisible();

    await find(BEARS);
    await dialog
      .getByRole("button", { name: "Choose another printing" })
      .click();
    await page
      .getByRole("dialog", { name: BEARS, exact: true })
      .getByRole("button", { name: `${BEARS} — Tenth Edition, no. 268` })
      .click();
    await expect(
      dialog.getByText("Pictured: Tenth Edition, no. 268")
    ).toBeVisible();
    await dialog.getByRole("textbox", { name: "Copies" }).fill("3");
    await dialog
      .getByRole("combobox", { name: "Which printing will do" })
      .selectOption({ label: "Any printing from Tenth Edition" });
    await dialog
      .getByRole("combobox", { name: "Worst condition you accept" })
      .selectOption({ label: "Lightly Played (LP) or better" });
    await dialog
      .getByRole("combobox", { name: "How much you want it" })
      .selectOption({ label: "Most wanted" });
    await expect(
      dialog.getByRole("checkbox", { name: "Open to gifts" })
    ).toBeChecked();
    await expect(
      dialog.getByRole("checkbox", { name: "Open to trades" })
    ).not.toBeChecked();
    await expect(
      dialog.getByText(/Nobody can see this list, so nobody can give or trade/)
    ).toBeVisible();
    await pictures(
      page,
      testInfo,
      "wanted-add-en",
      dialog.getByRole("button", { name: "Add to wanted list" })
    );
    await saved(page, "POST", () =>
      dialog.getByRole("button", { name: "Add to wanted list" }).click()
    );
    await expect(
      dialog.getByText(`${BEARS} is on your wanted list.`)
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(names).toHaveText([BEARS, VALAKUT]);
  });

  await test.step("the printing selector of a deck puts an exact printing on the list", async () => {
    const deckId = await createDeckThroughApi(page.request, "Wanted bears");
    await addCardsThroughApi(page.request, deckId, [
      {
        scryfallId: TENTH_EDITION,
        name: BEARS,
        manaCost: "{1}{G}",
        cmc: 2,
        typeLine: "Creature — Bear",
        colorIdentity: ["G"],
        category: "creature",
        quantity: 1,
      },
    ]);
    await openDeckInListView(page, deckId);
    await page
      .getByRole("button", { name: `Change the printing of ${BEARS}` })
      .click();
    const selector = page.getByRole("dialog", { name: BEARS, exact: true });
    const want = selector.getByRole("button", {
      name: "I want it: The Zeta Set, no. 319",
    });
    await saved(page, "POST", () => want.click());
    const news = selector.getByText(
      /^The Zeta Set, no\. 319 is on your wanted list: this exact printing/
    );
    await expect(news).toBeVisible();
    await expect(want).toBeFocused();
    await pictures(page, testInfo, "wanted-from-selector-en", news);
  });

  await test.step("the list says each wish in words, and a price only where one is known", async () => {
    await page.goto("/en/collection/wanted");
    await expect(names).toHaveText([BEARS, BEARS, VALAKUT]);
    await expect(cards.nth(0)).toContainText("Only The Zeta Set, no. 319");
    await expect(cards.nth(0)).toContainText(
      "No known price for this printing"
    );
    await expect(cards.nth(1)).toContainText(
      "3 copies · Any printing from Tenth Edition"
    );
    await expect(cards.nth(1)).toContainText(
      /This printing: USD\s0\.22 on [A-Z]/
    );
    await expect(page.getByText("3 cards on your list")).toBeVisible();
    await pictures(page, testInfo, "wanted-list-en", cards.nth(2));

    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    for (const name of ["Up", "Down", "Edit", "Remove"]) {
      const box = await cards
        .nth(2)
        .getByRole("button", { name: `${name}: ${VALAKUT}` })
        .boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await test.step("they move a card by keyboard, and change another", async () => {
    const up = page.getByRole("button", { name: `Up: ${VALAKUT}` });
    await up.focus();
    await saved(page, "PUT", () => page.keyboard.press("Enter"));
    await expect(names).toHaveText([BEARS, VALAKUT, BEARS]);
    await expect(up).toBeFocused();

    const edit = page.getByRole("button", { name: `Edit: ${VALAKUT}` });
    await edit.click();
    const card = cards.nth(1);
    await expect(
      card.getByRole("heading", { name: `Edit ${VALAKUT}` })
    ).toBeFocused();
    await card
      .getByRole("combobox", { name: "Finish" })
      .selectOption({ label: "Foil" });
    await pictures(
      page,
      testInfo,
      "wanted-edit-en",
      card.getByRole("button", { name: "Save", exact: true })
    );
    await saved(page, "PATCH", () =>
      card.getByRole("button", { name: "Save", exact: true }).click()
    );
    await expect(edit).toBeFocused();
  });

  await test.step("they remove it, put it back in its place, and find all of it after a reload", async () => {
    await saved(page, "DELETE", () =>
      page.getByRole("button", { name: `Remove: ${VALAKUT}` }).click()
    );
    const undo = page.getByRole("button", {
      name: `Undo: put ${VALAKUT} back`,
    });
    await expect(undo).toBeFocused();
    await pictures(page, testInfo, "wanted-removed-en", undo);
    await saved(page, "POST", () => undo.click());
    await expect(names).toHaveText([BEARS, VALAKUT, BEARS]);

    await page.reload();
    await expect(names).toHaveText([BEARS, VALAKUT, BEARS]);
    await expect(cards.nth(1)).toContainText("1 copy · Any printing · Foil");
  });

  await test.step("the page speaks French", async () => {
    await page.goto("/fr/collection/wanted");
    await expect(
      page.getByRole("heading", { name: "Cartes recherchées", level: 1 })
    ).toBeVisible();
    await expect(names).toHaveText([BEARS, VALAKUT, BEARS]);
    await expect(cards.nth(1)).toContainText(
      "1 exemplaire · N’importe quelle édition · Foil"
    );
    await pictures(page, testInfo, "wanted-list-fr", cards.nth(2));

    await page
      .getByRole("button", { name: "Ajouter une carte recherchée" })
      .click();
    const ajout = page.getByRole("dialog", {
      name: "Ajouter une carte recherchée",
    });
    await ajout
      .getByRole("textbox", { name: "Rechercher une carte…" })
      .fill(BEARS);
    await ajout
      .getByRole("button", { name: new RegExp(`^${BEARS}`) })
      .first()
      .click();
    await pictures(
      page,
      testInfo,
      "wanted-add-fr",
      ajout.getByRole("button", { name: "Ajouter à ma liste" })
    );
  });

  await page.context().close();
});
