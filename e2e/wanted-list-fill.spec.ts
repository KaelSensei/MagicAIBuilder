/**
 * A player fills their wanted list from what their decks miss, sees every change before anything is
 * saved, and brings the list up to date the same way (I-56 slice 2, requirements 2.1 and 2.2).
 *
 * One account of this test's own, with the real routes and database. The Scryfall stand-in names the
 * two printings: Grizzly Bears, Tenth Edition no. 268, and Lightning Bolt.
 *
 * @module e2e/wanted-list-fill
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import {
  addCardsThroughApi,
  addCollectionCardThroughApi,
  createDeckThroughApi,
  type DeckCardSeed,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const BEARS: DeckCardSeed = {
  scryfallId: "409f9b88-f03e-40b6-9883-68c14c37c0de",
  name: "Grizzly Bears",
  category: "creature",
  quantity: 4,
};
const BOLT: DeckCardSeed = {
  scryfallId: "7673784e-db4b-43a1-8d55-1bb9fc1e284f",
  name: "Lightning Bolt",
  category: "instant",
  quantity: 2,
};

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

test("a player fills their wanted list from their decks and refreshes it", async ({
  browser,
}, testInfo) => {
  test.slow();
  const page = await newPlayer(browser, {
    name: "Fiona",
    email: `wanted-fill-${Date.now()}@test.local`,
    address: "203.0.113.98",
  });
  await forwardScryfallToStandIn(page.context());
  const names = page
    .getByRole("main")
    .getByRole("listitem")
    .getByRole("heading", { level: 2 });
  const dialog = page.getByRole("dialog", { name: "Fill from my decks" });
  const open = page.getByRole("button", { name: "Fill from my decks" });
  const check = dialog.getByRole("button", { name: "Check what is missing" });
  const line = (name: string) =>
    dialog
      .getByRole("listitem")
      .filter({ has: page.getByRole("checkbox", { name, exact: true }) });

  await test.step("without a deck, the dialog says so and leads to the decks", async () => {
    await page.goto("/en/collection/wanted");
    await open.click();
    await expect(dialog.getByText(/^You have no deck yet\./)).toBeVisible();
    const decks = dialog.getByRole("link", { name: "Open My Decks" });
    await expect(decks).toBeVisible();
    await pictures(page, testInfo, "wanted-fill-no-deck-en", decks);
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
  });

  const zoo = await createDeckThroughApi(page.request, "Zoo", "modern");
  await addCardsThroughApi(page.request, zoo, [BEARS, BOLT]);
  const burn = await createDeckThroughApi(page.request, "Burn", "modern");
  await addCardsThroughApi(page.request, burn, [BOLT]);
  const later = await page.request.put(
    `/api/decks/${burn}/acquisition-intent`,
    { data: { scryfallId: BOLT.scryfallId, mode: "buy_later" } }
  );
  expect(later.ok()).toBe(true);

  await test.step("a check shows each card with its reasons, and saves nothing", async () => {
    await page.reload();
    await open.click();
    await expect(
      dialog.getByRole("radio", { name: "All my decks (2)" })
    ).toBeChecked();
    await pictures(page, testInfo, "wanted-fill-decks-en", check);
    await check.click();

    await expect(
      dialog.getByRole("heading", { name: "2 changes to your list" })
    ).toBeFocused();
    await expect(
      line(BEARS.name).getByText("Only Tenth Edition, no. 268")
    ).toBeVisible();
    await expect(line(BOLT.name)).toContainText("4 copies");
    await expect(line(BOLT.name)).toContainText("Burn: 2 copies you buy later");
    await expect(names).toHaveCount(0);
    await pictures(
      page,
      testInfo,
      "wanted-fill-preview-en",
      line(BOLT.name).getByText("Burn: 2 copies you buy later")
    );
    await pictures(
      page,
      testInfo,
      "wanted-fill-save-en",
      dialog.getByRole("button", { name: "Save 2 changes" })
    );
  });

  await test.step("they save, and find both cards on the list after a reload", async () => {
    await dialog.getByRole("button", { name: "Save 2 changes" }).click();
    const done = dialog.getByRole("heading", {
      name: "Your list is saved. 2 cards were added.",
    });
    await expect(done).toBeFocused();
    await pictures(page, testInfo, "wanted-fill-done-en", done);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload();
    await expect(names).toHaveCount(2);
    await expect(names.filter({ hasText: BEARS.name })).toBeVisible();
    await expect(names.filter({ hasText: BOLT.name })).toBeVisible();
  });

  await test.step("a refresh, in French, follows the decks and the collection", async () => {
    for (const { copies, card } of [
      { copies: 4, card: BEARS },
      { copies: 1, card: BOLT },
    ]) {
      await addCollectionCardThroughApi(page.request, {
        scryfallId: card.scryfallId,
        name: card.name,
        quantity: copies,
      });
    }
    await page.goto("/fr/collection/wanted");
    await page
      .getByRole("button", { name: "Remplir depuis mes decks" })
      .click();
    const remplir = page.getByRole("dialog", {
      name: "Remplir depuis mes decks",
    });
    await remplir
      .getByRole("button", { name: "Vérifier ce qui manque" })
      .click();
    await expect(
      remplir.getByText("4 dans votre liste maintenant, 3 ensuite")
    ).toBeVisible();
    const removal = remplir.getByRole("heading", {
      name: "1 carte qui n’est plus nécessaire",
    });
    await expect(removal).toBeVisible();
    await pictures(page, testInfo, "wanted-fill-refresh-fr", removal);
    await remplir
      .getByRole("button", { name: "Enregistrer 2 changements" })
      .click();
    await expect(
      remplir.getByRole("heading", { name: /^Votre liste est enregistrée\./ })
    ).toBeFocused();
    await remplir.getByRole("button", { name: "Fermer", exact: true }).click();
    await expect(names).toHaveText([BOLT.name]);
  });

  await page.context().close();
});
